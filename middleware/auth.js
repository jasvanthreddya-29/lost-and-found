const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { AppError } = require('./errorHandler');

function extractToken(req) {
  const authHeader = req.headers.authorization || '';
  if (authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

/**
 * Require a valid JWT token and attach the authenticated user to req.user.
 */
async function protect(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) {
      return next(new AppError('Authentication required. Please log in.', 401));
    }

    const secret = process.env.JWT_SECRET || 'dev_fallback_secret_change_in_prod';
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      return next(new AppError('User account no longer exists.', 401));
    }

    req.user = user;
    next();
  } catch (err) {
    if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
      return next(new AppError('Invalid or expired session token. Please log in again.', 401));
    }
    next(err);
  }
}

/**
 * Attach req.user when a valid token is present, without blocking anonymous visitors.
 */
async function optionalAuth(req, res, next) {
  try {
    const token = extractToken(req);
    if (!token) return next();

    const secret = process.env.JWT_SECRET || 'dev_fallback_secret_change_in_prod';
    const decoded = jwt.verify(token, secret);
    const user = await User.findById(decoded.id).select('-password');
    if (user) req.user = user;
    next();
  } catch {
    next();
  }
}

/**
 * Restrict route access to specific user roles (e.g., 'admin').
 */
function authorizeRoles(...roles) {
  return (req, res, next) => {
    if (!req.user || !roles.includes(req.user.role)) {
      return next(new AppError('Access denied. Insufficient permissions.', 403));
    }
    next();
  };
}

module.exports = { protect, optionalAuth, authorizeRoles };
