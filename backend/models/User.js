const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const userSchema = new mongoose.Schema(
  {
    fullName: {
      type: String,
      required: [true, "Full name is required."],
      trim: true,
    },
    email: {
      type: String,
      required: [true, "Email is required."],
      trim: true,
      lowercase: true,
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, "Enter a valid email address."],
      unique: true,
    },
    password: {
      type: String,
      required: [true, "Password is required."],
      minlength: [8, "Use at least 8 characters for the password."],
      validate: {
        validator: (value) => Buffer.byteLength(value, "utf8") <= 72,
        message: "Password must be 72 bytes or fewer.",
      },
      select: false,
    },
    role: {
      type: String,
      enum: ["employee", "manager", "admin"],
      default: "employee",
      required: true,
    },
    isActive: {
      type: Boolean,
      default: true,
      required: true,
    },
    profileImage: {
      type: new mongoose.Schema(
        {
          secure_url: { type: String, required: true },
          public_id: { type: String, required: true },
        },
        { _id: false }
      ),
      default: null,
    },
  },
  { timestamps: true }
);

userSchema.pre("save", async function () {
  if (!this.isModified("password")) {
    return;
  }

  this.password = await bcrypt.hash(this.password, 12);
});

userSchema.set("toJSON", {
  transform(_document, result) {
    delete result.password;
    return result;
  },
});

module.exports = mongoose.model("User", userSchema);
