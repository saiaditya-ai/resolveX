const express = require("express");
const { authenticate } = require("../middleware/auth");
const { asyncHandler } = require("../utils/asyncHandler");
const dashboardController = require("../controllers/dashboardController");

const router = express.Router();
router.get("/summary", authenticate, asyncHandler(dashboardController.summary));

module.exports = router;
