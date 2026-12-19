const Employee = require('../models/Employee');
const { encryptEmbeddings } = require('../utils/encryption');
const { enrollFaceFrames } = require('../services/aiService');
const { logAudit } = require('../services/auditService');

exports.listEmployees = async (req, res, next) => {
  try {
    const { search = '', department = '', status = '' } = req.query;
    const query = {};

    if (search.trim()) {
      const regex = new RegExp(search.trim(), 'i');
      query.$or = [{ name: regex }, { employeeId: regex }, { email: regex }];
    }
    if (department && department !== 'all') {
      query.department = department;
    }
    if (status === 'active') query.isActive = true;
    if (status === 'inactive') query.isActive = false;

    const employees = await Employee.find(query).sort({ createdAt: -1 });
    res.json({ employees });
  } catch (err) {
    next(err);
  }
};

exports.createEmployee = async (req, res, next) => {
  try {
    const {
      employeeId,
      name,
      email,
      password,
      department,
      designation,
      role = 'employee',
      profilePhoto = '',
      biometricConsent = true,
    } = req.body;

    const employee = await Employee.create({
      employeeId: employeeId.trim().toUpperCase(),
      name: name.trim(),
      email: email.toLowerCase().trim(),
      password,
      department: department.trim(),
      designation: designation.trim(),
      role,
      profilePhoto,
      biometricConsent: Boolean(biometricConsent),
      biometricConsentAt: biometricConsent ? new Date() : null,
    });

    const clean = employee.toObject();
    delete clean.password;
    delete clean.faceEmbeddings;

    await logAudit(req, {
      employeeId: employee.employeeId,
      email: employee.email,
      action: 'EMPLOYEE_UPDATE',
      status: 'SUCCESS',
      reason: `Registered by admin ${req.user.employeeId}`,
    });

    res.status(201).json({ message: 'Employee registered successfully.', employee: clean });
  } catch (err) {
    next(err);
  }
};

exports.updateEmployee = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { name, department, designation, role, isActive, profilePhoto, biometricConsent } = req.body;

    const employee = await Employee.findById(id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    if (name !== undefined) employee.name = name.trim();
    if (department !== undefined) employee.department = department.trim();
    if (designation !== undefined) employee.designation = designation.trim();
    if (role !== undefined) employee.role = role;
    if (typeof isActive === 'boolean') employee.isActive = isActive;
    if (typeof profilePhoto === 'string') employee.profilePhoto = profilePhoto;
    if (typeof biometricConsent === 'boolean') {
      employee.biometricConsent = biometricConsent;
      employee.biometricConsentAt = biometricConsent ? employee.biometricConsentAt || new Date() : null;
    }

    await employee.save();
    await logAudit(req, {
      employeeId: employee.employeeId,
      email: employee.email,
      action: 'EMPLOYEE_UPDATE',
      status: 'SUCCESS',
      reason: `Updated by admin ${req.user.employeeId}`,
    });

    res.json({ message: 'Employee updated successfully.', employee });
  } catch (err) {
    next(err);
  }
};

exports.enrollEmployeeFace = async (req, res, next) => {
  try {
    const { id } = req.params;
    const { frames, biometricConsent } = req.body;

    if (!Array.isArray(frames) || frames.length === 0) {
      return res.status(400).json({ message: 'Please provide at least one face sample.' });
    }

    const employee = await Employee.findById(id).select('+faceEmbeddings');
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    if (!employee.biometricConsent && !biometricConsent) {
      return res.status(400).json({
        message: 'Biometric processing consent is required before enrolling face templates.',
      });
    }

    const aiResult = await enrollFaceFrames(frames);
    if (!aiResult.success || !aiResult.embeddings || aiResult.embeddings.length === 0) {
      await logAudit(req, {
        employeeId: employee.employeeId,
        email: employee.email,
        action: 'FACE_ENROLL',
        status: 'FAILURE',
        reason: aiResult.message || 'Face enrollment rejected by AI service',
      });
      return res.status(400).json({
        message: aiResult.message || 'Unable to enroll face samples.',
        rejected: aiResult.rejected || [],
      });
    }

    employee.faceEmbeddings = encryptEmbeddings(aiResult.embeddings);
    employee.faceTemplateCount = aiResult.embeddings.length;
    employee.faceEnrolledAt = new Date();
    employee.biometricConsent = true;
    employee.biometricConsentAt = employee.biometricConsentAt || new Date();
    await employee.save();

    await logAudit(req, {
      employeeId: employee.employeeId,
      email: employee.email,
      action: 'FACE_ENROLL',
      status: 'SUCCESS',
      reason: `Enrolled ${aiResult.embeddings.length} SFace template(s) by ${req.user.employeeId}`,
    });

    const clean = employee.toObject();
    delete clean.faceEmbeddings;

    res.json({
      message: `Enrolled ${aiResult.embeddings.length} face template(s) successfully.`,
      acceptedCount: aiResult.embeddings.length,
      rejected: aiResult.rejected || [],
      employee: clean,
    });
  } catch (err) {
    next(err);
  }
};

exports.deleteEmployeeFace = async (req, res, next) => {
  try {
    const { id } = req.params;
    const employee = await Employee.findById(id).select('+faceEmbeddings');
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found.' });
    }

    employee.faceEmbeddings = null;
    employee.faceTemplateCount = 0;
    employee.faceEnrolledAt = null;
    await employee.save();

    await logAudit(req, {
      employeeId: employee.employeeId,
      email: employee.email,
      action: 'FACE_DELETE',
      status: 'SUCCESS',
      reason: `Biometric templates deleted by admin ${req.user.employeeId}`,
    });

    res.json({ message: 'Biometric face templates deleted successfully.' });
  } catch (err) {
    next(err);
  }
};
