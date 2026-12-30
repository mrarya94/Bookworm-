import express from "express";
import cloudinary from "../lib/cloudinary.js";
import Book from "../models/Book.js";
import protectRoute from "../middleware/auth.middleware.js";

const router = express.Router();

router.post("/", protectRoute, async (req, res) => {
  try {
    const { title, caption, rating, image, isPaid, price, qrCode, sellerPhone, sellerEmail, contentUrl } = req.body;

    if (!title || !rating) {
      return res.status(400).json({ message: "Please provide book title and rating" });
    }

    if (isPaid && req.user.sellerStatus !== "approved") {
      return res.status(403).json({
        message: "Please pay ₹10 and get Admin approval before selling paid books",
      });
    }

    // upload the image to cloudinary if configured and image is provided
    let imageUrl = image || "";
    if (imageUrl && process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY) {
      const uploadResponse = await cloudinary.uploader.upload(imageUrl);
      imageUrl = uploadResponse.secure_url;
    }

    // upload PDF to cloudinary if it's a base64 data URL and cloudinary is configured
    let finalContentUrl = contentUrl || "";
    if (
      finalContentUrl.startsWith("data:") &&
      process.env.CLOUDINARY_CLOUD_NAME &&
      process.env.CLOUDINARY_API_KEY
    ) {
      const pdfUpload = await cloudinary.uploader.upload(finalContentUrl, {
        resource_type: "auto",
      });
      finalContentUrl = pdfUpload.secure_url;
    }

    // save to the database
    const newBook = new Book({
      title,
      caption: caption || "",
      rating,
      image: imageUrl,
      isPaid: Boolean(isPaid),
      price: isPaid ? price || "" : "",
      qrCode: isPaid ? qrCode || "" : "",
      sellerPhone: isPaid ? sellerPhone || "" : "",
      sellerEmail: isPaid ? sellerEmail || "" : "",
      contentUrl: finalContentUrl,
      user: req.user._id,
    });

    await newBook.save();

    if (isPaid) {
      req.user.sellerStatus = "none";
      await req.user.save();
    }

    res.status(201).json(newBook);
  } catch (error) {
    console.log("Error creating book", error);
    res.status(500).json({ message: error.message });
  }
});

// pagination => infinite loading
router.get("/", protectRoute, async (req, res) => {
  // example call from react native - frontend
  // const response = await fetch("http://localhost:3000/api/books?page=1&limit=5");
  try {
    const page = req.query.page || 1;
    const limit = req.query.limit || 2;
    const skip = (page - 1) * limit;

    const books = await Book.find()
      .sort({ createdAt: -1 }) // desc
      .skip(skip)
      .limit(limit)
      .populate("user", "username profileImage");

    const totalBooks = await Book.countDocuments();

    res.send({
      books,
      currentPage: page,
      totalBooks,
      totalPages: Math.ceil(totalBooks / limit),
    });
  } catch (error) {
    console.log("Error in get all books route", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// get recommended books by the logged in user
router.get("/user", protectRoute, async (req, res) => {
  try {
    const books = await Book.find({ user: req.user._id }).sort({ createdAt: -1 });
    res.json(books);
  } catch (error) {
    console.error("Get user books error:", error.message);
    res.status(500).json({ message: "Server error" });
  }
});

router.delete("/:id", protectRoute, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    // check if user is the creator of the book
    if (book.user.toString() !== req.user._id.toString())
      return res.status(401).json({ message: "Unauthorized" });

    // https://res.cloudinary.com/de1rm4uto/image/upload/v1741568358/qyup61vejflxxw8igvi0.png
    // delete image from cloduinary as well
    if (book.image && book.image.includes("cloudinary")) {
      try {
        const publicId = book.image.split("/").pop().split(".")[0];
        await cloudinary.uploader.destroy(publicId);
      } catch (deleteError) {
        console.log("Error deleting image from cloudinary", deleteError);
      }
    }

    await book.deleteOne();

    res.json({ message: "Book deleted successfully" });
  } catch (error) {
    console.log("Error deleting book", error);
    res.status(500).json({ message: "Internal server error" });
  }
});

// toggle like on a book
router.post("/:id/like", protectRoute, async (req, res) => {
  try {
    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    const userId = req.user._id.toString();
    const index = book.likes.findIndex((id) => id.toString() === userId);
    if (index === -1) book.likes.push(req.user._id);
    else book.likes.splice(index, 1);

    await book.save();
    res.json({ likes: book.likes });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// toggle bookmark/save on a book
router.post("/:id/save", protectRoute, async (req, res) => {
  try {
    const user = req.user;
    const bookId = req.params.id;
    const index = user.savedBooks.findIndex((id) => id.toString() === bookId);
    if (index === -1) user.savedBooks.push(bookId);
    else user.savedBooks.splice(index, 1);

    await user.save();
    res.json({ savedBooks: user.savedBooks });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// get saved books for current user
router.get("/saved", protectRoute, async (req, res) => {
  try {
    const populated = await req.user.populate({
      path: "savedBooks",
      populate: { path: "user", select: "username profileImage" },
    });
    res.json(populated.savedBooks || []);
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// add comment to a book
router.post("/:id/comment", protectRoute, async (req, res) => {
  try {
    const { text } = req.body;
    if (!text || !text.trim()) return res.status(400).json({ message: "Comment text is required" });

    const book = await Book.findById(req.params.id);
    if (!book) return res.status(404).json({ message: "Book not found" });

    book.comments.push({
      user: req.user._id,
      username: req.user.username,
      text: text.trim(),
    });
    await book.save();
    res.status(201).json({ comments: book.comments });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

// unlock a paid book
router.post("/:id/unlock", protectRoute, async (req, res) => {
  try {
    const user = req.user;
    const bookId = req.params.id;
    if (!user.purchasedBooks.some((id) => id.toString() === bookId)) {
      user.purchasedBooks.push(bookId);
      await user.save();
    }
    res.json({ purchasedBooks: user.purchasedBooks });
  } catch (error) {
    res.status(500).json({ message: "Internal server error" });
  }
});

export default router;
