const Ticket = require("../models/Ticket");
const { ROLES } = require("../constants/roles");
const { STATUSES, PRIORITIES } = require("../constants/tickets");

function scope(user) {
  if (user.role === ROLES.ADMIN) return {};
  if (user.role === ROLES.AGENT) return { assignedTo: user.id };
  return { createdBy: user.id };
}

function completeDistribution(rows, values) {
  const counts = new Map(rows.map((row) => [row._id, row.count]));
  return values.map((value) => ({ value, count: counts.get(value) || 0 }));
}

async function getSummary(user) {
  const filter = scope(user);
  const [total, open, resolved, pending, statusRows, priorityRows, recurringRows] = await Promise.all([
    Ticket.countDocuments(filter),
    Ticket.countDocuments({ ...filter, status: "Open" }),
    Ticket.countDocuments({ ...filter, status: "Resolved" }),
    Ticket.countDocuments({ ...filter, status: { $in: ["Open", "In Progress"] } }),
    Ticket.aggregate([{ $match: filter }, { $group: { _id: "$status", count: { $sum: 1 } } }]),
    Ticket.aggregate([{ $match: filter }, { $group: { _id: "$priority", count: { $sum: 1 } } }]),
    Ticket.aggregate([
      { $match: filter },
      { $group: { _id: { $toLower: "$title" }, count: { $sum: 1 } } },
      { $match: { count: { $gt: 1 } } },
      { $count: "count" },
    ]),
  ]);
  const recurring = recurringRows[0]?.count || 0;
  return {
    totals: { total, open, resolved, pending, recurring },
    byStatus: completeDistribution(statusRows, STATUSES),
    byPriority: completeDistribution(priorityRows, PRIORITIES),
  };
}

module.exports = { getSummary };
