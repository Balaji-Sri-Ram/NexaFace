const express = require('express');
const { body } = require('express-validator');
const { login, getMe, updateMyProfile } = require('../controllers/authController');
const { protect } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.post(
  '/login',
  [
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    handleValidation,
  ],
  login
);

router.get('/me', protect, getMe);
router.put(
  '/me',
  protect,
  [
    body('name').optional().isString().isLength({ min: 2 }).withMessage('Name must be at least 2 characters'),
    body('newPassword').optional().isLength({ min: 6 }).withMessage('New password must be at least 6 characters'),
    handleValidation,
  ],
  updateMyProfile
);

module.exports = router;
