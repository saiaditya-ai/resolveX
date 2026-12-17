const jwt = require("jsonwebtoken");
const User = require("../models/User");
const { AppError } = require("../utils/AppError");
const { asyncHandler } = require("../utils/asyncHandler");

const COOKIE_NAME = "resolveiq_session";

function cookieOptions(config) {
  return {
    httpOnly: true,
    secure: config.nodeEnv === "production",
    sameSite: "lax",
    path: "/api",
  };
}

function issueSession(res, user, config) {
  const token = jwt.sign({}, config.jwtSecret, {
    subject: user.id,
    issuer: config.jwtIssuer,
    expiresIn: "8h",
  });
  res.cookie(COOKIE_NAME, token, { ...cookieOptions(config), maxAge: 8 * 60 * 60 * 1000 });
}

const authenticate = asyncHandler(async (req, _res, next) => {
  const token = req.cookies[COOKIE_NAME];
  if (!token) throw new AppError(401, "UNAUTHENTICATED", "Please sign in");

  const config = req.app.locals.config;
  let claims;
  try {
    claims = jwt.verify(token, config.jwtSecret, { issuer: config.jwtIssuer });
  } catch (_error) {
    throw new AppError(401, "INVALID_SESSION", "Please sign in again");
  }

  const user = await User.findById(claims.sub).select("name email role isActive");
  if (!user || !user.isActive) throw new AppError(401, "INVALID_SESSION", "Please sign in again");
  req.user = { id: user.id, name: user.name, email: user.email, role: user.role };
  next();
});

function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Please sign in"));
    if (!roles.includes(req.user.role)) return next(new AppError(403, "FORBIDDEN", "You do not have permission"));
    next();
  };
}

function requireAuthentication(req, _res, next) {
  if (!req.user) return next(new AppError(401, "UNAUTHENTICATED", "Please sign in"));
  next();
}

function verifyOrigin(config) {
  return (req, _res, next) => {
    const unsafe = !["GET", "HEAD", "OPTIONS"].includes(req.method);
    const origin = req.get("origin");
    if (unsafe && origin && origin !== config.clientOrigin) {
      return next(new AppError(403, "INVALID_ORIGIN", "Request origin is not allowed"));
    }
    next();
  };
}

module.exports = {
  COOKIE_NAME,
  cookieOptions,
  issueSession,
  authenticate,
  requireAuthentication,
  requireRole,
  verifyOrigin,
};
