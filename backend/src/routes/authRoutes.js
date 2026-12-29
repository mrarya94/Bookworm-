import express from "express";
import User from "../models/User.js";
import jwt from "jsonwebtoken";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

const generateToken = (userId) => {
  return jwt.sign({ userId }, process.env.JWT_SECRET, { expiresIn: "15d" });
};

router.post("/register", async (req, res) => {
  try {
    const { email, username, password } = req.body;

    if (!username || !email || !password) {
      return res.status(400).json({ message: "All fields are required" });
    }

    if (password.length < 6) {
      return res.status(400).json({ message: "Password should be at least 6 characters long" });
    }

    if (username.length < 3) {
      return res.status(400).json({ message: "Username should be at least 3 characters long" });
    }

    // check if user already exists
    const existingEmail = await User.findOne({ email });
    if (existingEmail) {
      return res.status(400).json({ message: "Email already exists" });
    }

    const existingUsername = await User.findOne({ username });
    if (existingUsername) {
      return res.status(400).json({ message: "Username already exists" });
    }

    // get random avatar
    const profileImage = `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;

    const user = new User({
      email,
      username,
      password,
      profileImage,
    });

    await user.save();

    const token = generateToken(user._id);

    res.status(201).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.log("Error in register route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) return res.status(400).json({ message: "All fields are required" });

    // check if user exists
    const user = await User.findOne({ email });
    if (!user) return res.status(400).json({ message: "Invalid credentials" });

    // check if password is correct
    const isPasswordCorrect = await user.comparePassword(password);
    if (!isPasswordCorrect) return res.status(400).json({ message: "Invalid credentials" });

    const token = generateToken(user._id);

    res.status(200).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.log("Error in login route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/forgot-password", async (req, res) => {
  try {
    const { email, newPassword } = req.body;

    if (!email || !newPassword) {
      return res.status(400).json({ message: "Email and new password are required" });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "Password should be at least 6 characters long" });
    }

    const user = await User.findOne({ email });
    if (!user) {
      return res.status(404).json({ message: "No user found with this email" });
    }

    user.password = newPassword;
    await user.save();

    res.status(200).json({ message: "Password updated successfully" });
  } catch (error) {
    console.log("Error in forgot-password route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.post("/social-login", async (req, res) => {
  try {
    const { provider, identifier } = req.body;

    if (!provider || !identifier) {
      return res.status(400).json({ message: "Provider and email/phone are required" });
    }

    const cleanId = identifier.trim().toLowerCase();
    const email = cleanId.includes("@") ? cleanId : `${cleanId}@${provider.toLowerCase()}.bookworm.local`;

    let user = await User.findOne({ email });

    if (!user) {
      const baseName = cleanId.split("@")[0].replace(/[^a-z0-9_]/g, "") || provider.toLowerCase();
      const username = `${baseName}_${Math.floor(100 + Math.random() * 900)}`;
      const profileImage = `https://api.dicebear.com/7.x/avataaars/svg?seed=${username}`;

      user = new User({
        email,
        username,
        password: Math.random().toString(36).slice(-10) + "A1!",
        profileImage,
      });
      await user.save();
    }

    const token = generateToken(user._id);

    res.status(200).json({
      token,
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.log("Error in social-login route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

router.put("/profile", protectRoute, async (req, res) => {
  try {
    const { username, profileImage } = req.body;
    const user = await User.findById(req.user._id);

    if (!user) {
      return res.status(404).json({ message: "User not found" });
    }

    if (username && username.trim().length >= 3) {
      user.username = username.trim();
    }
    if (profileImage) {
      user.profileImage = profileImage;
    }

    await user.save();

    res.status(200).json({
      user: {
        id: user._id,
        username: user.username,
        email: user.email,
        profileImage: user.profileImage,
        createdAt: user.createdAt,
      },
    });
  } catch (error) {
    console.log("Error in update profile route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// Get current logged-in user (to refresh sellerStatus, savedBooks, purchasedBooks)
router.get("/me", protectRoute, async (req, res) => {
  try {
    const u = req.user;
    res.json({
      user: {
        id: u._id,
        username: u.username,
        email: u.email,
        profileImage: u.profileImage,
        sellerStatus: u.sellerStatus,
        savedBooks: u.savedBooks,
        purchasedBooks: u.purchasedBooks,
        createdAt: u.createdAt,
      },
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// User requests seller access by paying ₹10
router.post("/request-seller", protectRoute, async (req, res) => {
  try {
    const { utr, screenshot } = req.body;
    if (!utr && !screenshot) {
      return res.status(400).json({ message: "Please provide ₹10 UPI UTR or payment screenshot" });
    }

    if (utr && utr.trim()) {
      const duplicateUtr = await User.findOne({
        "sellerPaymentProof.utr": utr.trim(),
        _id: { $ne: req.user._id },
      });
      if (duplicateUtr) {
        return res.status(400).json({ message: "This UPI UTR has already been used!" });
      }
    }

    const user = await User.findById(req.user._id);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.sellerStatus = "pending";
    user.sellerPaymentProof = { utr: utr || "", screenshot: screenshot || "" };
    await user.save();

    res.json({
      message: "₹10 Seller request submitted! Waiting for admin approval.",
      sellerStatus: user.sellerStatus,
    });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// Admin: get all pending/approved seller requests
router.get("/admin/seller-requests", async (req, res) => {
  try {
    const users = await User.find({ sellerStatus: { $in: ["pending", "approved"] } })
      .select("username email sellerStatus sellerPaymentProof createdAt")
      .sort({ updatedAt: -1 });
    res.json(users);
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// Admin: approve or reject a seller request
router.post("/admin/approve-seller/:userId", async (req, res) => {
  try {
    const { status } = req.body; // "approved" or "none"
    const user = await User.findById(req.params.userId);
    if (!user) return res.status(404).json({ message: "User not found" });

    user.sellerStatus = status === "approved" ? "approved" : "none";
    await user.save();

    res.json({ message: `Seller ${user.sellerStatus}`, user });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
