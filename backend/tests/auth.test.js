const bcrypt = require("bcryptjs");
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

const registration = {
  fullName: "Test User",
  email: "test@example.com",
  password: "correct-horse-battery",
};

describe("Authentication API", () => {
  it("registers a user without returning the password", async () => {
    const response = await request(app)
      .post("/api/auth/register")
      .send(registration)
      .expect(201);

    expect(response.body.email).toBe("test@example.com");
    expect(response.body.role).toBe("employee");
    expect(response.body).not.toHaveProperty("password");

    const savedUser = await User.findOne({ email: registration.email }).select(
      "+password"
    );
    expect(savedUser.password).not.toBe(registration.password);
    await expect(
      bcrypt.compare(registration.password, savedUser.password)
    ).resolves.toBe(true);
  });

  it("rejects registration with missing required fields", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ email: registration.email })
      .expect(400);
  });

  it("does not allow public registration to assign a role", async () => {
    await request(app)
      .post("/api/auth/register")
      .send({ ...registration, role: "admin" })
      .expect(400);
  });

  it("rejects a duplicate email address", async () => {
    await request(app)
      .post("/api/auth/register")
      .send(registration)
      .expect(201);

    await request(app)
      .post("/api/auth/register")
      .send({ ...registration, fullName: "Another User" })
      .expect(409);
  });

  it("rejects login with invalid input or incorrect credentials", async () => {
    await request(app)
      .post("/api/auth/login")
      .send({ email: "", password: "" })
      .expect(400);

    await User.create(registration);

    await request(app)
      .post("/api/auth/login")
      .send({ email: registration.email, password: "wrong-password" })
      .expect(401);
  });

  it("logs in, sets an HttpOnly cookie, and returns the signed-in user", async () => {
    await User.create(registration);
    const agent = request.agent(app);

    const login = await agent
      .post("/api/auth/login")
      .send({
        email: registration.email,
        password: registration.password,
      })
      .expect(204);

    const authCookie = login.headers["set-cookie"]?.find((value) =>
      value.startsWith("token=")
    );
    expect(authCookie).toBeDefined();
    expect(authCookie).toMatch(/httponly/i);

    const response = await agent.get("/api/auth/me").expect(200);
    expect(response.body.email).toBe(registration.email);
    expect(response.body).not.toHaveProperty("password");
    expect(response.headers["cache-control"]).toBe("no-store");
  });

  it("rejects login for a deactivated account", async () => {
    await User.create({ ...registration, isActive: false });

    await request(app)
      .post("/api/auth/login")
      .send({
        email: registration.email,
        password: registration.password,
      })
      .expect(403);
  });

  it("requires authentication for the current-user route", async () => {
    await request(app).get("/api/auth/me").expect(401);
  });

  it("clears the session cookie on logout", async () => {
    await User.create(registration);
    const agent = request.agent(app);

    await agent
      .post("/api/auth/login")
      .send({
        email: registration.email,
        password: registration.password,
      })
      .expect(204);

    await agent.post("/api/auth/logout").expect(204);
    await agent.get("/api/auth/me").expect(401);
  });
});