const mongoose = require("mongoose");
const request = require("supertest");
const app = require("../app");
const User = require("../models/User");
const {
  connectTestDatabase,
  clearTestDatabase,
  closeTestDatabase,
} = require("./dbHelper");

beforeAll(connectTestDatabase);
afterEach(clearTestDatabase);
afterAll(closeTestDatabase);

const password = "test-password-123";
let userNumber = 0;

async function createUser(overrides = {}) {
  userNumber += 1;

  return User.create({
    fullName: `Test User ${userNumber}`,
    email: `user-${userNumber}@example.com`,
    password,
    ...overrides,
  });
}

async function signIn(user) {
  const agent = request.agent(app);

  await agent
    .post("/api/auth/login")
    .send({ email: user.email, password })
    .expect(204);

  return agent;
}

async function createAdminAgent() {
  const admin = await createUser({ role: "admin" });
  return { admin, agent: await signIn(admin) };
}

describe("Admin user API", () => {
  it("requires authentication and admin authorization", async () => {
    await request(app).get("/api/users").expect(401);

    const manager = await createUser({ role: "manager" });
    const managerAgent = await signIn(manager);

    await managerAgent.get("/api/users").expect(403);
    await managerAgent
      .post("/api/users")
      .send({ fullName: "New Employee", email: "new@example.com", password })
      .expect(403);
  });

  it("creates, lists, and reads a user without returning the password", async () => {
    const { agent } = await createAdminAgent();

    const created = await agent
      .post("/api/users")
      .send({
        fullName: "New Employee",
        email: "NEW@example.com",
        password,
      })
      .expect(201);

    expect(created.body.email).toBe("new@example.com");
    expect(created.body.role).toBe("employee");
    expect(created.body).not.toHaveProperty("password");

    const listed = await agent.get("/api/users").expect(200);
    expect(listed.body).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ _id: created.body._id }),
      ])
    );

    const read = await agent
      .get(`/api/users/${created.body._id}`)
      .expect(200);
    expect(read.body.fullName).toBe("New Employee");
    expect(read.body).not.toHaveProperty("password");
  });

  it("updates a user's profile and rejects unsupported fields", async () => {
    const { agent } = await createAdminAgent();
    const employee = await createUser();

    const updated = await agent
      .put(`/api/users/${employee.id}`)
      .send({ fullName: "Updated Name" })
      .expect(200);

    expect(updated.body.fullName).toBe("Updated Name");

    await agent
      .put(`/api/users/${employee.id}`)
      .send({ role: "admin" })
      .expect(400);
  });

  it("changes a user's role and activation status", async () => {
    const { agent } = await createAdminAgent();
    const employee = await createUser();

    const promoted = await agent
      .put(`/api/users/${employee.id}/role`)
      .send({ role: "manager" })
      .expect(200);
    expect(promoted.body.role).toBe("manager");

    const deactivated = await agent
      .put(`/api/users/${employee.id}/activation`)
      .send({ isActive: false })
      .expect(200);
    expect(deactivated.body.isActive).toBe(false);
  });

  it("lets an admin delete another user but not their own account", async () => {
    const { admin, agent } = await createAdminAgent();
    const employee = await createUser();

    await agent.delete(`/api/users/${admin.id}`).expect(403);
    await agent.delete(`/api/users/${employee.id}`).expect(204);
    await expect(User.findById(employee.id)).resolves.toBeNull();
  });

  it("returns client errors for malformed or missing user IDs", async () => {
    const { agent } = await createAdminAgent();

    await agent.get("/api/users/not-an-id").expect(400);
    const missingId = new mongoose.Types.ObjectId().toString();
    await agent.get(`/api/users/${missingId}`).expect(404);
  });
});