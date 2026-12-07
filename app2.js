require("dotenv").config();

const express = require("express");
const mongoose = require("mongoose");
const path = require("path");
const studentRoute = require("./routes/studentRoute");

const app = express();

// Middleware
app.disable("x-powered-by");
app.use(express.json({ limit: "64kb" }));
app.use(express.static(path.join(__dirname, "student-ui")));

app.use("/api/students", studentRoute);

// Default route
app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "student-ui", "index.html"));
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
  await mongoose.connect(
    process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/StudentDB",
    { serverSelectionTimeoutMS: 5000 },
  );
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
