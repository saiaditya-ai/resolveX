const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const request = require("supertest");
const { MongoMemoryServer } = require("mongodb-memory-server");
const { createApp } = require("../app");
const User = require("../models/User");
const Ticket = require("../models/Ticket");
const { ROLES } = require("../constants/roles");

const config = {
  nodeEnv: "test",
  clientOrigin: "http://localhost:5173",
  jwtSecret: "ticket-test-secret-with-more-than-thirty-two-characters",
  jwtIssuer: "resolveiq-test",
};

let mongo;
let app;

function session(user) {
  return `resolveiq_session=${jwt.sign({}, config.jwtSecret, {
    subject: user.id,
    issuer: config.jwtIssuer,
    expiresIn: "1h",
  })}`;
}

async function user(role, email) {
  return User.create({
    name: role,
    email,
    passwordHash: "not-used-by-session-test",
    role,
  });
}

async function newTicket(cookie) {
  const response = await request(app)
    .post("/api/tickets")
    .set("Cookie", cookie)
    .send({
      title: "Unable to access my account",
      description: "The sign in page rejects my valid account credentials.",
      category: "Account",
      priority: "High",
    })
    .expect(201);
  return response.body.data.ticket;
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
  app = createApp(config);
});

afterEach(async () => {
  if (mongoose.connection.readyState !== 1) return;
  await Promise.all([
    User.deleteMany({}),
    Ticket.deleteMany({}),
    mongoose.connection.collection("ticketcomments").deleteMany({}),
    mongoose.connection.collection("ticketactivities").deleteMany({}),
  ]);
});

afterAll(async () => {
  if (mongoose.connection.readyState !== 0) await mongoose.disconnect();
  if (mongo) await mongo.stop();
});

