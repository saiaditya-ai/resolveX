const hindsight = require("../services/hindsightService");
const groq = require("../services/groqService");

const config = {
  hindsightApiUrl: "https://api.hindsight.test",
  hindsightApiKey: "hsk_test",
  hindsightBankId: "resolveiq-incidents",
  groqApiKey: "gsk_test",
  groqModel: "openai/gpt-oss-120b",
};

afterEach(() => {
  jest.restoreAllMocks();
});

test("recall normalizes documented Hindsight results", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      results: [{ id: "memory-1", text: "Restarting the pool resolved the timeout", type: "experience", context: "confirmed incident resolution" }],
    }),
  });
  const result = await hindsight.recall(config, "Database timeout");
  expect(result.memories).toHaveLength(1);
  expect(result.memories[0].id).toBe("memory-1");
  expect(global.fetch.mock.calls[0][0]).toContain("/v1/default/banks/resolveiq-incidents/memories/recall");
});

test("Hindsight recall failure is explicit and not treated as memory", async () => {
  global.fetch = jest.fn().mockResolvedValue({ ok: false, json: async () => ({ detail: "bad key" }) });
  await expect(hindsight.recall(config, "Database timeout")).rejects.toMatchObject({
    code: "HINDSIGHT_REQUEST_FAILED",
  });
});

test("Groq analysis uses memories as evidence and parses structured output", async () => {
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => ({
      choices: [{ message: { content: JSON.stringify({
        diagnosis: "Pool exhaustion is likely.",
        likelyCauses: ["Connections not released"],
        investigationSteps: ["Inspect pool metrics"],
        suggestedRemediation: ["Release connections"],
        confidence: "Medium: based on recalled evidence",
      }) } }],
    }),
  });
  const result = await groq.analyze(config, {
    title: "Database timeout",
    service: "Payments API",
    description: "Queries time out",
  }, [{ id: "memory-1", text: "Pool exhaustion was confirmed" }]);
  expect(result.likelyCauses).toContain("Connections not released");
  expect(global.fetch.mock.calls[0][0]).toBe("https://api.groq.com/openai/v1/chat/completions");
});

test("missing Groq credentials do not fabricate guidance", async () => {
  await expect(groq.analyze({ ...config, groqApiKey: "" }, {
    title: "Database timeout",
    description: "Queries time out",
  }, [])).rejects.toMatchObject({ code: "GROQ_NOT_CONFIGURED" });
});
