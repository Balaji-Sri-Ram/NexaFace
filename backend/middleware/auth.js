const jwt = require('jsonwebtoken');
const Employee = require('../models/Employee');

const protect = async (req, res, next) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Authentication required. Please log in.' });
    }

    const token = authHeader.split(' ')[1];
    const secret = process.env.JWT_SECRET || 'nexaface-super-secret-jwt-key-change-in-production-2026';
    const decoded = jwt.verify(token, secret);

    const employee = await Employee.findById(decoded.id);
    if (!employee) {
      return res.status(401).json({ message: 'Account no longer exists.' });
    }
    if (!employee.isActive) {
      return res.status(403).json({ message: 'Account is deactivated. Contact your administrator.' });
    }

    req.user = employee;
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Invalid or expired session token.' });
  }
};

const authorize = (...roles) => {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return res.status(403).json({
        message: 'Forbidden: you do not have permission to perform this action.',
      });
    }
    next();
  };
};

module.exports = { protect, authorize };
