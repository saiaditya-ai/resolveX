const ticketService = require("../services/ticketService");

async function list(req, res) {
  const result = await ticketService.listTickets(req.user, req.validated.query);
  res.json({ data: { tickets: result.tickets }, meta: result.meta });
}

async function create(req, res) {
  const ticket = await ticketService.createTicket(req.validated.body, req.user);
  res.status(201).json({ data: { ticket } });
}

async function get(req, res) {
  const ticket = await ticketService.getTicket(req.validated.params.id, req.user);
  res.json({ data: { ticket } });
}

async function updateStatus(req, res) {
  const ticket = await ticketService.changeStatus(req.validated.params.id, req.validated.body.status, req.user);
  res.json({ data: { ticket } });
}

async function assign(req, res) {
  const ticket = await ticketService.assignTicket(req.validated.params.id, req.validated.body.agentId, req.user);
  res.json({ data: { ticket } });
}

async function comments(req, res) {
  const result = await ticketService.listComments(req.validated.params.id, req.user, req.validated.query);
  res.json({ data: { comments: result.comments }, meta: result.meta });
}

async function addComment(req, res) {
  const comment = await ticketService.addComment(req.validated.params.id, req.validated.body.body, req.user);
  res.status(201).json({ data: { comment } });
}

async function activity(req, res) {
  const result = await ticketService.listActivity(req.validated.params.id, req.user, req.validated.query);
  res.json({ data: { activities: result.activities }, meta: result.meta });
}

async function resolve(req, res) {
  const ticket = await ticketService.resolveTicket(req.validated.params.id, req.validated.body, req.user);
  if (req.validated.body.outcome === "Resolved" && !ticket.hindsightRetained) {
    const hindsight = require("../services/hindsightService");
    try {
      await hindsight.retain(req.app.locals.config, ticket, ticket.id);
      ticket.hindsightRetained = true;
      ticket.hindsightRetainedAt = new Date();
      ticket.memoryActivity.push({
        type: "retain",
        bankId: req.app.locals.config.hindsightBankId,
        success: true,
        message: "Confirmed resolution retained in Hindsight",
      });
      await ticket.save();
    } catch (error) {
      ticket.memoryActivity.push({
        type: "retain_error",
        bankId: req.app.locals.config.hindsightBankId,
        success: false,
        message: error.message,
      });
      await ticket.save();
    }
  }
  res.json({ data: { ticket } });
}

module.exports = { list, create, get, updateStatus, assign, comments, addComment, activity, resolve };
