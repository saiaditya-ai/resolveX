const dashboardService = require("../services/dashboardService");

async function summary(req, res) {
  const summaryData = await dashboardService.getSummary(req.user);
  res.json({ data: summaryData });
}

module.exports = { summary };
