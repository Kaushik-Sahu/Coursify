const jwt = require('jsonwebtoken');
const ErrorHandler = require('../utils/ErrorHandler');

const authMiddleware = (req, res, next) => {
  const { authorization } = req.headers;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next(new ErrorHandler(401, 'Please sign in to continue.', { code: 'NO_TOKEN' }));
  }

  const token = authorization.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    req.userId = decoded.id;
    req.userRole = decoded.role;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ErrorHandler(401, 'Session expired.', { code: 'TOKEN_EXPIRED' }));
    }
    return next(new ErrorHandler(401, 'Please sign in again.', { code: 'INVALID_TOKEN' }));
  }
};

module.exports = authMiddleware;
