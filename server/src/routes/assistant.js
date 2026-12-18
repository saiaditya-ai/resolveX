const express = require("express");
const { authenticate } = require("../middleware/auth");
const { validate } = require("../middleware/validate");
const { asyncHandler } = require("../utils/asyncHandler");
const { z } = require("zod");

const router = express.Router();
const analyzeSchema = z.object({
  incidentId: z.string().regex(/^[a-f\d]{24}$/i).optional(),
  title: z.string().trim().min(3).max(160).optional(),
  service: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().min(10).max(10000).optional(),
  environment: z.enum(["Development", "Staging", "Production"]).optional(),
  errorDetails: z.string().trim().max(5000).optional(),
}).strict().refine((value) => value.incidentId || (value.title && value.description), {
  message: "Provide an incidentId or title and description",
});

router.use(authenticate);
router.post("/analyze", asyncHandler(async (req, res, next) => {
  const parsed = analyzeSchema.safeParse(req.body);
  if (!parsed.success) {
    const { AppError } = require("../utils/AppError");
    return next(new AppError(400, "VALIDATION_ERROR", "Request validation failed", parsed.error.flatten()));
  }
  const Ticket = require("../models/Ticket");
  const hindsight = require("../services/hindsightService");
  const groq = require("../services/groqService");
  let incident = parsed.data;
  if (parsed.data.incidentId) {
    const visibility = req.user.role === "Admin" ? {} : req.user.role === "Agent" ? { assignedTo: req.user.id } : { createdBy: req.user.id };
    const found = await Ticket.findOne({ _id: parsed.data.incidentId, ...visibility });
    if (!found) {
      const { AppError } = require("../utils/AppError");
      throw new AppError(404, "INCIDENT_NOT_FOUND", "Incident not found");
    }
    incident = found.toObject();
  }
  let recall;
  try {
    const query = [incident.title, incident.service, incident.description, incident.errorDetails].filter(Boolean).join("\n");
    recall = await hindsight.recall(req.app.locals.config, query);
  } catch (error) {
    if (parsed.data.incidentId) {
      await Ticket.findByIdAndUpdate(parsed.data.incidentId, {
        $push: { memoryActivity: { type: "recall_error", bankId: req.app.locals.config.hindsightBankId, success: false, message: error.message } },
      });
    }
    return res.status(error.status || 502).json({
      error: {
        code: error.code || "HINDSIGHT_REQUEST_FAILED",
        message: error.message,
      },
    });
  }
  const guidance = await groq.analyze(req.app.locals.config, incident, recall.memories);
  const analysisEntry = {
    diagnosis: guidance.diagnosis,
    likelyCauses: guidance.likelyCauses,
    investigationSteps: guidance.investigationSteps,
    suggestedRemediation: guidance.suggestedRemediation,
    confidence: guidance.confidence,
    memoryUsed: recall.memories.length > 0,
    memories: recall.memories,
  };
  const memoryActivityEntry = {
    type: "recall",
    query: [incident.title, incident.service, incident.description, incident.errorDetails].filter(Boolean).join("\n"),
    bankId: req.app.locals.config.hindsightBankId,
    memoryIds: recall.memories.map((memory) => memory.id).filter(Boolean),
    success: true,
    message: `${recall.memories.length} memories recalled`,
  };
  let incidentId = parsed.data.incidentId || null;
  if (incidentId) {
    await Ticket.findByIdAndUpdate(incidentId, {
      $push: {
        aiAnalyses: analysisEntry,
        memoryActivity: memoryActivityEntry,
      },
    });
  } else {
    const created = await Ticket.create({
      title: parsed.data.title,
      service: parsed.data.service || "General",
      description: parsed.data.description,
      environment: parsed.data.environment || "",
      errorDetails: parsed.data.errorDetails || "",
      category: "Technical",
      priority: "Medium",
      status: "Open",
      createdBy: req.user.id,
      aiAnalyses: [analysisEntry],
      memoryActivity: [memoryActivityEntry],
    });
    incidentId = created._id.toString();
  }
  const result = {
    ...guidance,
    incidentId,
    priorIncidentMatches: recall.memories,
    memoryUsed: recall.memories.length > 0,
    memoryReferences: recall.memories.map((memory) => memory.id).filter(Boolean),
  };
  res.json({ data: result });
}));

module.exports = router;
