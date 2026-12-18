const mongoose = require("mongoose");
const { CATEGORIES, PRIORITIES, STATUSES } = require("../constants/tickets");

const ticketSchema = new mongoose.Schema(
  {
    title: { type: String, required: true, trim: true, minlength: 3, maxlength: 160 },
    description: { type: String, required: true, trim: true, minlength: 10, maxlength: 10000 },
    category: { type: String, required: true, enum: CATEGORIES },
    priority: { type: String, required: true, enum: PRIORITIES, default: "Medium" },
    status: { type: String, required: true, enum: STATUSES, default: "Open" },
    isDemo: { type: Boolean, default: false },
    service: { type: String, trim: true, maxlength: 120, default: "General" },
    environment: { type: String, trim: true, enum: ["Development", "Staging", "Production", ""], default: "" },
    errorDetails: { type: String, trim: true, maxlength: 5000, default: "" },
    rootCause: { type: String, trim: true, maxlength: 5000, default: "" },
    resolution: { type: String, trim: true, maxlength: 10000, default: "" },
    resolutionConfirmed: { type: Boolean, default: false },
    resolutionOutcome: { type: String, enum: ["Resolved", "Not resolved", ""], default: "" },
    resolutionNotes: { type: String, trim: true, maxlength: 5000, default: "" },
    hindsightRetained: { type: Boolean, default: false },
    hindsightRetainedAt: { type: Date, default: null },
    aiAnalyses: [{
      diagnosis: String,
      likelyCauses: [String],
      investigationSteps: [String],
      suggestedRemediation: [String],
      confidence: String,
      memoryUsed: Boolean,
      memories: [{
        id: String,
        text: String,
        type: { type: String },
        context: String,
      }],
      createdAt: { type: Date, default: Date.now },
    }],
    memoryActivity: [{
      type: { type: String, enum: ["recall", "retain", "recall_error", "retain_error"] },
      query: String,
      bankId: String,
      memoryIds: [String],
      success: Boolean,
      message: String,
      createdAt: { type: Date, default: Date.now },
    }],
    createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    assignedTo: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  },
  { timestamps: true },
);

ticketSchema.index({ createdBy: 1, createdAt: -1 });
ticketSchema.index({ assignedTo: 1, status: 1, updatedAt: -1 });
ticketSchema.index({ status: 1, priority: 1, updatedAt: -1 });
module.exports = mongoose.model("Ticket", ticketSchema);
