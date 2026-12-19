const jwt = require('jsonwebtoken');

const REFRESH_COOKIE_MAX_AGE = 30 * 24 * 60 * 60 * 1000; // 30 days

// Cross-site Vercel deployments need SameSite=None with Secure;
// local HTTP dev works best with SameSite=Lax and Secure=false.
// Always set path: '/' so cookies set on /api/v1/auth/google are sent to /api/v1/users/refresh and /api/v1/admin/refresh.
function isProdEnv() {
  return process.env.NODE_ENV === 'production' || process.env.VERCEL === '1';
}

function getCookieOptions() {
  const prod = isProdEnv();
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/',
    maxAge: REFRESH_COOKIE_MAX_AGE,
  };
}

function getClearCookieOptions() {
  const prod = isProdEnv();
  return {
    httpOnly: true,
    secure: prod,
    sameSite: prod ? 'none' : 'lax',
    path: '/',
  };
}

function generateTokens(user, role) {
  const tokenRole = role || user.role;
  const accessToken = jwt.sign(
    { id: user._id, role: tokenRole },
    process.env.ACCESS_TOKEN_SECRET,
    { expiresIn: process.env.ACCESS_TOKEN_EXPIRATION || '20m' }
  );
  const refreshToken = jwt.sign(
    { id: user._id, role: tokenRole },
    process.env.REFRESH_TOKEN_SECRET,
    { expiresIn: process.env.REFRESH_TOKEN_EXPIRATION || '30d' }
  );
  return { accessToken, refreshToken };
}

module.exports = { generateTokens, getCookieOptions, getClearCookieOptions };
