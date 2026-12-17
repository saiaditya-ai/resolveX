const User = require("../models/User");
const authService = require("../services/authService");

async function listAgents(_req, res) {
  const agents = await User.find({ role: "Agent", isActive: true })
    .select("name email createdAt")
    .sort({ name: 1 });
  res.json({ data: { agents } });
}

async function createAgent(req, res) {
  const agent = await authService.createAgent(req.validated.body);
  res.status(201).json({ data: { user: agent.toJSON() } });
}

module.exports = { listAgents, createAgent };
