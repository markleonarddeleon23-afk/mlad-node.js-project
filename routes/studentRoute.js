const express = require("express");
const path = require("path");
const Student = require("../models/Student");

const router = express.Router();

// Mounted by the server at /api/students.
// CREATE - POST /api/students
router.post("/", async (req, res) => {
  try {
    const validationError = validateStudentBody(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }
    const { name, course, email, yearLevel } = req.body;
    const student = await Student.create({ name, course, email, yearLevel });
    return res.status(201).json(student);
  } catch (error) {
    return sendDatabaseError(res, error);
  }
});

// READ (all rows) - GET /api/students
router.get("/", async (req, res) => {
  // Browser navigation shows the table; API clients still receive JSON.
  res.vary("Accept");
  if (req.accepts(["json", "html"]) === "html") {
    return res.sendFile(path.join(__dirname, "..", "student-ui", "index.html"));
  }
  try {
    res.json(await Student.find().sort({ _id: -1 }));
  } catch (error) {
    return sendDatabaseError(res, error);
  }
});

router.param("id", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid student ID." });
  }
  next();
});

// READ (specific row) - GET /api/students/:id
router.get("/:id", async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student)
      return res.status(404).json({ message: "Student not found." });
    res.json(student);
  } catch (error) {
    return sendDatabaseError(res, error);
  }
});

// UPDATE - PUT /api/students/:id
router.put("/:id", async (req, res) => {
  try {
    const validationError = validateStudentBody(req.body);
    if (validationError) {
      return res.status(400).json({ message: validationError });
    }
    const { name, course, email, yearLevel } = req.body;
    const student = await Student.findByIdAndUpdate(
      req.params.id,
      { name, course, email, yearLevel },
      { returnDocument: "after", runValidators: true },
    );
    if (!student)
      return res.status(404).json({ message: "Student not found." });
    res.json(student);
  } catch (error) {
    return sendDatabaseError(res, error);
  }
});

// DELETE - DELETE /api/students/:id
router.delete("/:id", async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student)
      return res.status(404).json({ message: "Student not found." });
    res.status(204).end();
  } catch (error) {
    return sendDatabaseError(res, error);
  }
});

function validateStudentBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return "Send a student object in the request body.";
  }
  const missingFields = ["name", "course", "email"].filter(
    (field) => typeof body[field] !== "string" || !body[field].trim(),
  );
  if (missingFields.length) {
    return `These fields must contain text: ${missingFields.join(", ")}.`;
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) {
    return "A valid email address is required.";
  }
  if (!Number.isInteger(body.yearLevel) || body.yearLevel < 1) {
    return "Year level must be a positive whole number.";
  }
  return null;
}

function sendDatabaseError(res, error) {
  if (error.name === "ValidationError") {
    return res.status(400).json({ message: error.message });
  }
  if (error.code === 11000) {
    return res.status(409).json({ message: "A student with these details already exists." });
  }
  console.error(`Student database request failed: ${error.message}`);
  return res.status(503).json({ message: "Unable to complete student request. Check MongoDB and try again." });
}

module.exports = router;
