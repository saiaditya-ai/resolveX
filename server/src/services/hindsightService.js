const { AppError } = require("../utils/AppError");

function configured(config) {
  return Boolean(config.hindsightApiKey && config.hindsightBankId);
}

async function request(config, path, body, timeoutMs = 15000) {
  if (!configured(config)) {
    throw new AppError(503, "HINDSIGHT_NOT_CONFIGURED", "Hindsight is not configured. Set HINDSIGHT_API_KEY and HINDSIGHT_BANK_ID.");
  }
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch(`${config.hindsightApiUrl}${path}`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.hindsightApiKey}`,
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(body),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) {
      throw new AppError(502, "HINDSIGHT_REQUEST_FAILED", "Hindsight could not complete the memory request.");
    }
    return payload;
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "HINDSIGHT_UNAVAILABLE", "Hindsight is unavailable or timed out.");
  } finally {
    clearTimeout(timer);
  }
}

async function recall(config, query) {
  const payload = await request(
    config,
    `/v1/default/banks/${encodeURIComponent(config.hindsightBankId)}/memories/recall`,
    { query, budget: "mid", max_tokens: 4096, types: ["world", "experience", "observation"], include: { facts: {}, entities: {} } },
  );
  const results = Array.isArray(payload.results) ? payload.results : [];
  return {
    memories: results.map((memory) => ({
      id: memory.id || memory.memory_id || memory.chunk_id || null,
      text: memory.text || "",
      type: memory.type || null,
      context: memory.context || null,
      entities: Array.isArray(memory.entities) ? memory.entities : [],
      occurredStart: memory.occurred_start || null,
      occurredEnd: memory.occurred_end || null,
    })),
    trace: payload.trace || null,
  };
}

async function retain(config, incident, incidentId) {
  const documentId = `resolveiq-incident-${incidentId}`;
  const content = [
    `Confirmed incident resolution`,
    `Incident: ${incident.title}`,
    `Service/component: ${incident.service || "General"}`,
    `Environment: ${incident.environment || "Not specified"}`,
    `Symptoms: ${incident.description}`,
    `Error signature: ${incident.errorDetails || "Not provided"}`,
    `Confirmed root cause: ${incident.rootCause}`,
    `Confirmed resolution: ${incident.resolution}`,
    `Outcome: Resolved`,
  ].join("\n");
  return request(
    config,
    `/v1/default/banks/${encodeURIComponent(config.hindsightBankId)}/memories`,
    {
      async: false,
      items: [{
        content,
        context: "confirmed incident resolution",
        document_id: documentId,
        timestamp: new Date().toISOString(),
        metadata: {
          source: "ResolveIQ",
          incident_id: String(incidentId),
          service: incident.service || "General",
          environment: incident.environment || "unspecified",
          outcome: "resolved",
        },
        tags: ["resolveiq", "incident-resolution", `service:${incident.service || "general"}`],
      }],
    },
  );
}

async function status(config) {
  return {
    configured: configured(config),
    apiUrl: config.hindsightApiUrl,
    bankId: config.hindsightBankId || null,
  };
}

module.exports = { recall, retain, status };
