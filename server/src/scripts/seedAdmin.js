require("dotenv").config();

const { loadEnv } = require("../config/env");
const { connectDatabase } = require("../config/db");
const { createAdminSeed } = require("../services/authService");

async function seed() {
  const config = loadEnv();
  await connectDatabase(config.mongoUri);
  try {
    const admin = await createAdminSeed();
    console.log(`Created Admin account ${admin.email}`);
  } finally {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
  }
}

seed().catch((error) => {
  console.error("Admin seed failed:", error.message);
  process.exitCode = 1;
});
