require("dotenv").config();

const { loadEnv } = require("./config/env");
const { connectDatabase } = require("./config/db");
const { createApp } = require("./app");

async function start() {
  const config = loadEnv();
  await connectDatabase(config.mongoUri);
  const server = createApp(config).listen(config.port, () => {
    console.log(`ResolveIQ API listening on port ${config.port}`);
  });

  const shutdown = () => server.close(async () => {
    const mongoose = require("mongoose");
    await mongoose.disconnect();
    process.exit(0);
  });
  process.on("SIGINT", shutdown);
  process.on("SIGTERM", shutdown);
}

if (require.main === module) {
  start().catch((error) => {
    console.error("Failed to start ResolveIQ API:", error.message);
    process.exitCode = 1;
  });
}

module.exports = { start };
