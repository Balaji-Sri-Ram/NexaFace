const crypto = require('crypto');
const jwt = require('jsonwebtoken');

const Attendance = require('../models/Attendance');
const AttendanceSettings = require('../models/AttendanceSettings');
const Employee = require('../models/Employee');
const { decryptEmbeddings } = require('../utils/encryption');
const { getOrgDateParts, parseHHMM } = require('../utils/timeUtils');
const {
  detectFace,
  getLivenessChallenge,
  verifyOneToOne,
} = require('../services/aiService');
const { logAudit } = require('../services/auditService');

// In-memory replay-protection cache for consumed scan token nonces (jti -> expiresAtMs)
const consumedNonces = new Map();

function pruneConsumedNonces() {
  const now = Date.now();
  for (const [jti, exp] of consumedNonces.entries()) {
    if (exp < now) consumedNonces.delete(jti);
  }
}

function getScanSecret() {
  return process.env.JWT_SECRET || 'nexaface-super-secret-jwt-key-change-in-production-2026';
}

exports.initScanSession = async (req, res, next) => {
  try {
    const mode = req.body?.mode === 'checkout' ? 'checkout' : 'checkin';
    const settings = await AttendanceSettings.getSettings();
    const { dateStr } = getOrgDateParts(new Date(), settings.timezone);

    const existing = await Attendance.findOne({
      employeeId: req.user.employeeId,
      date: dateStr,
    });

    if (mode === 'checkin' && existing && !settings.allowMultipleCheckIns) {
      return res.json({
        alreadyMarked: true,
        message: 'Your attendance has already been marked today.',
        attendance: existing,
      });
    }

    if (mode === 'checkout') {
      if (!existing) {
        return res.status(404).json({ message: 'No check-in record found for today.' });
      }
      if (existing.checkOut) {
        return res.json({
          alreadyMarked: true,
          message: 'You have already checked out today.',
          attendance: existing,
        });
      }
    }

    if (!req.user.biometricConsent || req.user.faceTemplateCount === 0) {
      return res.status(400).json({
        message: 'No registered face templates found. Please enroll your face with HR/Admin or use the non-biometric check-in option.',
        needsEnrollment: true,
      });
    }

    const challenge = {
      challengeType: 'frontal',
      instruction: 'Look straight forward at the camera.',
    };
    const jti = crypto.randomUUID();
    const scanToken = jwt.sign(
      {
        purpose: 'attendance_scan',
        mode,
        employeeId: req.user.employeeId,
        challengeType: challenge.challengeType,
        jti,
      },
      getScanSecret(),
      { expiresIn: '120s' }
    );

    res.json({
      alreadyMarked: false,
      mode,
      scanToken,
      challenge,
      maxAttempts: settings.maximumVerificationAttempts,
    });
  } catch (err) {
    next(err);
  }
};

exports.detectFrame = async (req, res, next) => {
  try {
    const { frame } = req.body;
    if (!frame) {
      return res.status(400).json({ message: 'Frame payload is required.' });
    }
    const result = await detectFace(frame);
    res.json(result);
  } catch (err) {
    next(err);
  }
};

