const errorMiddleware = (err, req, res, next) => {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Something went wrong. Please try again.';

  if (err.name === 'CastError') {
    statusCode = 400;
    message = 'Invalid request identifier.';
  } else if (err.name === 'ValidationError') {
    statusCode = 400;
    message = Object.values(err.errors)
      .map((e) => e.message)
      .join(', ');
  } else if (err.code === 11000) {
    statusCode = 409;
    const field = Object.keys(err.keyPattern || err.keyValue || {})[0];
    message = field ? `A record with this ${field} already exists.` : 'This record already exists.';
  }

  if (statusCode >= 500) {
    console.error(`[ERROR] ${statusCode} - ${err.message}\n${err.stack}`);
    // Never expose raw internal/database/SMTP errors to end users.
    message = 'Something went wrong. Please try again.';
  } else {
    console.warn(`[WARN] ${statusCode} - ${message}`);
  }

  res.status(statusCode).json({
    success: false,
    error: message,
    ...(err.extra || {}),
  });
};

module.exports = errorMiddleware;
