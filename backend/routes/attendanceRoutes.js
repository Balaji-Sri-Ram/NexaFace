const express = require('express');
const {
  initScanSession,
  detectFrame,
  verifyAndMarkAttendance,
  manualCheckIn,
  checkOut,
  getMyAttendance,
} = require('../controllers/attendanceController');
const { protect } = require('../middleware/auth');

const router = express.Router();

router.use(protect);

router.get('/me', getMyAttendance);
router.post('/scan/init', initScanSession);
router.post('/scan/detect', detectFrame);
router.post('/scan/verify', verifyAndMarkAttendance);
router.post('/manual', manualCheckIn);
router.post('/checkout', checkOut);

module.exports = router;
