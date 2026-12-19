const ErrorHandler = require('../utils/ErrorHandler');

const requireRole = (allowedRoles) => (req, res, next) => {
  if (!req.userRole || !allowedRoles.includes(req.userRole)) {
    return next(new ErrorHandler(403, "You don't have permission to perform this action."));
  }
  return next();
};

module.exports = requireRole;
