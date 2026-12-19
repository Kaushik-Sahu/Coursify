const jwt = require('jsonwebtoken');
const ErrorHandler = require('../utils/ErrorHandler');

// Allows guests through when no token is sent, but signals TOKEN_EXPIRED on stale Bearer tokens
// so the client can silently refresh instead of accidentally rendering logged-out data.
const optionalAuth = (req, res, next) => {
  const { authorization } = req.headers;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next();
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
    return next();
  }
};

module.exports = optionalAuth;
