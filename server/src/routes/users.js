const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { asyncHandler } = require("../utils/asyncHandler");
const { createAgentSchema } = require("../validators/authSchemas");
const userController = require("../controllers/userController");

const router = express.Router();
router.use(authenticate, requireRole("Admin"));
router.get("/agents", asyncHandler(userController.listAgents));
router.post("/agents", validate(createAgentSchema), asyncHandler(userController.createAgent));

module.exports = router;
