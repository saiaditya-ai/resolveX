const { loadEnv } = require("../config/env");

const valid = {
  MONGODB_URI: "mongodb://127.0.0.1:27017/resolveiq",
  JWT_SECRET: "a-unique-generated-test-secret-with-more-than-32-characters",
  CLIENT_ORIGIN: "http://localhost:5173",
};

describe("environment configuration", () => {
  test("normalizes the frontend origin and accepts valid runtime configuration", () => {
    expect(loadEnv({ ...valid, CLIENT_ORIGIN: "http://localhost:5173/" })).toMatchObject({
      clientOrigin: "http://localhost:5173",
      port: 5000,
    });
  });

  test("rejects sample JWT secrets and invalid ports", () => {
    expect(() => loadEnv({ ...valid, JWT_SECRET: "CHANGE_ME_GENERATE_UNIQUE_RANDOM_SECRET_AT_LEAST_32_CHARACTERS" }))
      .toThrow("unique random secret");
    expect(() => loadEnv({ ...valid, PORT: "70000" })).toThrow("PORT must be an integer");
  });
});
