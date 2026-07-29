const express = require("express");
const cors = require("cors");
const cookieParser = require("cookie-parser");
const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { ObjectId } = require("mongodb");
const { connectDB } = require("./db");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;
const CLIENT_URL = process.env.CLIENT_URL || "http://localhost:3000";

app.use(
  cors({
    origin: function (origin, callback) {
      if (!origin) return callback(null, true);
      // Allow localhost or any vercel.app domain
      if (
        origin.includes("localhost") ||
        origin.includes("127.0.0.1") ||
        origin.endsWith(".vercel.app") ||
        (process.env.CLIENT_URL && origin === process.env.CLIENT_URL)
      ) {
        return callback(null, true);
      }
      return callback(null, true);
    },
    credentials: true,
  })
);
app.use(express.json());
app.use(cookieParser());

// Helper function to query string or ObjectId _id
function getQueryId(id) {
  try {
    return ObjectId.isValid(id) ? new ObjectId(id) : id;
  } catch {
    return id;
  }
}

// Root route
app.get("/", (req, res) => {
  res.json({ message: "NextMart Express API Running 🚀" });
});

// --- AUTH ROUTES ---

// POST /api/login
app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;
    const { db } = await connectDB();

    const user = await db.collection("users").findOne({ email });
    if (!user) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ error: "Invalid credentials" });
    }

    const token = jwt.sign(
      { id: user._id.toString(), email: user.email },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.json({ success: true });
  } catch (err) {
    console.error("Login error:", err);
    return res.status(500).json({ error: "Login failed" });
  }
});

// POST /api/signup
app.post("/api/signup", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ error: "All fields are required" });
    }

    const { db } = await connectDB();

    const existingUser = await db.collection("users").findOne({ email });
    if (existingUser) {
      return res.status(400).json({ error: "User already exists" });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const newUser = {
      name,
      email,
      password: hashedPassword,
      role: "user",
      createdAt: new Date().toISOString(),
    };

    const result = await db.collection("users").insertOne(newUser);

    const token = jwt.sign(
      { id: result.insertedId.toString(), email },
      process.env.JWT_SECRET,
      { expiresIn: "7d" }
    );

    res.cookie("token", token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
      path: "/",
      maxAge: 7 * 24 * 60 * 60 * 1000,
    });

    return res.status(201).json({ success: true });
  } catch (err) {
    console.error("Signup error:", err);
    return res.status(500).json({ error: "Registration failed" });
  }
});

// GET /api/me
app.get("/api/me", async (req, res) => {
  try {
    const token = req.cookies.token;
    if (!token) {
      return res.json(null);
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const { db } = await connectDB();

    const user = await db.collection("users").findOne({
      $or: [
        { _id: decoded.id },
        ...(ObjectId.isValid(decoded.id) ? [{ _id: new ObjectId(decoded.id) }] : []),
      ],
    });

    if (!user) {
      return res.json(null);
    }

    return res.json({
      id: user._id.toString(),
      name: user.name,
      email: user.email,
      role: user.role || "user",
    });
  } catch {
    return res.json(null);
  }
});

// POST /api/logout
app.post("/api/logout", (req, res) => {
  res.clearCookie("token", { path: "/" });
  return res.json({ success: true });
});

// --- PRODUCT ROUTES ---

// GET /api/products
app.get("/api/products", async (req, res) => {
  try {
    const {
      q = "",
      category = "",
      minPrice = "0",
      maxPrice = "999999",
      minRating = "0",
      sort = "newest",
      page = "1",
      limit = "12",
      featured,
    } = req.query;

    const { db } = await connectDB();

    const query = {
      price: { $gte: parseFloat(minPrice), $lte: parseFloat(maxPrice) },
      rating: { $gte: parseFloat(minRating) },
    };

    if (q) {
      query.$or = [
        { title: { $regex: q, $options: "i" } },
        { description: { $regex: q, $options: "i" } },
        { category: { $regex: q, $options: "i" } },
        { tags: { $regex: q, $options: "i" } },
      ];
    }

    if (category && category !== "all") {
      query.category = { $regex: category, $options: "i" };
    }

    if (featured === "true") {
      query.featured = true;
    }

    let sortObj = { createdAt: -1 };
    if (sort === "price_asc") sortObj = { price: 1 };
    else if (sort === "price_desc") sortObj = { price: -1 };
    else if (sort === "rating") sortObj = { rating: -1 };
    else if (sort === "newest") sortObj = { createdAt: -1 };

    const pageNum = parseInt(page);
    const limitNum = parseInt(limit);
    const skip = (pageNum - 1) * limitNum;

    const [products, total] = await Promise.all([
      db.collection("products").find(query).sort(sortObj).skip(skip).limit(limitNum).toArray(),
      db.collection("products").countDocuments(query),
    ]);

    const formattedProducts = products.map((product) => ({
      id: product._id.toString(),
      title: product.title,
      shortDescription: product.shortDescription || "",
      description: product.description,
      fullDescription: product.fullDescription || "",
      category: product.category,
      image: product.image,
      images: product.images || [product.image],
      price: product.price,
      rating: product.rating,
      stock: product.stock,
      featured: product.featured || false,
      tags: product.tags || [],
      discount: product.discount || 0,
      brand: product.brand || "",
      createdAt: product.createdAt,
    }));

    return res.json({
      products: formattedProducts,
      total,
      page: pageNum,
      limit: limitNum,
      totalPages: Math.ceil(total / limitNum),
    });
  } catch (error) {
    console.error("Fetch products error:", error);
    return res.status(500).json({ error: "Failed to fetch products" });
  }
});

// GET /api/products/:id
app.get("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { db } = await connectDB();
    const queryId = getQueryId(id);

    let product = await db.collection("products").findOne({ _id: queryId });
    if (!product && typeof queryId !== "string") {
      product = await db.collection("products").findOne({ _id: id });
    }

    if (!product) {
      return res.status(404).json({ error: "Product not found" });
    }

    const formattedProduct = {
      id: product._id.toString(),
      title: product.title,
      shortDescription: product.shortDescription || "",
      description: product.description,
      fullDescription: product.fullDescription || "",
      image: product.image,
      images: product.images || [product.image],
      category: product.category,
      price: product.price,
      rating: product.rating,
      stock: product.stock,
      featured: product.featured,
      discount: product.discount || 0,
      brand: product.brand || "",
      tags: product.tags || [],
    };

    return res.json(formattedProduct);
  } catch (error) {
    console.error("Get product error:", error);
    return res.status(500).json({ error: "Failed to fetch product" });
  }
});

