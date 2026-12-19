const express = require('express');
const {
  getDashboardStats,
  getAttendanceHistory,
  exportAttendanceCsv,
  getAuditLogs,
  getSettings,
  updateSettings,
} = require('../controllers/adminController');
const { protect, authorize } = require('../middleware/auth');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/dashboard', getDashboardStats);
router.get('/attendance', getAttendanceHistory);
router.get('/attendance/export', exportAttendanceCsv);
router.get('/audit-logs', getAuditLogs);
router.get('/settings', getSettings);
router.put('/settings', updateSettings);

module.exports = router;
