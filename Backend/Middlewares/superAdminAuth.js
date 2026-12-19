const jwt = require('jsonwebtoken');
const { SuperAdmin } = require('../database/db');
const ErrorHandler = require('../utils/ErrorHandler');

const superAdminAuth = async (req, res, next) => {
  const { authorization } = req.headers;

  if (!authorization || !authorization.startsWith('Bearer ')) {
    return next(new ErrorHandler(401, 'Please sign in to continue.', { code: 'NO_TOKEN' }));
  }

  const token = authorization.split(' ')[1];

  try {
    const decoded = jwt.verify(token, process.env.ACCESS_TOKEN_SECRET);
    const superAdmin = await SuperAdmin.findById(decoded.id).select('_id').lean();
    if (!superAdmin) {
      return next(new ErrorHandler(403, 'You do not have permission to access this resource.'));
    }

    req.userId = decoded.id;
    return next();
  } catch (err) {
    if (err.name === 'TokenExpiredError') {
      return next(new ErrorHandler(401, 'Session expired.', { code: 'TOKEN_EXPIRED' }));
    }
    return next(new ErrorHandler(401, 'Please sign in again.', { code: 'INVALID_TOKEN' }));
  }
};

module.exports = superAdminAuth;