// POST /api/products
app.post("/api/products", async (req, res) => {
  try {
    const { db } = await connectDB();
    const data = req.body;

    if (!data.title || !data.category || !data.price || !data.image) {
      return res.status(400).json({ error: "Title, category, price, and image are required." });
    }

    const result = await db.collection("products").insertOne({
      ...data,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({
      message: "Product created successfully.",
      id: result.insertedId,
    });
  } catch (error) {
    console.error("Create product error:", error);
    return res.status(500).json({ error: "Failed to create product." });
  }
});

// PUT /api/products/:id
app.put("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const body = req.body;
    const { db } = await connectDB();
    const queryId = getQueryId(id);

    let result = await db.collection("products").updateOne({ _id: queryId }, { $set: body });

    if (result.matchedCount === 0 && typeof queryId !== "string") {
      result = await db.collection("products").updateOne({ _id: id }, { $set: body });
    }

    if (result.matchedCount === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    return res.json({ message: "Product updated successfully" });
  } catch (error) {
    console.error("Update product error:", error);
    return res.status(500).json({ error: "Failed to update product" });
  }
});

// DELETE /api/products/:id
app.delete("/api/products/:id", async (req, res) => {
  try {
    const { id } = req.params;
    const { db } = await connectDB();
    const queryId = getQueryId(id);

    let result = await db.collection("products").deleteOne({ _id: queryId });

    if (result.deletedCount === 0 && typeof queryId !== "string") {
      result = await db.collection("products").deleteOne({ _id: id });
    }

    if (result.deletedCount === 0) {
      return res.status(404).json({ error: "Product not found" });
    }

    return res.json({ message: "Product deleted successfully" });
  } catch (error) {
    console.error("Delete product error:", error);
    return res.status(500).json({ error: "Failed to delete product" });
  }
});

// POST /api/contact
app.post("/api/contact", async (req, res) => {
  try {
    const { name, email, subject, message } = req.body;
    if (!name || !email || !message) {
      return res.status(400).json({ error: "Name, email, and message are required" });
    }

    const { db } = await connectDB();
    await db.collection("contacts").insertOne({
      name,
      email,
      subject: subject || "",
      message,
      createdAt: new Date().toISOString(),
    });

    return res.status(201).json({ success: true, message: "Message sent successfully" });
  } catch (err) {
    console.error("Contact error:", err);
    return res.status(500).json({ error: "Failed to send message" });
  }
});

// Start Express server locally if executed directly
if (process.env.NODE_ENV !== "production" && !process.env.VERCEL) {
  app.listen(PORT, () => {
    console.log(`🚀 Server running on http://localhost:${PORT}`);
  });
}

module.exports = app;
