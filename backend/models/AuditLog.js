const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema(
  {
    employeeId: {
      type: String,
      default: null,
    },
    email: {
      type: String,
      default: null,
    },
    action: {
      type: String,
      required: true,
      enum: [
        'LOGIN',
        'FACE_DETECT',
        'FACE_VERIFY',
        'FACE_ENROLL',
        'FACE_DELETE',
        'MANUAL_CHECKIN',
        'CHECKOUT',
        'SETTINGS_UPDATE',
        'EMPLOYEE_UPDATE',
      ],
    },
    status: {
      type: String,
      enum: ['SUCCESS', 'FAILURE'],
      required: true,
    },
    reason: {
      type: String,
      default: '',
    },
    similarity: {
      type: Number,
      default: null,
    },
    ipAddress: {
      type: String,
      default: '',
    },
    userAgent: {
      type: String,
      default: '',
    },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
  }
);

auditLogSchema.index({ createdAt: -1 });
auditLogSchema.index({ employeeId: 1, createdAt: -1 });

module.exports = mongoose.model('AuditLog', auditLogSchema);