describe("ticket lifecycle and access scope", () => {
  test("requires confirmed resolution details and records Not resolved without memory retention", async () => {
    const customer = await user(ROLES.CUSTOMER, "resolution@example.com");
    const cookie = session(customer);
    const ticket = await newTicket(cookie);

    await request(app)
      .post(`/api/tickets/${ticket._id}/resolve`)
      .set("Cookie", cookie)
      .send({ outcome: "Resolved", rootCause: "", resolution: "" })
      .expect(400);

    await request(app)
      .post(`/api/tickets/${ticket._id}/resolve`)
      .set("Cookie", cookie)
      .send({ outcome: "Not resolved", notes: "Escalated for further investigation" })
      .expect(200)
      .expect((response) => {
        expect(response.body.data.ticket.resolutionConfirmed).toBe(false);
        expect(response.body.data.ticket.hindsightRetained).toBe(false);
      });
  });
  test("scopes ticket access, records assignment/status/comment activity, and enforces roles", async () => {
    const customer = await user(ROLES.CUSTOMER, "customer@example.com");
    const stranger = await user(ROLES.CUSTOMER, "stranger@example.com");
    const agent = await user(ROLES.AGENT, "agent@example.com");
    const admin = await user(ROLES.ADMIN, "admin@example.com");
    const customerCookie = session(customer);
    const adminCookie = session(admin);
    const ticket = await newTicket(customerCookie);

    await request(app)
      .post(`/api/tickets/${ticket._id}/comments`)
      .set("Cookie", customerCookie)
      .set("Origin", "https://attacker.example")
      .send({ body: "A cross-origin comment attempt." })
      .expect(403);
    await request(app).get(`/api/tickets/${ticket._id}`).set("Cookie", session(stranger)).expect(404);
    await request(app).get(`/api/tickets/${ticket._id}`).set("Cookie", session(agent)).expect(404);
    await request(app).get(`/api/tickets/${ticket._id}`).set("Cookie", adminCookie).expect(200);
    await request(app)
      .patch(`/api/tickets/${ticket._id}/status`)
      .set("Cookie", customerCookie)
      .send({ status: "Resolved" })
      .expect(403);

    await request(app)
      .patch(`/api/tickets/${ticket._id}/assignment`)
      .set("Cookie", adminCookie)
      .send({ agentId: agent.id })
      .expect(200);
    await request(app)
      .patch(`/api/tickets/${ticket._id}/status`)
      .set("Cookie", session(agent))
      .send({ status: "In Progress" })
      .expect(200);
    await request(app)
      .patch(`/api/tickets/${ticket._id}/status`)
      .set("Cookie", session(agent))
      .send({ status: "Closed" })
      .expect(409);

    await request(app)
      .post(`/api/tickets/${ticket._id}/comments`)
      .set("Cookie", session(agent))
      .send({ body: "I am investigating this issue." })
      .expect(201);
    await request(app)
      .get(`/api/tickets/${ticket._id}/comments`)
      .set("Cookie", customerCookie)
      .expect(200);
    await request(app)
      .get(`/api/tickets/${ticket._id}/comments`)
      .query({ page: "invalid" })
      .set("Cookie", customerCookie)
      .expect(400);
    await request(app)
      .get(`/api/tickets/${ticket._id}/comments`)
      .query({ page: 102, limit: 50 })
      .set("Cookie", customerCookie)
      .expect(400);
    await request(app)
      .get(`/api/tickets/${ticket._id}/activity`)
      .set("Cookie", customerCookie)
      .expect((response) => {
        expect(response.body.data.activities.map((item) => item.type)).toEqual([
          "created",
          "assigned",
          "status_changed",
          "comment_added",
        ]);
      });
    await request(app)
      .get(`/api/tickets/${ticket._id}/comments`)
      .set("Cookie", session(stranger))
      .expect(404);
  });

  test("rejects assigning a ticket to a non-Agent account", async () => {
    const customer = await user(ROLES.CUSTOMER, "customer@example.com");
    const otherCustomer = await user(ROLES.CUSTOMER, "other@example.com");
    const admin = await user(ROLES.ADMIN, "admin@example.com");
    const ticket = await newTicket(session(customer));

    await request(app)
      .patch(`/api/tickets/${ticket._id}/assignment`)
      .set("Cookie", session(admin))
      .send({ agentId: otherCustomer.id })
      .expect(400);
  });

  test("searches literal title text, filters and paginates safely, and scopes dashboard totals", async () => {
    const customer = await user(ROLES.CUSTOMER, "customer@example.com");
    const agent = await user(ROLES.AGENT, "agent@example.com");
    const admin = await user(ROLES.ADMIN, "admin@example.com");
    const customerCookie = session(customer);
    const adminCookie = session(admin);
    const first = await newTicket(customerCookie);
    const secondResponse = await request(app)
      .post("/api/tickets")
      .set("Cookie", customerCookie)
      .send({
        title: "Billing [urgent] issue",
        description: "My latest invoice has an unexpected charge on it.",
        category: "Billing",
        priority: "Critical",
      })
      .expect(201);
    const second = secondResponse.body.data.ticket;

    await request(app)
      .get("/api/tickets")
      .query({ q: "[urgent]", category: "Billing", priority: "Critical" })
      .set("Cookie", customerCookie)
      .expect(200)
      .expect((response) => {
        expect(response.body.data.tickets.map((item) => item._id)).toEqual([second._id]);
      });

    await request(app)
      .get("/api/tickets")
      .query({ limit: 1, page: 1, sortBy: "createdAt", sortOrder: "asc" })
      .set("Cookie", customerCookie)
      .expect(200)
      .expect((response) => {
        expect(response.body.meta).toMatchObject({ page: 1, limit: 1, total: 2, pages: 2 });
        expect(response.body.data.tickets).toHaveLength(1);
      });
    await request(app)
      .get("/api/tickets")
      .query({ sortBy: "passwordHash" })
      .set("Cookie", customerCookie)
      .expect(400);
    await request(app)
      .get("/api/tickets")
      .query({ page: 52, limit: 100 })
      .set("Cookie", customerCookie)
      .expect(400);

    await request(app)
      .patch(`/api/tickets/${first._id}/assignment`)
      .set("Cookie", adminCookie)
      .send({ agentId: agent.id })
      .expect(200);
    await request(app)
      .patch(`/api/tickets/${first._id}/status`)
      .set("Cookie", adminCookie)
      .send({ status: "Resolved" })
      .expect(200);
    await request(app)
      .get("/api/dashboard/summary")
      .set("Cookie", customerCookie)
      .expect(200)
      .expect((response) => {
        expect(response.body.data.totals).toEqual({ total: 2, open: 1, resolved: 1, pending: 1, recurring: 0 });
        expect(response.body.data.byStatus).toHaveLength(4);
        expect(response.body.data.byPriority.find((item) => item.value === "High").count).toBe(1);
        expect(response.body.data.byPriority.find((item) => item.value === "Critical").count).toBe(1);
      });
    await request(app)
      .get("/api/dashboard/summary")
      .set("Cookie", session(agent))
      .expect(200)
      .expect((response) => expect(response.body.data.totals.total).toBe(1));
  });
});
