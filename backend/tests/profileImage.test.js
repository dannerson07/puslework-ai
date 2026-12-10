const { PassThrough } = require("node:stream");
const request = require("supertest");

jest.mock("../config/cloudinaryConfig", () => ({
  uploader: {
    upload_stream: jest.fn(),
    destroy: jest.fn(),
  },
}));

const cloudinary = require("../config/cloudinaryConfig");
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
const uploadedImage = {
  secure_url: "https://res.cloudinary.com/demo/image/upload/mock-avatar.png",
  public_id: "pulseworks/profile-images/mock-avatar",
};

let userNumber = 0;

async function createSignedInUser() {
  userNumber += 1;

  const user = await User.create({
    fullName: "Image Test User",
    email: `image-user-${userNumber}@example.com`,
    password,
  });
  const agent = request.agent(app);

  await agent
    .post("/api/auth/login")
    .send({ email: user.email, password })
    .expect(204);

  return { user, agent };
}

beforeEach(() => {
  cloudinary.uploader.upload_stream.mockImplementation((_options, callback) => {
    const stream = new PassThrough();
    stream.on("finish", () => callback(null, uploadedImage));
    return stream;
  });

  cloudinary.uploader.destroy.mockResolvedValue({ result: "ok" });
});

describe("Profile image API", () => {
  it("uploads and deletes an image using mocked Cloudinary operations", async () => {
    const { user, agent } = await createSignedInUser();
    const png = Buffer.from(
      "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aM1sAAAAASUVORK5CYII=",
      "base64"
    );

    const uploaded = await agent
      .post("/api/users/me/profile-image")
      .attach("profileImage", png, {
        filename: "avatar.png",
        contentType: "image/png",
      })
      .expect(200);

    expect(uploaded.body.profileImage).toEqual(uploadedImage);
    expect(cloudinary.uploader.upload_stream).toHaveBeenCalledTimes(1);

    const savedUser = await User.findById(user.id);
    expect(savedUser.profileImage.public_id).toBe(uploadedImage.public_id);

    await agent.delete("/api/users/me/profile-image").expect(204);

    expect(cloudinary.uploader.destroy).toHaveBeenCalledWith(
      uploadedImage.public_id,
      expect.objectContaining({ resource_type: "image", invalidate: true })
    );

    const updatedUser = await User.findById(user.id);
    expect(updatedUser.profileImage).toBeNull();
  });

  it("rejects image content that does not match its declared type", async () => {
    const { agent } = await createSignedInUser();

    await agent
      .post("/api/users/me/profile-image")
      .attach("profileImage", Buffer.from("not a PNG"), {
        filename: "avatar.png",
        contentType: "image/png",
      })
      .expect(415);

    expect(cloudinary.uploader.upload_stream).not.toHaveBeenCalled();
  });
});
