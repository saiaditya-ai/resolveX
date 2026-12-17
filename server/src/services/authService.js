const bcrypt = require("bcryptjs");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");
const { AppError } = require("../utils/AppError");

function isPlaceholder(value) {
  return /change[_ -]?me|replace[-_ ]with|example\.com/i.test(value);
}

async function registerCustomer(input) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    const user = await User.create({ name: input.name, email: input.email, passwordHash, role: ROLES.CUSTOMER });
    return user;
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
    throw error;
  }
}

async function login(input) {
  const user = await User.findOne({ email: input.email }).select("+passwordHash");
  if (!user || !user.isActive || !(await bcrypt.compare(input.password, user.passwordHash))) {
    throw new AppError(401, "INVALID_CREDENTIALS", "Email or password is incorrect");
  }
  return user;
}

async function createAgent(input) {
  const existing = await User.exists({ email: input.email });
  if (existing) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
  const passwordHash = await bcrypt.hash(input.password, 12);
  try {
    return await User.create({
      name: input.name,
      email: input.email,
      passwordHash,
      role: ROLES.AGENT,
    });
  } catch (error) {
    if (error.code === 11000) throw new AppError(409, "EMAIL_IN_USE", "An account with this email already exists");
    throw error;
  }
}

async function createAdminSeed(source = process.env) {
  const name = source.ADMIN_NAME;
  const email = source.ADMIN_EMAIL && source.ADMIN_EMAIL.trim().toLowerCase();
  const password = source.ADMIN_PASSWORD;
  if (!name || !email || !password || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
    || [name, email, password].some(isPlaceholder)
    || password.length < 16 || Buffer.byteLength(password, "utf8") > 72) {
    throw new Error("Set ADMIN_NAME, ADMIN_EMAIL, and ADMIN_PASSWORD (16–72 UTF-8 bytes) before seeding");
  }
  if (await User.exists({ role: ROLES.ADMIN })) throw new Error("An Admin already exists; refusing to seed another");
  const passwordHash = await bcrypt.hash(password, 12);
  return User.create({ name, email, passwordHash, role: ROLES.ADMIN });
}

module.exports = { registerCustomer, login, createAgent, createAdminSeed };
