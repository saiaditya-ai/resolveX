const { z } = require("zod");

const email = z.string().trim().email().max(254).transform((value) => value.toLowerCase());
const password = z.string().min(10).max(72).refine(
  (value) => Buffer.byteLength(value, "utf8") <= 72,
  "Password must be at most 72 bytes",
);
const loginPassword = z.string().min(1).max(72).refine(
  (value) => Buffer.byteLength(value, "utf8") <= 72,
  "Password must be at most 72 bytes",
);

const registerSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100),
    email,
    password,
  }).strict(),
});

const loginSchema = z.object({
  body: z.object({ email, password: loginPassword }).strict(),
});

const createAgentSchema = z.object({
  body: z.object({
    name: z.string().trim().min(1).max(100),
    email,
    password,
  }).strict(),
});

module.exports = { registerSchema, loginSchema, createAgentSchema };
