const express = require("express");
const hindsight = require("../services/hindsightService");

const router = express.Router();
router.get("/", async (_req, res) => {
  const config = _req.app.locals.config;
  const hindsightStatus = await hindsight.status(config);
  res.status(200).json({
    data: {
      status: "ok",
      groqConfigured: Boolean(config.groqApiKey),
      groqModel: config.groqModel,
      hindsight: hindsightStatus,
    },
  });
});

module.exports = router;
