const cloudinary = require("../config/cloudinaryConfig");
const User = require("../models/User");

function uploadImage(buffer) {
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder: "pulseworks/profile-images",
        resource_type: "image",
        allowed_formats: ["jpg", "jpeg", "png", "webp"],
      },
      (error, result) => {
        if (error) return reject(error);
        resolve(result);
      }
    );

    stream.on("error", reject);
    stream.end(buffer);
  });
}

async function removeCloudImage(publicId) {
  try {
    const result = await cloudinary.uploader.destroy(publicId, {
      resource_type: "image",
      invalidate: true,
    });

    if (result.result === "ok" || result.result === "not found") return true;
  } catch {
    // The caller can still report the image that was successfully saved.
  }
  console.error("Profile image cleanup needs retry:", publicId);
  return false;
}

async function uploadProfileImage(req, res, next) {
  if (!req.file?.buffer?.length) {
    return res.status(400).json({ error: "Choose a profile image to upload." });
  }

  try {
    const { fileTypeFromBuffer } = await import("file-type");
    let detected;

    try {
      detected = await fileTypeFromBuffer(req.file.buffer);
    } catch {
      return res.status(415).json({ error: "Couldn’t read the image format." });
    }

    if (!detected || detected.mime !== req.file.mimetype) {
      return res.status(415).json({
        error: "The file contents don’t match the selected image format.",
      });
    }

    let uploaded;
    try {
      uploaded = await uploadImage(req.file.buffer);
    } catch {
      return res.status(502).json({
        error: "Cloudinary couldn’t upload the image. Please try again.",
      });
    }

    const profileImage = {
      secure_url: uploaded.secure_url,
      public_id: uploaded.public_id,
    };

    let previousUser;
    try {
      previousUser = await User.findByIdAndUpdate(
        req.user._id,
        { $set: { profileImage } },
        { returnDocument: "before", runValidators: true }
      ).select("profileImage");
    } catch (error) {
      // A connection failure can leave the database write outcome unknown.
      console.error("Check profile image after database failure:", uploaded.public_id);
      return next(error);
    }

    if (!previousUser) {
      await removeCloudImage(uploaded.public_id);
      return res.status(404).json({ error: "Account no longer exists." });
    }

    if (previousUser.profileImage?.public_id) {
      const removed = await removeCloudImage(previousUser.profileImage.public_id);
      if (!removed) {
        return res.status(200).json({
          profileImage,
          warning: "New profile image saved. Previous image cleanup needs attention.",
        });
      }
    }

    return res.status(200).json({ profileImage });
  } catch (error) {
    return next(error);
  }
}

async function deleteProfileImage(req, res, next) {
  try {
    const user = await User.findById(req.user._id).select("profileImage");
    if (!user) return res.status(404).json({ error: "Account no longer exists." });

    const publicId = user.profileImage?.public_id;
    if (!publicId) return res.status(204).end();

    if (!(await removeCloudImage(publicId))) {
      return res.status(502).json({ error: "Couldn’t remove the image from Cloudinary. Please retry." });
    }

    // A concurrent upload may have replaced this image while Cloudinary was responding.
    await User.updateOne(
      { _id: user._id, "profileImage.public_id": publicId },
      { $set: { profileImage: null } }
    );
    return res.status(204).end();
  } catch (error) {
    return next(error);
  }
}

module.exports = { uploadProfileImage, deleteProfileImage };
