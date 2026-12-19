const errorHandler = (err, req, res, _next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';

  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyPattern || {});
    if (fields.includes('employeeId') && fields.includes('date')) {
      message = 'Your attendance has already been marked today.';
    } else {
      message = `Duplicate value for ${fields.join(', ')}.`;
    }
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.code === 'ECONNREFUSED' || err.isAxiosError) {
    statusCode = 503;
    message = 'AI verification service is temporarily unavailable. Please try again.';
  }

  if (process.env.NODE_ENV !== 'production' && statusCode >= 500) {
    console.error('[Error]', err);
  }

  res.status(statusCode).json({
    message,
    ...(process.env.NODE_ENV === 'development' && statusCode >= 500 ? { detail: err.message } : {}),
  });
};

module.exports = errorHandler;
