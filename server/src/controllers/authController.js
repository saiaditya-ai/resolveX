const authService = require("../services/authService");
const User = require("../models/User");
const { COOKIE_NAME, cookieOptions, issueSession } = require("../middleware/auth");

async function register(req, res) {
  const user = await authService.registerCustomer(req.validated.body);
  issueSession(res, user, req.app.locals.config);
  res.status(201).json({ data: { user: user.toJSON() } });
}

async function login(req, res) {
  const user = await authService.login(req.validated.body);
  issueSession(res, user, req.app.locals.config);
  res.json({ data: { user: user.toJSON() } });
}

function logout(req, res) {
  res.clearCookie(COOKIE_NAME, cookieOptions(req.app.locals.config));
  res.json({ data: { message: "Signed out" } });
}

async function me(req, res) {
  const user = await User.findById(req.user.id).select("name email role createdAt");
  res.json({ data: { user } });
}

module.exports = { register, login, logout, me };
