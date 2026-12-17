const express = require("express");
const cookieParser = require("cookie-parser");
const cors = require("cors");
const helmet = require("helmet");
const healthRoutes = require("./routes/health");
const { notFound, errorHandler } = require("./middleware/errorHandler");
const authRoutes = require("./routes/auth");
const userRoutes = require("./routes/users");
const ticketRoutes = require("./routes/tickets");
const dashboardRoutes = require("./routes/dashboard");
const assistantRoutes = require("./routes/assistant");
const memoryRoutes = require("./routes/memory");
const { verifyOrigin } = require("./middleware/auth");

function createApp(config) {
  const app = express();
  app.locals.config = config;
  app.disable("x-powered-by");
  app.use(helmet());
  app.use(cors({ origin: config.clientOrigin, credentials: true }));
  app.use(express.json({ limit: "100kb" }));
  app.use(cookieParser());
  app.use(verifyOrigin(config));
  app.use("/api/health", healthRoutes);
  app.use("/api/auth", authRoutes);
  app.use("/api/users", userRoutes);
  app.use("/api/tickets", ticketRoutes);
  app.use("/api/dashboard", dashboardRoutes);
  app.use("/api/assistant", assistantRoutes);
  app.use("/api/memory", memoryRoutes);
  app.use(notFound);
  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
