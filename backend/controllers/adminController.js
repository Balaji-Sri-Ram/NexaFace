const Attendance = require('../models/Attendance');
const AttendanceSettings = require('../models/AttendanceSettings');
const AuditLog = require('../models/AuditLog');
const Employee = require('../models/Employee');
const { getOrgDateParts } = require('../utils/timeUtils');
const { logAudit } = require('../services/auditService');

exports.getDashboardStats = async (req, res, next) => {
  try {
    const settings = await AttendanceSettings.getSettings();
    const { dateStr } = getOrgDateParts(new Date(), settings.timezone);

    const [
      totalEmployees,
      activeEmployees,
      todayAttendance,
      recentFailures,
      totalVerificationsToday,
    ] = await Promise.all([
      Employee.countDocuments({}),
      Employee.countDocuments({ isActive: true }),
      Attendance.find({ date: dateStr }).populate('employee', 'name department designation employeeId'),
      AuditLog.countDocuments({
        action: 'FACE_VERIFY',
        status: 'FAILURE',
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
      AuditLog.countDocuments({
        action: 'FACE_VERIFY',
        createdAt: { $gte: new Date(Date.now() - 24 * 60 * 60 * 1000) },
      }),
    ]);

    const presentToday = todayAttendance.length;
    const lateToday = todayAttendance.filter((a) => a.status === 'Late').length;
    const absentToday = Math.max(0, activeEmployees - presentToday);

    const failureBreakdown = await AuditLog.aggregate([
      {
        $match: {
          action: 'FACE_VERIFY',
          status: 'FAILURE',
          createdAt: { $gte: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000) },
        },
      },
      { $group: { _id: '$reason', count: { $sum: 1 } } },
      { $sort: { count: -1 } },
      { $limit: 5 },
    ]);

    res.json({
      date: dateStr,
      timezone: settings.timezone,
      stats: {
        totalEmployees,
        activeEmployees,
        presentToday,
        lateToday,
        absentToday,
        verificationFailures24h: recentFailures,
        totalVerifications24h: totalVerificationsToday,
      },
      failureBreakdown,
      todayAttendance,
    });
  } catch (err) {
    next(err);
  }
};

exports.getAttendanceHistory = async (req, res, next) => {
  try {
    const { date, startDate, endDate, department, search, status } = req.query;
    const query = {};

    if (date) {
      query.date = date;
    } else if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = startDate;
      if (endDate) query.date.$lte = endDate;
    }

    if (status && status !== 'all') {
      query.status = status;
    }

    const records = await Attendance.find(query)
      .populate('employee', 'employeeId name email department designation isActive')
      .sort({ date: -1, checkIn: -1 })
      .limit(500);

    const filtered = records.filter((rec) => {
      const emp = rec.employee;
      if (!emp) return false;
      if (department && department !== 'all' && emp.department !== department) {
        return false;
      }
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        const matchName = emp.name.toLowerCase().includes(q);
        const matchId = emp.employeeId.toLowerCase().includes(q);
        if (!matchName && !matchId) return false;
      }
      return true;
    });

    res.json({ records: filtered });
  } catch (err) {
    next(err);
  }
};

exports.exportAttendanceCsv = async (req, res, next) => {
  try {
    const { date, startDate, endDate, department, search } = req.query;
    const query = {};
    if (date) {
      query.date = date;
    } else if (startDate || endDate) {
      query.date = {};
      if (startDate) query.date.$gte = startDate;
      if (endDate) query.date.$lte = endDate;
    }

    const records = await Attendance.find(query)
      .populate('employee', 'employeeId name email department designation')
      .sort({ date: -1, checkIn: -1 });

    const filtered = records.filter((rec) => {
      const emp = rec.employee;
      if (!emp) return false;
      if (department && department !== 'all' && emp.department !== department) return false;
      if (search && search.trim()) {
        const q = search.trim().toLowerCase();
        if (!emp.name.toLowerCase().includes(q) && !emp.employeeId.toLowerCase().includes(q)) {
          return false;
        }
      }
      return true;
    });

    const escapeCsv = (val) => {
      const str = String(val ?? '');
      if (str.includes(',') || str.includes('"') || str.includes('\n')) {
        return `"${str.replace(/"/g, '""')}"`;
      }
      return str;
    };

    const header = [
      'Employee ID',
      'Name',
      'Department',
      'Designation',
      'Date',
      'Check-In',
      'Check-Out',
      'Status',
      'Verification Method',
      'Similarity Score',
    ].join(',');

    const rows = filtered.map((r) =>
      [
        escapeCsv(r.employee?.employeeId || r.employeeId),
        escapeCsv(r.employee?.name || ''),
        escapeCsv(r.employee?.department || ''),
        escapeCsv(r.employee?.designation || ''),
        escapeCsv(r.date),
        escapeCsv(r.checkIn ? new Date(r.checkIn).toISOString() : ''),
        escapeCsv(r.checkOut ? new Date(r.checkOut).toISOString() : ''),
        escapeCsv(r.status),
        escapeCsv(r.verificationMethod),
        escapeCsv(r.similarityScore ?? ''),
      ].join(',')
    );

    const csv = [header, ...rows].join('\r\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="nexaface-attendance.csv"');
    res.send(csv);
  } catch (err) {
    next(err);
  }
};

exports.getAuditLogs = async (req, res, next) => {
  try {
    const logs = await AuditLog.find({}).sort({ createdAt: -1 }).limit(100);
    res.json({ logs });
  } catch (err) {
    next(err);
  }
};

exports.getSettings = async (req, res, next) => {
  try {
    const settings = await AttendanceSettings.getSettings();
    res.json({ settings });
  } catch (err) {
    next(err);
  }
};

exports.updateSettings = async (req, res, next) => {
  try {
    const settings = await AttendanceSettings.getSettings();
    const updatable = [
      'attendanceStartTime',
      'attendanceEndTime',
      'allowMultipleCheckIns',
      'faceMatchThreshold',
      'maximumVerificationAttempts',
      'gracePeriodMinutes',
      'allowedAttendanceMethods',
      'workingDays',
      'timezone',
      'biometricRetentionDays',
    ];

    for (const field of updatable) {
      if (req.body[field] !== undefined) {
        settings[field] = req.body[field];
      }
    }

    await settings.save();
    await logAudit(req, {
      employeeId: req.user.employeeId,
      email: req.user.email,
      action: 'SETTINGS_UPDATE',
      status: 'SUCCESS',
      reason: `Updated settings (threshold=${settings.faceMatchThreshold})`,
    });

    res.json({ message: 'Attendance settings updated successfully.', settings });
  } catch (err) {
    next(err);
  }
};
