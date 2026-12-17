const express = require("express");
const { authenticate, requireRole } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { asyncHandler } = require("../utils/asyncHandler");
const {
  createTicketSchema,
  ticketIdSchema,
  statusSchema,
  assignmentSchema,
  ticketHistorySchema,
  commentSchema,
  ticketListSchema,
  resolveTicketSchema,
} = require("../validators/ticketSchemas");
const ticketController = require("../controllers/ticketController");

const router = express.Router();
router.use(authenticate);
router.get("/", validate(ticketListSchema), asyncHandler(ticketController.list));
router.post("/", requireRole("Customer"), validate(createTicketSchema), asyncHandler(ticketController.create));
router.get("/:id", validate(ticketIdSchema), asyncHandler(ticketController.get));
router.post("/:id/resolve", validate(resolveTicketSchema), asyncHandler(ticketController.resolve));
router.patch("/:id/status", requireRole("Agent", "Admin"), validate(statusSchema), asyncHandler(ticketController.updateStatus));
router.patch("/:id/assignment", requireRole("Admin"), validate(assignmentSchema), asyncHandler(ticketController.assign));
router.get("/:id/comments", validate(ticketHistorySchema), asyncHandler(ticketController.comments));
router.post("/:id/comments", validate(commentSchema), asyncHandler(ticketController.addComment));
router.get("/:id/activity", validate(ticketHistorySchema), asyncHandler(ticketController.activity));

module.exports = router;
