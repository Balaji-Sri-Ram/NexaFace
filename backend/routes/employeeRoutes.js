const express = require('express');
const { body } = require('express-validator');
const {
  listEmployees,
  createEmployee,
  updateEmployee,
  enrollEmployeeFace,
  deleteEmployeeFace,
} = require('../controllers/employeeController');
const { protect, authorize } = require('../middleware/auth');
const { handleValidation } = require('../middleware/validate');

const router = express.Router();

router.use(protect, authorize('admin'));

router.get('/', listEmployees);

router.post(
  '/',
  [
    body('employeeId').trim().notEmpty().withMessage('Employee ID is required'),
    body('name').trim().isLength({ min: 2 }).withMessage('Full name is required'),
    body('email').isEmail().withMessage('Valid email is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
    body('department').trim().notEmpty().withMessage('Department is required'),
    body('designation').trim().notEmpty().withMessage('Designation is required'),
    body('role').optional().isIn(['employee', 'admin']).withMessage('Invalid role'),
    handleValidation,
  ],
  createEmployee
);

router.put('/:id', updateEmployee);
router.post('/:id/enroll-face', enrollEmployeeFace);
router.delete('/:id/face', deleteEmployeeFace);

module.exports = router;
