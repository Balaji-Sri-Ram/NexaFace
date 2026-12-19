require('dotenv').config();
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const rateLimit = require('express-rate-limit');

const connectDB = require('./config/db');
const AttendanceSettings = require('./models/AttendanceSettings');
const { checkAiHealth } = require('./services/aiService');
const errorHandler = require('./middleware/errorHandler');

const authRoutes = require('./routes/authRoutes');
const employeeRoutes = require('./routes/employeeRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const adminRoutes = require('./routes/adminRoutes');

const app = express();

// Security headers
app.use(helmet());

// Strict CORS configuration
const allowedOrigins = (process.env.FRONTEND_ORIGIN || 'http://localhost:5173')
  .split(',')
  .map((o) => o.trim());

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '10mb' }));
app.use(morgan('dev'));

// Rate limiting
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 40,
  message: { message: 'Too many login attempts. Please try again later.' },
});

const apiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 240,
  message: { message: 'Rate limit exceeded. Please slow down requests.' },
});

app.use('/api/auth/login', authLimiter);
app.use('/api', apiLimiter);

// Routes
app.get('/api/health', async (_req, res) => {
  let aiStatus = 'unreachable';
  try {
    const ai = await checkAiHealth();
    aiStatus = ai.status || 'ok';
  } catch {
    aiStatus = 'unreachable';
  }
  res.json({
    status: 'ok',
    service: 'nexaface-backend',
    aiService: aiStatus,
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/employees', employeeRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/admin', adminRoutes);

app.use(errorHandler);

const PORT = process.env.PORT || 5000;

async function start() {
  await connectDB();
  await AttendanceSettings.getSettings();
  app.listen(PORT, () => {
    console.log(`NexaFace backend running on http://127.0.0.1:${PORT}`);
  });
}

if (require.main === module) {
  start().catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
}

module.exports = app;
