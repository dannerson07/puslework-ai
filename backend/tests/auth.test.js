const request = require("supertest");
const app = require("../app");
const User = require("../models/User");
const { connectTestDB, clearTestDB, closeTestDB } = require("./dbHelper");

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

describe("Authentication API (/api/auth)", () => {
  const validUser = {
    fullName: "Jane Doe",
    email: "jane@example.com",
    password: "Password123!",
  };

  describe("POST /api/auth/register", () => {
    it("registers a new employee with 201 and omits password", async () => {
      const res = await request(app).post("/api/auth/register").send(validUser);

      expect(res.status).toBe(201);
      expect(res.body).toMatchObject({
        fullName: "Jane Doe",
        email: "jane@example.com",
        role: "employee",
        isActive: true,
      });
      expect(res.body.password).toBeUndefined();

      const saved = await User.findOne({ email: "jane@example.com" }).select("+password");
      expect(saved).not.toBeNull();
      expect(saved.password).not.toBe(validUser.password);
    });

    it("rejects duplicate email with 409", async () => {
      await request(app).post("/api/auth/register").send(validUser);
      const res = await request(app).post("/api/auth/register").send(validUser);

      expect(res.status).toBe(409);
      expect(res.body.error).toMatch(/already registered/i);
    });

    it("rejects invalid email and short password with 400", async () => {
      const res = await request(app).post("/api/auth/register").send({
        fullName: "Bad User",
        email: "not-an-email",
        password: "short",
      });

      expect(res.status).toBe(400);
      expect(res.body.fields).toBeDefined();
    });

    it("rejects role injection on public registration with 400", async () => {
      const res = await request(app).post("/api/auth/register").send({
        ...validUser,
        role: "admin",
      });

      expect(res.status).toBe(400);
      expect(res.body.error).toMatch(/only fullName, email, and password/i);
    });
  });

  describe("POST /api/auth/login", () => {
    beforeEach(async () => {
      await User.create(validUser);
    });

    it("logs in valid user with 204 and sets HttpOnly token cookie", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });

      expect(res.status).toBe(204);
      const cookies = res.headers["set-cookie"] || [];
      expect(cookies.some((c) => c.startsWith("token=") && c.includes("HttpOnly"))).toBe(true);
    });

    it("rejects wrong password with 401", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: validUser.email,
        password: "WrongPassword1!",
      });

      expect(res.status).toBe(401);
      expect(res.body.error).toMatch(/invalid email or password/i);
    });

    it("rejects missing credentials with 400", async () => {
      const res = await request(app).post("/api/auth/login").send({
        email: "",
        password: "",
      });

      expect(res.status).toBe(400);
    });

    it("blocks deactivated accounts with 403", async () => {
      await User.updateOne({ email: validUser.email }, { $set: { isActive: false } });

      const res = await request(app).post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });

      expect(res.status).toBe(403);
      expect(res.body.error).toMatch(/deactivated/i);
    });
  });

  describe("GET /api/auth/me & POST /api/auth/logout", () => {
    it("rejects unauthenticated and invalid token requests with 401", async () => {
      const noCookie = await request(app).get("/api/auth/me");
      expect(noCookie.status).toBe(401);

      const badCookie = await request(app)
        .get("/api/auth/me")
        .set("Cookie", ["token=invalid.jwt.token"]);
      expect(badCookie.status).toBe(401);
    });

    it("returns current user when authenticated and clears session on logout", async () => {
      await User.create(validUser);
      const agent = request.agent(app);

      const loginRes = await agent.post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });
      expect(loginRes.status).toBe(204);

      const meRes = await agent.get("/api/auth/me");
      expect(meRes.status).toBe(200);
      expect(meRes.body.email).toBe(validUser.email);

      const logoutRes = await agent.post("/api/auth/logout");
      expect(logoutRes.status).toBe(204);

      const afterLogout = await agent.get("/api/auth/me");
      expect(afterLogout.status).toBe(401);
    });

    it("rejects /api/auth/me with 403 if account is deactivated after login", async () => {
      const user = await User.create(validUser);
      const agent = request.agent(app);
      await agent.post("/api/auth/login").send({
        email: validUser.email,
        password: validUser.password,
      });

      await User.updateOne({ _id: user._id }, { $set: { isActive: false } });

      const meRes = await agent.get("/api/auth/me");
      expect(meRes.status).toBe(403);
    });
  });
});
