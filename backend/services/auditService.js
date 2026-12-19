const AuditLog = require('../models/AuditLog');

async function logAudit(req, { employeeId = null, email = null, action, status, reason = '', similarity = null }) {
  try {
    await AuditLog.create({
      employeeId,
      email,
      action,
      status,
      reason,
      similarity,
      ipAddress: req.ip || req.headers['x-forwarded-for'] || '',
      userAgent: req.headers['user-agent'] || '',
    });
  } catch (err) {
    console.error('Audit log write failed:', err.message);
  }
}

module.exports = { logAudit };