exports.verifyAndMarkAttendance = async (req, res, next) => {
  try {
    pruneConsumedNonces();
    const { scanToken, livenessFrames, frame } = req.body;

    if (!scanToken) {
      return res.status(400).json({ message: 'Scan session token is required.' });
    }

    let decoded;
    try {
      decoded = jwt.verify(scanToken, getScanSecret());
    } catch {
      return res.status(401).json({
        verified: false,
        status: 'session_expired',
        message: 'Verification session expired. Refreshing challenge...',
      });
    }

    if (
      decoded.purpose !== 'attendance_scan' ||
      decoded.employeeId !== req.user.employeeId
    ) {
      return res.status(403).json({
        verified: false,
        status: 'invalid_session',
        message: 'Invalid verification session for this employee.',
      });
    }

    if (consumedNonces.has(decoded.jti)) {
      return res.status(409).json({
        verified: false,
        status: 'replay_detected',
        message: 'This verification session has already been used.',
      });
    }

    const settings = await AttendanceSettings.getSettings();
    const now = new Date();
    const { dateStr, totalMinutes, weekday } = getOrgDateParts(now, settings.timezone);

    // Check working days & attendance window
    if (settings.workingDays.length > 0 && !settings.workingDays.includes(weekday)) {
      return res.status(400).json({
        verified: false,
        status: 'non_working_day',
        message: `Today (${weekday}) is not configured as a working day.`,
      });
    }

    const startMin = parseHHMM(settings.attendanceStartTime);
    const endMin = parseHHMM(settings.attendanceEndTime);
    if (totalMinutes < startMin || totalMinutes > endMin) {
      return res.status(400).json({
        verified: false,
        status: 'outside_window',
        message: `Attendance window is ${settings.attendanceStartTime} to ${settings.attendanceEndTime} (${settings.timezone}).`,
      });
    }

    const mode = decoded.mode === 'checkout' ? 'checkout' : 'checkin';
    const existing = await Attendance.findOne({
      employeeId: req.user.employeeId,
      date: dateStr,
    });

    if (mode === 'checkin' && existing && !settings.allowMultipleCheckIns) {
      return res.status(409).json({
        alreadyMarked: true,
        message: 'Your attendance has already been marked today.',
        attendance: existing,
      });
    }

    if (mode === 'checkout') {
      if (!existing) {
        return res.status(404).json({
          verified: false,
          status: 'no_checkin',
          message: 'No check-in record found for today.',
        });
      }
      if (existing.checkOut) {
        return res.status(409).json({
          alreadyMarked: true,
          message: 'You have already checked out today.',
          attendance: existing,
        });
      }
    }

    // Strictly fetch ONLY the logged-in employee's encrypted embeddings (1:1 verification)
    const employeeWithBio = await Employee.findById(req.user._id).select('+faceEmbeddings');
    const enrolledEmbeddings = decryptEmbeddings(employeeWithBio?.faceEmbeddings);

    if (!enrolledEmbeddings.length) {
      return res.status(400).json({
        verified: false,
        status: 'not_enrolled',
        message: 'No registered face templates found for your account.',
      });
    }

    const aiResult = await verifyOneToOne({
      enrolledEmbeddings,
      threshold: settings.faceMatchThreshold,
      frame,
      livenessFrames,
      challengeType: decoded.challengeType,
    });

    if (!aiResult.verified) {
      await logAudit(req, {
        employeeId: req.user.employeeId,
        email: req.user.email,
        action: 'FACE_VERIFY',
        status: 'FAILURE',
        reason: aiResult.message || aiResult.status,
        similarity: aiResult.similarity ?? null,
      });
      return res.status(200).json({
        verified: false,
        status: aiResult.status,
        message: aiResult.message,
        similarity: aiResult.similarity,
      });
    }

    // Mark nonce consumed to prevent replay
    consumedNonces.set(decoded.jti, Date.now() + 180 * 1000);

    if (mode === 'checkout') {
      existing.checkOut = now;
      await existing.save();

      await logAudit(req, {
        employeeId: req.user.employeeId,
        email: req.user.email,
        action: 'CHECKOUT',
        status: 'SUCCESS',
        reason: 'Checked out via 1:1 face verification',
        similarity: aiResult.similarity,
      });

      return res.status(200).json({
        verified: true,
        status: 'verified',
        message: 'Checked out successfully!',
        similarity: aiResult.similarity,
        attendance: existing,
      });
    }

    const lateCutoff = startMin + (settings.gracePeriodMinutes || 0);
    const attendanceStatus = totalMinutes > lateCutoff ? 'Late' : 'Present';

    let attendance;
    if (existing && settings.allowMultipleCheckIns) {
      existing.checkIn = now;
      existing.status = attendanceStatus;
      existing.similarityScore = aiResult.similarity;
      attendance = await existing.save();
    } else {
      attendance = await Attendance.create({
        employeeId: req.user.employeeId,
        employee: req.user._id,
        date: dateStr,
        checkIn: now,
        status: attendanceStatus,
        verificationMethod: 'face_recognition',
        similarityScore: aiResult.similarity,
      });
    }

    await logAudit(req, {
      employeeId: req.user.employeeId,
      email: req.user.email,
      action: 'FACE_VERIFY',
      status: 'SUCCESS',
      reason: `Attendance marked (${attendanceStatus})`,
      similarity: aiResult.similarity,
    });

    res.status(201).json({
      verified: true,
      status: 'verified',
      message: 'Attendance marked successfully!',
      similarity: aiResult.similarity,
      attendance,
    });
  } catch (err) {
    next(err);
  }
};

