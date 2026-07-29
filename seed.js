const { MongoClient } = require("mongodb");
const bcrypt = require("bcrypt");
require("dotenv").config();

const MONGODB_URI = process.env.MONGODB_URI;
const DB_NAME = process.env.DATABASE_NAME || "nextmart";

const products = [
  {
    title: "Premium Wireless Headphones",
    shortDescription: "Studio-quality sound with active noise cancellation.",
    description:
      "Experience music like never before with our Premium Wireless Headphones. Featuring 40mm dynamic drivers, active noise cancellation, and 30-hour battery life, these headphones deliver exceptional audio quality.",
    fullDescription:
      "Engineered for the ultimate listening experience, these headphones come equipped with Bluetooth 5.3, multipoint connection, and memory foam ear cushions.",
    category: "Electronics",
    price: 149.99,
    rating: 4.8,
    stock: 45,
    featured: true,
    image: "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop",
    images: [
      "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?w=600&h=600&fit=crop",
      "https://images.unsplash.com/photo-1583394838336-acd977736f90?w=600&h=600&fit=crop",
    ],
    tags: ["headphones", "wireless", "audio"],
    brand: "SoundWave",
    discount: 15,
  },
  {
    title: "Smart Watch Series X",
    shortDescription: "Advanced health tracking and smart notifications.",
    description:
      "Stay connected and healthy with our Smart Watch Series X. Monitor heart rate, sleep patterns, and blood oxygen.",
    fullDescription:
      "With GPS tracking, 50+ workout modes, and 7-day battery life, this smartwatch is your perfect companion.",
    category: "Electronics",
    price: 249.99,
    rating: 4.7,
    stock: 30,
    featured: true,
    image: "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=600&fit=crop",
    images: [
      "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&h=600&fit=crop",
    ],
    tags: ["smartwatch", "fitness", "health"],
    brand: "TechFit",
    discount: 10,
  },
  {
    title: "4K Ultra HD Camera",
    shortDescription: "Capture life in stunning 4K resolution.",
    description: "A professional-grade camera that fits in your pocket. Shoots 4K video at 60fps.",
    fullDescription:
      "Features optical image stabilization, a 3-axis gimbal for smooth video, and advanced autofocus.",
    category: "Electronics",
    price: 399.99,
    rating: 4.6,
    stock: 18,
    featured: false,
    image: "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&h=600&fit=crop",
    images: [
      "https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=600&h=600&fit=crop",
    ],
    tags: ["camera", "4k", "photography"],
    brand: "PixelPro",
    discount: 0,
  },
  {
    title: "Designer Leather Jacket",
    shortDescription: "Premium full-grain leather for a bold look.",
    description:
      "Crafted from 100% genuine full-grain leather, this jacket ages beautifully and gets better with wear.",
    fullDescription: "Features YKK zippers, two front pockets, and adjustable waist belt.",
    category: "Fashion",
    price: 189.99,
    rating: 4.9,
    stock: 22,
    featured: true,
    image: "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&h=600&fit=crop",
    images: [
      "https://images.unsplash.com/photo-1551028719-00167b16eac5?w=600&h=600&fit=crop",
    ],
    tags: ["jacket", "leather", "fashion"],
    brand: "StyleEdge",
    discount: 20,
  },
  {
    title: "Minimalist Running Shoes",
    shortDescription: "Lightweight performance for every run.",
    description: "Engineered for speed and comfort, these running shoes feature a knit upper.",
    fullDescription: "Breathable mesh upper keeps your feet cool during intense workouts.",
    category: "Sports",
    price: 119.99,
    rating: 4.5,
    stock: 60,
    featured: true,
    image: "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop",
    images: [
      "https://images.unsplash.com/photo-1542291026-7eec264c27ff?w=600&h=600&fit=crop",
    ],
    tags: ["shoes", "running", "sports"],
    brand: "RunFast",
    discount: 5,
  },
];

const users = [
  {
    name: "Demo User",
    email: "demo@nextmart.com",
    password: "Demo1234!",
    role: "user",
  },
  {
    name: "Admin User",
    email: "admin@nextmart.com",
    password: "Admin1234!",
    role: "admin",
  },
];

async function seed() {
  const client = new MongoClient(MONGODB_URI);
  try {
    await client.connect();
    console.log("✅ Connected to MongoDB");
    const db = client.db(DB_NAME);

    const productsCollection = db.collection("products");
    const existingProducts = await productsCollection.countDocuments();

    if (existingProducts === 0) {
      const productsToInsert = products.map((p) => ({
        ...p,
        createdAt: new Date().toISOString(),
      }));
      await productsCollection.insertMany(productsToInsert);
      console.log(`✅ Inserted ${products.length} products`);
    } else {
      console.log(`⚠️ Products collection already has ${existingProducts} documents. Skipping.`);
    }

    const usersCollection = db.collection("users");
    for (const user of users) {
      const hashedPassword = await bcrypt.hash(user.password, 10);
      const existing = await usersCollection.findOne({ email: user.email });
      if (!existing) {
        await usersCollection.insertOne({
          name: user.name,
          email: user.email,
          password: hashedPassword,
          role: user.role,
          createdAt: new Date().toISOString(),
        });
        console.log(`✅ Created user: ${user.email}`);
      } else {
        await usersCollection.updateOne(
          { email: user.email },
          { $set: { password: hashedPassword, role: user.role, name: user.name } }
        );
        console.log(`✅ Updated user credentials: ${user.email}`);
      }
    }

    console.log("\n🎉 Backend seeding complete!");
  } catch (err) {
    console.error("❌ Seeding failed:", err);
  } finally {
    await client.close();
  }
}

seed();
