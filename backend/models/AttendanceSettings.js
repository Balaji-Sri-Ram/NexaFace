const mongoose = require('mongoose');

const attendanceSettingsSchema = new mongoose.Schema(
  {
    singletonKey: {
      type: String,
      default: 'DEFAULT_SETTINGS',
      unique: true,
    },
    attendanceStartTime: {
      type: String,
      default: '08:00',
    },
    attendanceEndTime: {
      type: String,
      default: '23:59',
    },
    allowMultipleCheckIns: {
      type: Boolean,
      default: false,
    },
    // Calibrated SFace cosine similarity threshold (OpenCV Zoo benchmark = 0.363)
    faceMatchThreshold: {
      type: Number,
      default: 0.363,
      min: 0.15,
      max: 0.85,
    },
    maximumVerificationAttempts: {
      type: Number,
      default: 15,
      min: 3,
      max: 100,
    },
    gracePeriodMinutes: {
      type: Number,
      default: 90,
      min: 0,
      max: 480,
    },
    allowedAttendanceMethods: {
      type: [String],
      default: ['face_recognition', 'manual_fallback'],
    },
    workingDays: {
      type: [String],
      default: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'],
    },
    timezone: {
      type: String,
      default: 'Asia/Kolkata',
    },
    biometricRetentionDays: {
      type: Number,
      default: 365,
      min: 30,
      max: 3650,
    },
  },
  {
    timestamps: { createdAt: false, updatedAt: true },
  }
);

attendanceSettingsSchema.statics.getSettings = async function () {
  let doc = await this.findOne({ singletonKey: 'DEFAULT_SETTINGS' });
  if (!doc) {
    doc = await this.create({ singletonKey: 'DEFAULT_SETTINGS' });
  }
  return doc;
};

module.exports = mongoose.model('AttendanceSettings', attendanceSettingsSchema);
