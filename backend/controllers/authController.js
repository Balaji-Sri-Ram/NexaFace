const jwt = require('jsonwebtoken');
const Employee = require('../models/Employee');
const { logAudit } = require('../services/auditService');

function signToken(employee) {
  const secret = process.env.JWT_SECRET || 'nexaface-super-secret-jwt-key-change-in-production-2026';
  return jwt.sign(
    { id: employee._id, employeeId: employee.employeeId, role: employee.role },
    secret,
    { expiresIn: process.env.JWT_EXPIRES_IN || '8h' }
  );
}

exports.login = async (req, res, next) => {
  try {
    const { email, password } = req.body;
    const employee = await Employee.findOne({ email: email.toLowerCase().trim() }).select('+password');

    if (!employee) {
      await logAudit(req, {
        email,
        action: 'LOGIN',
        status: 'FAILURE',
        reason: 'Invalid credentials',
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    if (!employee.isActive) {
      await logAudit(req, {
        employeeId: employee.employeeId,
        email: employee.email,
        action: 'LOGIN',
        status: 'FAILURE',
        reason: 'Account deactivated',
      });
      return res.status(403).json({ message: 'Your account has been deactivated. Contact HR/Admin.' });
    }

    const isMatch = await employee.comparePassword(password);
    if (!isMatch) {
      await logAudit(req, {
        employeeId: employee.employeeId,
        email: employee.email,
        action: 'LOGIN',
        status: 'FAILURE',
        reason: 'Invalid password',
      });
      return res.status(401).json({ message: 'Invalid email or password.' });
    }

    const token = signToken(employee);
    await logAudit(req, {
      employeeId: employee.employeeId,
      email: employee.email,
      action: 'LOGIN',
      status: 'SUCCESS',
      reason: 'Authenticated via password',
    });

    const userObj = employee.toObject();
    delete userObj.password;
    delete userObj.faceEmbeddings;

    res.json({ token, user: userObj });
  } catch (err) {
    next(err);
  }
};

exports.getMe = async (req, res) => {
  res.json({ user: req.user });
};

exports.updateMyProfile = async (req, res, next) => {
  try {
    const { name, profilePhoto, currentPassword, newPassword, biometricConsent } = req.body;
    const employee = await Employee.findById(req.user._id).select('+password +faceEmbeddings');

    if (name) employee.name = name.trim();
    if (typeof profilePhoto === 'string') employee.profilePhoto = profilePhoto;

    if (typeof biometricConsent === 'boolean') {
      if (biometricConsent) {
        employee.biometricConsent = true;
        employee.biometricConsentAt = employee.biometricConsentAt || new Date();
      } else {
        // Revoking consent deletes stored biometric templates immediately
        employee.biometricConsent = false;
        employee.biometricConsentAt = null;
        employee.faceEmbeddings = null;
        employee.faceTemplateCount = 0;
        employee.faceEnrolledAt = null;
        await logAudit(req, {
          employeeId: employee.employeeId,
          email: employee.email,
          action: 'FACE_DELETE',
          status: 'SUCCESS',
          reason: 'Employee revoked biometric consent and deleted templates',
        });
      }
    }

    if (newPassword) {
      if (!currentPassword) {
        return res.status(400).json({ message: 'Current password is required to set a new password.' });
      }
      const valid = await employee.comparePassword(currentPassword);
      if (!valid) {
        return res.status(400).json({ message: 'Current password is incorrect.' });
      }
      employee.password = newPassword;
    }

    await employee.save();
    const clean = employee.toObject();
    delete clean.password;
    delete clean.faceEmbeddings;

    res.json({ message: 'Profile updated successfully.', user: clean });
  } catch (err) {
    next(err);
  }
};
