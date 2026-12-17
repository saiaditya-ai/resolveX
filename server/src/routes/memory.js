const express = require("express");
const { authenticate } = require("../middleware/auth");
const { asyncHandler } = require("../utils/asyncHandler");
const { z } = require("zod");
const hindsight = require("../services/hindsightService");
const Ticket = require("../models/Ticket");

const router = express.Router();
router.use(authenticate);

router.post("/recall", asyncHandler(async (req, res) => {
  const parsed = z.object({
    query: z.string().trim().min(3).max(5000),
    incidentId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  }).strict().safeParse(req.body);
  if (!parsed.success) {
    const { AppError } = require("../utils/AppError");
    throw new AppError(400, "VALIDATION_ERROR", "Request validation failed", parsed.error.flatten());
  }
  const result = await hindsight.recall(req.app.locals.config, parsed.data.query);
  if (parsed.data.incidentId) {
    await Ticket.findByIdAndUpdate(parsed.data.incidentId, {
      $push: {
        memoryActivity: {
          type: "recall",
          query: parsed.data.query,
          bankId: req.app.locals.config.hindsightBankId,
          memoryIds: result.memories.map((memory) => memory.id).filter(Boolean),
          success: true,
          message: `${result.memories.length} memories recalled`,
        },
      },
    });
  }
  res.json({ data: result });
}));

router.get("/status", asyncHandler(async (req, res) => {
  res.json({ data: await hindsight.status(req.app.locals.config) });
}));

module.exports = router;
