const mongoose = require("mongoose");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../app");
const User = require("../models/User");
const { ROLES } = require("../constants/roles");

const config = {
  nodeEnv: "test",
  clientOrigin: "http://localhost:5173",
  jwtSecret: "test-secret-with-more-than-thirty-two-characters",
  jwtIssuer: "resolveiq-test",
};

let mongo;
let app;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp(config);
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  await User.deleteMany({});
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe("authentication and roles", () => {
  test("registration creates a Customer, returns no password hash, and establishes a session", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send({ name: "Rae Customer", email: "RAE@example.com", password: "a-secure-password" })
      .expect(201);

    expect(response.body.data.user.role).toBe(ROLES.CUSTOMER);
    expect(response.body.data.user.email).toBe("rae@example.com");
    expect(response.body.data.user.passwordHash).toBeUndefined();
    expect(response.headers["set-cookie"][0]).toContain("HttpOnly");
    await request(app)
      .get("/api/auth/me")
      .set("Cookie", response.headers["set-cookie"][0].split(";")[0])
      .expect(200);
  });

  test("rejects privilege fields and duplicate email registration", async () => {
    const payload = { name: "Rae", email: "rae@example.com", password: "a-secure-password" };
    await request(app).post("/api/auth/register").send({ ...payload, role: ROLES.ADMIN }).expect(400);
    await request(app).post("/api/auth/register").send(payload).expect(201);
    await request(app).post("/api/auth/register").send(payload).expect(409);
  });

  test("rejects passwords that exceed bcrypt's UTF-8 byte limit", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ name: "Rae", email: "rae@example.com", password: "あ".repeat(25) })
      .expect(400);
  });

  test("requires authentication and denies Admin-only Agent management to Customers", async () => {
    await request(app).get("/api/auth/me").expect(401);
    const registered = await request(app)
      .post("/api/auth/register")
      .send({ name: "Customer", email: "customer@example.com", password: "a-secure-password" })
      .expect(201);

    await request(app)
      .get("/api/users/agents")
      .set("Cookie", registered.headers["set-cookie"][0].split(";")[0])
      .expect(403);
  });

  test("Admin can provision Agents without granting privileges from request body", async () => {
    const passwordHash = "$2a$12$4Sj.p8HI1bGkz2TbPZIlxu7A3k9OB0YBXxKW4hHjCdY4L3VtyZ4oK";
    const admin = await User.create({
      name: "Admin",
      email: "admin@example.com",
      passwordHash,
      role: ROLES.ADMIN,
    });
    const jwt = require("jsonwebtoken").sign({}, config.jwtSecret, {
      subject: admin.id,
      issuer: config.jwtIssuer,
      expiresIn: "1h",
    });

    await request(app)
      .post("/api/users/agents")
      .set("Cookie", `resolveiq_session=${jwt}`)
      .send({ name: "Agent", email: "agent@example.com", password: "a-secure-password", role: ROLES.ADMIN })
      .expect(400);

    const created = await request(app)
      .post("/api/users/agents")
      .set("Cookie", `resolveiq_session=${jwt}`)
      .send({ name: "Agent", email: "agent@example.com", password: "a-secure-password" })
      .expect(201);
    expect(created.body.data.user.role).toBe(ROLES.AGENT);
    expect(created.body.data.user.passwordHash).toBeUndefined();
  });

  test("rejects state-changing requests from an untrusted browser origin", async () => {
    await request(app)
      .post("/api/auth/login")
      .set("Origin", "https://attacker.example")
      .send({ email: "x@example.com", password: "irrelevant" })
      .expect(403);
  });
});
