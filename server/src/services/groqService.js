const { AppError } = require("../utils/AppError");

function sanitizeText(value) {
  return String(value || "").replace(/[\r\n]+/g, " ").slice(0, 10000);
}

async function analyze(config, incident, memories) {
  if (!config.groqApiKey) {
    throw new AppError(503, "GROQ_NOT_CONFIGURED", "Groq is not configured. Set GROQ_API_KEY on the server.");
  }
  const evidence = memories.map((memory, index) =>
    `${index + 1}. [memory id: ${memory.id || "unknown"}] ${sanitizeText(memory.text)}`
  ).join("\n");
  const system = [
    "You are ResolveIQ, an incident-response assistant.",
    "Use retrieved Hindsight memories only as evidence. Never invent prior incidents or claim a fix is verified.",
    "Distinguish confirmed facts, likely hypotheses, investigation steps, and suggested remediation.",
    "Ask for missing evidence when needed.",
    "Return only valid JSON with this shape:",
    '{"diagnosis":"short diagnosis","likelyCauses":["..."],"investigationSteps":["..."],"suggestedRemediation":["..."],"confidence":"low|medium|high with uncertainty explanation"}',
  ].join(" ");
  const user = [
    `Incident title: ${sanitizeText(incident.title)}`,
    `Service/component: ${sanitizeText(incident.service)}`,
    `Environment: ${sanitizeText(incident.environment) || "Not specified"}`,
    `Description/symptoms: ${sanitizeText(incident.description)}`,
    `Error/log excerpt: ${sanitizeText(incident.errorDetails) || "Not provided"}`,
    `Retrieved Hindsight memories (${memories.length}):`,
    evidence || "None. Clearly state that no relevant Hindsight memory was retrieved.",
  ].join("\n");
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 30000);
  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.groqApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        model: config.groqModel || "openai/gpt-oss-120b",
        temperature: 0.2,
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
      }),
      signal: controller.signal,
    });
    const payload = await response.json().catch(() => ({}));
    if (!response.ok) throw new AppError(502, "GROQ_REQUEST_FAILED", "Groq could not generate incident guidance.");
    const content = payload.choices?.[0]?.message?.content;
    if (!content) throw new AppError(502, "GROQ_EMPTY_RESPONSE", "Groq returned no incident guidance.");
    const parsed = JSON.parse(content);
    return {
      diagnosis: parsed.diagnosis || "No diagnosis could be verified.",
      likelyCauses: Array.isArray(parsed.likelyCauses) ? parsed.likelyCauses : [],
      investigationSteps: Array.isArray(parsed.investigationSteps) ? parsed.investigationSteps : [],
      suggestedRemediation: Array.isArray(parsed.suggestedRemediation) ? parsed.suggestedRemediation : [],
      confidence: parsed.confidence || "Low: insufficient evidence",
    };
  } catch (error) {
    if (error instanceof AppError) throw error;
    throw new AppError(502, "GROQ_UNAVAILABLE", "Groq is unavailable or returned invalid guidance.");
  } finally {
    clearTimeout(timer);
  }
}

module.exports = { analyze };