exports.manualCheckIn = async (req, res, next) => {
  try {
    const { reason } = req.body;
    const settings = await AttendanceSettings.getSettings();

    if (!settings.allowedAttendanceMethods.includes('manual_fallback')) {
      return res.status(403).json({
        message: 'Non-biometric manual check-in is disabled by administrator policy.',
      });
    }

    const now = new Date();
    const { dateStr } = getOrgDateParts(now, settings.timezone);

    const existing = await Attendance.findOne({
      employeeId: req.user.employeeId,
      date: dateStr,
    });
    if (existing && !settings.allowMultipleCheckIns) {
      return res.status(409).json({
        message: 'Your attendance has already been marked today.',
        attendance: existing,
      });
    }

    const attendance = await Attendance.create({
      employeeId: req.user.employeeId,
      employee: req.user._id,
      date: dateStr,
      checkIn: now,
      status: 'Manual-Pending',
      verificationMethod: 'manual_fallback',
      notes: reason || 'Non-biometric alternative check-in requested',
    });

    await logAudit(req, {
      employeeId: req.user.employeeId,
      email: req.user.email,
      action: 'MANUAL_CHECKIN',
      status: 'SUCCESS',
      reason: reason || 'Manual fallback check-in',
    });

    res.status(201).json({
      message: 'Manual attendance submitted for review.',
      attendance,
    });
  } catch (err) {
    next(err);
  }
};

exports.checkOut = async (req, res, next) => {
  try {
    const settings = await AttendanceSettings.getSettings();
    const now = new Date();
    const { dateStr } = getOrgDateParts(now, settings.timezone);

    const record = await Attendance.findOne({
      employeeId: req.user.employeeId,
      date: dateStr,
    });
    if (!record) {
      return res.status(404).json({ message: 'No check-in record found for today.' });
    }
    if (record.checkOut) {
      return res.status(409).json({ message: 'You have already checked out today.' });
    }

    record.checkOut = now;
    await record.save();

    await logAudit(req, {
      employeeId: req.user.employeeId,
      email: req.user.email,
      action: 'CHECKOUT',
      status: 'SUCCESS',
      reason: 'Employee checked out',
    });

    res.json({ message: 'Checked out successfully.', attendance: record });
  } catch (err) {
    next(err);
  }
};

exports.getMyAttendance = async (req, res, next) => {
  try {
    const settings = await AttendanceSettings.getSettings();
    const { dateStr } = getOrgDateParts(new Date(), settings.timezone);

    const [todayRecord, history] = await Promise.all([
      Attendance.findOne({ employeeId: req.user.employeeId, date: dateStr }),
      Attendance.find({ employeeId: req.user.employeeId })
        .sort({ date: -1 })
        .limit(30),
    ]);

    res.json({
      todayDate: dateStr,
      todayRecord,
      history,
      settingsSummary: {
        attendanceStartTime: settings.attendanceStartTime,
        attendanceEndTime: settings.attendanceEndTime,
        gracePeriodMinutes: settings.gracePeriodMinutes,
        allowedAttendanceMethods: settings.allowedAttendanceMethods,
        timezone: settings.timezone,
      },
    });
  } catch (err) {
    next(err);
  }
};
