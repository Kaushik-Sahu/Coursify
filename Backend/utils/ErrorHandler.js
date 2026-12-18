class ErrorHandler extends Error {
  constructor(statusCode, message, extra = null) {
    super(message);
    this.statusCode = statusCode;
    if (extra) {
      this.extra = extra;
    }
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = ErrorHandler;
