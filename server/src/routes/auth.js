const express = require("express");
const rateLimit = require("express-rate-limit");
const authController = require("../controllers/authController");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { asyncHandler } = require("../utils/asyncHandler");
const { registerSchema, loginSchema } = require("../validators/authSchemas");

const router = express.Router();
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});
const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: (req) => req.app.locals.config.nodeEnv === "test" ? 100 : 5,
  standardHeaders: "draft-7",
  legacyHeaders: false,
});

router.post("/register", registerLimiter, validate(registerSchema), asyncHandler(authController.register));
router.post("/login", loginLimiter, validate(loginSchema), asyncHandler(authController.login));
router.post("/logout", authenticate, authController.logout);
router.get("/me", authenticate, asyncHandler(authController.me));

module.exports = router;
