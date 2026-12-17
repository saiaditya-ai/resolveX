const required = ["MONGODB_URI", "JWT_SECRET"];
const placeholderSecret = /change[_ -]?me|replace[-_ ]with|your[-_ ]?secret|example/i;

function loadEnv(source = process.env) {
  const missing = required.filter((key) => !source[key]);
  if (missing.length) {
    throw new Error(`Missing required environment variables: ${missing.join(", ")}`);
  }
  if (source.JWT_SECRET.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters");
  }
  if (placeholderSecret.test(source.JWT_SECRET)) {
    throw new Error("JWT_SECRET must be replaced with a unique random secret");
  }

  const port = Number(source.PORT || 5000);
  if (!Number.isInteger(port) || port < 1 || port > 65535) {
    throw new Error("PORT must be an integer between 1 and 65535");
  }
  let clientOrigin;
  try {
    const parsedOrigin = new URL(source.CLIENT_ORIGIN || "http://localhost:5173");
    if (!["http:", "https:"].includes(parsedOrigin.protocol)) throw new Error();
    clientOrigin = parsedOrigin.origin;
  } catch (_error) {
    throw new Error("CLIENT_ORIGIN must be a valid HTTP or HTTPS origin");
  }

  return {
    nodeEnv: source.NODE_ENV || "development",
    port,
    clientOrigin,
    mongoUri: source.MONGODB_URI,
    jwtSecret: source.JWT_SECRET,
    jwtIssuer: source.JWT_ISSUER || "resolveiq",
    groqApiKey: source.GROQ_API_KEY || "",
    groqModel: source.GROQ_MODEL || "openai/gpt-oss-120b",
    hindsightApiUrl: (source.HINDSIGHT_API_URL || "https://api.hindsight.ai").replace(/\/$/, ""),
    hindsightApiKey: source.HINDSIGHT_API_KEY || "",
    hindsightBankId: source.HINDSIGHT_BANK_ID || "resolveiq-incidents",
  };
}

module.exports = { loadEnv };
