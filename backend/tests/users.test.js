const { PassThrough } = require("node:stream");
const request = require("supertest");

const mockDestroy = jest.fn().mockResolvedValue({ result: "ok" });
const mockUploadStream = jest.fn((options, callback) => {
  const stream = new PassThrough();
  stream.on("finish", () => {
    callback(null, {
      secure_url: "https://res.cloudinary.com/demo/image/upload/v1/pulseworks/mock-avatar.png",
      public_id: "pulseworks/profile-images/mock-avatar",
    });
  });
  return stream;
});

jest.mock("../config/cloudinaryConfig", () => ({
  uploader: {
    upload_stream: (...args) => mockUploadStream(...args),
    destroy: (...args) => mockDestroy(...args),
  },
}));

const app = require("../app");
const User = require("../models/User");
const { connectTestDB, clearTestDB, closeTestDB } = require("./dbHelper");

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  await closeTestDB();
});

async function signInAgent(userData) {
  const user = await User.create(userData);
  const agent = request.agent(app);
  const res = await agent.post("/api/auth/login").send({
    email: userData.email,
    password: userData.password,
  });
  expect(res.status).toBe(204);
  return { user, agent };
}

describe("Admin User CRUD & Authorization (/api/users)", () => {
  const adminData = {
    fullName: "Admin User",
    email: "admin@pulseworks.test",
    password: "Password123!",
    role: "admin",
  };
  const managerData = {
    fullName: "Manager User",
    email: "manager@pulseworks.test",
    password: "Password123!",
    role: "manager",
  };
  const employeeData = {
    fullName: "Employee User",
    email: "employee@pulseworks.test",
    password: "Password123!",
    role: "employee",
  };

  describe("Authentication & RBAC Enforcement", () => {
    it("rejects unauthenticated requests with 401", async () => {
      const res = await request(app).get("/api/users");
      expect(res.status).toBe(401);
    });

    it("forbids non-admin roles from admin directory and user management endpoints", async () => {
      const { user: admin } = await signInAgent(adminData);
      const { agent: empAgent, user: emp } = await signInAgent(employeeData);
      const { agent: mgrAgent } = await signInAgent(managerData);

      expect((await empAgent.get("/api/users")).status).toBe(403);
      expect((await mgrAgent.get("/api/users")).status).toBe(403);
      expect((await empAgent.post("/api/users").send({
        fullName: "New One",
        email: "newone@test.com",
        password: "Password123!",
      })).status).toBe(403);
      expect((await empAgent.get(`/api/users/${admin._id}`)).status).toBe(403);
      expect((await empAgent.put(`/api/users/${admin._id}`).send({ fullName: "Hacked" })).status).toBe(403);
      expect((await empAgent.delete(`/api/users/${admin._id}`)).status).toBe(403);
      expect((await empAgent.put(`/api/users/${emp._id}/role`).send({ role: "admin" })).status).toBe(403);
      expect((await empAgent.put(`/api/users/${emp._id}/activation`).send({ isActive: false })).status).toBe(403);
    });

    it("allows non-admin users to view and update only their own account", async () => {
      const { agent: empAgent, user: emp } = await signInAgent(employeeData);

      const getOwn = await empAgent.get(`/api/users/${emp._id}`);
      expect(getOwn.status).toBe(200);
      expect(getOwn.body.email).toBe(employeeData.email);

      const updateOwn = await empAgent
        .put(`/api/users/${emp._id}`)
        .send({ fullName: "Updated Employee" });
      expect(updateOwn.status).toBe(200);
      expect(updateOwn.body.fullName).toBe("Updated Employee");
    });
  });

  describe("Admin CRUD Operations", () => {
    it("creates users, prevents duplicate emails, and rejects invalid inputs", async () => {
      const { agent: adminAgent } = await signInAgent(adminData);

      const created = await adminAgent.post("/api/users").send({
        fullName: "Alice Manager",
        email: "alice@pulseworks.test",
        password: "Password123!",
        role: "manager",
      });
      expect(created.status).toBe(201);
      expect(created.body.role).toBe("manager");
      expect(created.body.password).toBeUndefined();

      const dup = await adminAgent.post("/api/users").send({
        fullName: "Alice Duplicate",
        email: "alice@pulseworks.test",
        password: "Password123!",
      });
      expect(dup.status).toBe(409);

      const invalid = await adminAgent.post("/api/users").send({
        fullName: "Bad",
        email: "invalid-email",
        password: "123",
      });
      expect(invalid.status).toBe(400);

      const badRole = await adminAgent.post("/api/users").send({
        fullName: "Bad Role",
        email: "badrole@test.com",
        password: "Password123!",
        role: "superadmin",
      });
      expect(badRole.status).toBe(400);
    });

    it("lists users with search, role/status filters, and pagination", async () => {
      const { agent: adminAgent } = await signInAgent(adminData);
      await User.create([
        { fullName: "Charlie Dev", email: "charlie@test.com", password: "Password123!", role: "employee", isActive: true },
        { fullName: "Diana Lead", email: "diana@test.com", password: "Password123!", role: "manager", isActive: true },
        { fullName: "Evan Inactive", email: "evan@test.com", password: "Password123!", role: "employee", isActive: false },
      ]);

      const searchRes = await adminAgent.get("/api/users?search=Charlie&role=employee&status=active&page=1&limit=5");
      expect(searchRes.status).toBe(200);
      expect(searchRes.body.total).toBe(1);
      expect(searchRes.body.users[0].fullName).toBe("Charlie Dev");

      const pageRes = await adminAgent.get("/api/users?page=1&limit=2");
      expect(pageRes.status).toBe(200);
      expect(pageRes.body.users).toHaveLength(2);
      expect(pageRes.body.total).toBe(3);
      expect(pageRes.body.totalPages).toBe(2);

      const badQuery = await adminAgent.get("/api/users?role=unknown");
      expect(badQuery.status).toBe(400);
    });

    it("gets, updates, changes role, toggles activation, and deletes a user", async () => {
      const { agent: adminAgent, user: admin } = await signInAgent(adminData);
      const target = await User.create(employeeData);

      // Invalid ID -> 400
      expect((await adminAgent.get("/api/users/not-an-id")).status).toBe(400);

      // Get by ID -> 200
      const got = await adminAgent.get(`/api/users/${target._id}`);
      expect(got.status).toBe(200);
      expect(got.body.email).toBe(employeeData.email);

      // Update -> 200
      const updated = await adminAgent
        .put(`/api/users/${target._id}`)
        .send({ fullName: "Employee Renamed" });
      expect(updated.status).toBe(200);
      expect(updated.body.fullName).toBe("Employee Renamed");

      // Change role -> 200
      const promoted = await adminAgent
        .put(`/api/users/${target._id}/role`)
        .send({ role: "manager" });
      expect(promoted.status).toBe(200);
      expect(promoted.body.role).toBe("manager");

      // Admin cannot change own role -> 403
      expect((await adminAgent.put(`/api/users/${admin._id}/role`).send({ role: "employee" })).status).toBe(403);

      // Deactivate & reactivate -> 200
      const deactivated = await adminAgent
        .put(`/api/users/${target._id}/activation`)
        .send({ isActive: false });
      expect(deactivated.status).toBe(200);
      expect(deactivated.body.isActive).toBe(false);

      const reactivated = await adminAgent
        .put(`/api/users/${target._id}/activation`)
        .send({ isActive: true });
      expect(reactivated.status).toBe(200);
      expect(reactivated.body.isActive).toBe(true);

      // Admin cannot deactivate own account -> 403
      expect((await adminAgent.put(`/api/users/${admin._id}/activation`).send({ isActive: false })).status).toBe(403);

      // Delete -> 204
      const deleted = await adminAgent.delete(`/api/users/${target._id}`);
      expect(deleted.status).toBe(204);

      const missing = await adminAgent.get(`/api/users/${target._id}`);
      expect(missing.status).toBe(404);

      // Admin cannot delete own account -> 403
      expect((await adminAgent.delete(`/api/users/${admin._id}`)).status).toBe(403);
    });
  });

  describe("Mocked Cloudinary Profile Image Operations", () => {
    it("uploads and deletes profile image using mocked Cloudinary SDK", async () => {
      const { agent, user } = await signInAgent(employeeData);
      const png = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=", "base64");

      const uploadRes = await agent
        .post("/api/users/me/profile-image")
        .attach("profileImage", png, { filename: "avatar.png", contentType: "image/png" });

      expect(uploadRes.status).toBe(200);
      expect(uploadRes.body.profileImage).toEqual({
        secure_url: "https://res.cloudinary.com/demo/image/upload/v1/pulseworks/mock-avatar.png",
        public_id: "pulseworks/profile-images/mock-avatar",
      });
      expect(mockUploadStream).toHaveBeenCalledTimes(1);

      const updatedUser = await User.findById(user._id);
      expect(updatedUser.profileImage.public_id).toBe("pulseworks/profile-images/mock-avatar");

      const deleteRes = await agent.delete("/api/users/me/profile-image");
      expect(deleteRes.status).toBe(204);
      expect(mockDestroy).toHaveBeenCalledWith(
        "pulseworks/profile-images/mock-avatar",
        expect.objectContaining({ resource_type: "image", invalidate: true })
      );

      const clearedUser = await User.findById(user._id);
      expect(clearedUser.profileImage).toBeNull();
    });
  });
});
