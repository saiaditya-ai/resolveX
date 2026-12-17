const mongoose = require("mongoose");
const Ticket = require("../models/Ticket");
const TicketComment = require("../models/TicketComment");
const TicketActivity = require("../models/TicketActivity");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");
const { AppError } = require("../utils/AppError");

function visibilityQuery(user) {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.AGENT) return { assignedTo: user.id };
  return { createdBy: user.id };
}

async function findVisibleTicket(ticketId, user) {
  const ticket = await Ticket.findOne({ _id: ticketId, ...visibilityQuery(user) })
    .populate("createdBy", "name email")
    .populate("assignedTo", "name email");
  if (!ticket) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket not found");
  return ticket;
}

async function createTicket(input, user) {
  const ticket = await Ticket.create({
    ...input,
    createdBy: user.id,
    status: "Open",
    assignedTo: null,
  });
  await TicketActivity.create({
    ticket: ticket.id,
    actor: user.id,
    type: "created",
    to: { status: ticket.status },
  });
  return findVisibleTicket(ticket.id, user);
}

function escapeRegex(value) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

async function listTickets(user, filters) {
  const { page, limit, status, priority, category, q, sortBy, sortOrder } = filters;
  const conditions = [visibilityQuery(user)];
  if (status) conditions.push({ status });
  if (priority) conditions.push({ priority });
  if (category) conditions.push({ category });
  if (q) {
    const search = [{ title: { $regex: escapeRegex(q), $options: "i" } }];
    if (mongoose.Types.ObjectId.isValid(q)) search.push({ _id: new mongoose.Types.ObjectId(q) });
    conditions.push({ $or: search });
  }
  const query = { $and: conditions };
  const direction = sortOrder === "asc" ? 1 : -1;
  const [tickets, total] = await Promise.all([
    Ticket.find(query)
      .populate("createdBy", "name")
      .populate("assignedTo", "name")
      .sort({ [sortBy]: direction, _id: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Ticket.countDocuments(query),
  ]);
  return { tickets, meta: { page, limit, total, pages: Math.ceil(total / limit) } };
}

const AGENT_STATUS_TRANSITIONS = {
  Open: ["In Progress", "Resolved"],
  "In Progress": ["Open", "Resolved"],
  Resolved: ["Closed"],
  Closed: [],
};

async function changeStatus(ticketId, status, user) {
  const ticket = await findVisibleTicket(ticketId, user);
  const previous = ticket.status;
  const allowed = user.role === ROLES.ADMIN || AGENT_STATUS_TRANSITIONS[previous]?.includes(status);
  if (user.role !== ROLES.ADMIN && user.role !== ROLES.AGENT) {
    throw new AppError(403, "FORBIDDEN", "Only Agents and Admins can update ticket status");
  }
  if (!allowed) throw new AppError(409, "INVALID_STATUS_TRANSITION", `Cannot move a ticket from ${previous} to ${status}`);
  if (previous === status) return ticket;

  ticket.status = status;
  await ticket.save();
  await TicketActivity.create({
    ticket: ticket.id,
    actor: user.id,
    type: "status_changed",
    from: { status: previous },
    to: { status },
  });
  return findVisibleTicket(ticket.id, user);
}

async function assignTicket(ticketId, agentId, user) {
  const ticket = await Ticket.findById(ticketId);
  if (!ticket) throw new AppError(404, "TICKET_NOT_FOUND", "Ticket not found");

  let agent = null;
  if (agentId !== null) {
    agent = await User.findOne({ _id: agentId, role: ROLES.AGENT, isActive: true }).select("_id");
    if (!agent) throw new AppError(400, "INVALID_AGENT", "Assignment target must be an active Agent");
  }

  const previous = ticket.assignedTo ? ticket.assignedTo.toString() : null;
  const next = agent ? agent.id : null;
  if (previous === next) return findVisibleTicket(ticket.id, user);

  ticket.assignedTo = agent ? agent._id : null;
  await ticket.save();
  await TicketActivity.create({
    ticket: ticket.id,
    actor: user.id,
    type: previous === null ? "assigned" : "reassigned",
    from: { agentId: previous },
    to: { agentId: next },
  });
  return Ticket.findById(ticket.id)
    .populate("createdBy", "name email")
    .populate("assignedTo", "name email");
}

async function listComments(ticketId, user, { page = 1, limit = 50 } = {}) {
  await findVisibleTicket(ticketId, user);
  const safePage = Math.max(1, Number(page));
  const safeLimit = Math.min(100, Math.max(1, Number(limit)));
  const query = { ticket: ticketId };
  const [comments, total] = await Promise.all([
    TicketComment.find(query)
      .populate("author", "name role")
      .sort({ createdAt: 1, _id: 1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    TicketComment.countDocuments(query),
  ]);
  return { comments, meta: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) } };
}

async function addComment(ticketId, body, user) {
  const ticket = await findVisibleTicket(ticketId, user);
  const comment = await TicketComment.create({ ticket: ticket.id, author: user.id, body });
  await TicketActivity.create({
    ticket: ticket.id,
    actor: user.id,
    type: "comment_added",
    to: { commentId: comment.id },
  });
  return comment.populate("author", "name role");
}

async function listActivity(ticketId, user, { page = 1, limit = 50 } = {}) {
  await findVisibleTicket(ticketId, user);
  const safePage = Math.max(1, Number(page));
  const safeLimit = Math.min(100, Math.max(1, Number(limit)));
  const query = { ticket: ticketId };
  const [activities, total] = await Promise.all([
    TicketActivity.find(query)
      .populate("actor", "name role")
      .sort({ createdAt: 1, _id: 1 })
      .skip((safePage - 1) * safeLimit)
      .limit(safeLimit),
    TicketActivity.countDocuments(query),
  ]);
  return { activities, meta: { page: safePage, limit: safeLimit, total, pages: Math.ceil(total / safeLimit) } };
}

async function getTicket(ticketId, user) {
  if (!mongoose.Types.ObjectId.isValid(ticketId)) throw new AppError(400, "INVALID_TICKET_ID", "Ticket ID is invalid");
  return findVisibleTicket(ticketId, user);
}

async function resolveTicket(ticketId, input, user) {
  const ticket = await findVisibleTicket(ticketId, user);
  if (!["Resolved", "Not resolved"].includes(input.outcome)) {
    throw new AppError(400, "INVALID_RESOLUTION_OUTCOME", "Outcome must be Resolved or Not resolved");
  }
  ticket.resolutionOutcome = input.outcome;
  ticket.resolutionNotes = input.notes || "";
  if (input.outcome === "Resolved") {
    if (!input.rootCause?.trim() || !input.resolution?.trim()) {
      throw new AppError(400, "CONFIRMATION_REQUIRED", "Confirmed root cause and resolution steps are required.");
    }
    ticket.rootCause = input.rootCause.trim();
    ticket.resolution = input.resolution.trim();
    ticket.resolutionConfirmed = true;
    ticket.status = "Resolved";
  } else {
    ticket.status = "In Progress";
  }
  await ticket.save();
  await TicketActivity.create({
    ticket: ticket.id,
    actor: user.id,
    type: "status_changed",
    from: { status: ticket.status },
    to: { status: ticket.status },
  });
  return findVisibleTicket(ticket.id, user);
}

module.exports = {
  createTicket,
  listTickets,
  getTicket,
  changeStatus,
  assignTicket,
  listComments,
  addComment,
  listActivity,
  resolveTicket,
};
