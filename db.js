const { MongoClient } = require("mongodb");
require("dotenv").config();

const uri = process.env.MONGODB_URI;
const dbName = process.env.DATABASE_NAME || "nextmart";

let cachedClient = null;

async function connectDB() {
  if (cachedClient) {
    return { client: cachedClient, db: cachedClient.db(dbName) };
  }

  const client = new MongoClient(uri);
  await client.connect();
  cachedClient = client;
  console.log("✅ Connected to MongoDB Atlas");
  return { client: cachedClient, db: cachedClient.db(dbName) };
}

module.exports = { connectDB };
