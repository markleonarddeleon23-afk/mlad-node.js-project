require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const crypto = require("crypto");
const studentRoute = require("./routes/studentRoute");
const teacherRoute = require("./routes/teacherRoute");

const app = express();

// Middleware
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "student-ui")));

const cookieName = "student_session";
const sessionSecret = process.env.SESSION_SECRET || "";

app.post("/api/auth/login", (req, res) => {
  const { username, password } = req.body || {};
  if (!process.env.ADMIN_USERNAME || !process.env.ADMIN_PASSWORD || !sessionSecret) {
    return res.status(503).json({ message: "Login is not configured. Set ADMIN_USERNAME, ADMIN_PASSWORD, and SESSION_SECRET." });
  }
  if (!safeEqual(username, process.env.ADMIN_USERNAME) || !safeEqual(password, process.env.ADMIN_PASSWORD)) {
    return res.status(401).json({ message: "Incorrect username or password." });
  }
  const payload = Buffer.from(JSON.stringify({ exp: Date.now() + 8 * 60 * 60 * 1000 })).toString("base64url");
  const signature = crypto.createHmac("sha256", sessionSecret).update(payload).digest("base64url");
  res.cookie(cookieName, `${payload}.${signature}`, sessionCookieOptions());
  return res.json({ username: process.env.ADMIN_USERNAME });
});

app.get("/api/auth/session", (req, res) => {
  const session = readSession(req);
  if (!session) return res.status(401).json({ message: "Please log in." });
  return res.json({ username: process.env.ADMIN_USERNAME });
});

app.post("/api/auth/logout", (req, res) => {
  res.clearCookie(cookieName, { ...sessionCookieOptions(), maxAge: undefined });
  return res.status(204).end();
});

app.use("/api/students", (req, res, next) => {
  if (!readSession(req)) return res.status(401).json({ message: "Please log in to manage students." });
  next();
}, studentRoute);

app.use("/api/teachers", (req, res, next) => {
  if (!readSession(req)) return res.status(401).json({ message: "Please log in to manage teachers." });
  next();
}, teacherRoute);

function safeEqual(value, expected) {
  if (typeof value !== "string" || typeof expected !== "string") return false;
  const actualHash = crypto.createHash("sha256").update(value).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(actualHash, expectedHash);
}

function sessionCookieOptions() {
  return { httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 8 * 60 * 60 * 1000 };
}

function readSession(req) {
  if (!sessionSecret) return null;
  const cookies = Object.fromEntries((req.headers.cookie || "").split(";").map((part) => {
    const index = part.indexOf("=");
    return index < 0 ? ["", ""] : [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
  }));
  const token = cookies[cookieName];
  if (!token) return null;
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) return null;
  const expected = crypto.createHmac("sha256", sessionSecret).update(payload).digest();
  let supplied;
  try { supplied = Buffer.from(signature, "base64url"); } catch { return null; }
  if (supplied.length !== expected.length || !crypto.timingSafeEqual(supplied, expected)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return Number.isFinite(data.exp) && data.exp > Date.now() ? data : null;
  } catch { return null; }
}

// Default route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "student-ui", "index.html"));
});

app.get("/health", (_req, res) => {
  return res.status(200).json({ status: "ok" });
});

// Return JSON errors so the student UI can display them.
app.use((error, req, res, next) => {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON data." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body must be 64 KB or smaller." });
  }
  console.error(`Unable to process request: ${error.message}`);
  return res.status(500).json({ message: "Unable to process request." });
});

async function connectToDatabase() {
  const mongoUri = process.env.MONGODB_URI;
  if (!mongoUri) {
    throw new Error("MONGODB_URI is not set. Add your MongoDB Atlas connection string to .env.");
  }

  await mongoose.connect(mongoUri, { serverSelectionTimeoutMS: 10000 });
  console.log(`Connected to MongoDB database "${mongoose.connection.name}"`);
}

async function startServer() {
  await connectToDatabase();
  const port = Number(process.env.PORT) || 3000;
  return new Promise((resolve, reject) => {
    const server = app.listen(port, () => {
      console.log(`Server running on http://localhost:${port}`);
      resolve(server);
    });
    server.once("error", reject);
  });
}

if (require.main === module) {
  startServer().catch(async (error) => {
    console.error(`Unable to start Student API: ${error.message}`);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
}

module.exports = { app, connectToDatabase, startServer };
