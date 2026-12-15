const path = require("path");
const Student = require("../models/Student");

exports.createStudent = async (req, res) => {
  try {
    const message = validateStudentBody(req.body);
    if (message) return res.status(400).json({ message });
    const { name, course, email, yearLevel } = req.body;
    return res.status(201).json(await Student.create({ name, course, email, yearLevel }));
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.getStudents = async (req, res) => {
  res.vary("Accept");
  if (req.accepts(["json", "html"]) === "html") {
    return res.sendFile(path.join(__dirname, "..", "student-ui", "index.html"));
  }
  try { return res.json(await Student.find().sort({ _id: -1 })); }
  catch (error) { return sendDatabaseError(res, error); }
};

exports.getStudent = async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);
    if (!student) return res.status(404).json({ message: "Student not found." });
    return res.json(student);
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.updateStudent = async (req, res) => {
  const message = validateStudentBody(req.body);
  if (message) return res.status(400).json({ message });
  try {
    const { name, course, email, yearLevel } = req.body;
    const student = await Student.findByIdAndUpdate(req.params.id, { name, course, email, yearLevel }, { returnDocument: "after", runValidators: true });
    if (!student) return res.status(404).json({ message: "Student not found." });
    return res.json(student);
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.deleteStudent = async (req, res) => {
  try {
    const student = await Student.findByIdAndDelete(req.params.id);
    if (!student) return res.status(404).json({ message: "Student not found." });
    return res.status(204).end();
  } catch (error) { return sendDatabaseError(res, error); }
};

function validateStudentBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Send a student object in the request body.";
  const missing = ["name", "course", "email"].filter((key) => typeof body[key] !== "string" || !body[key].trim());
  if (missing.length) return `These fields must contain text: ${missing.join(", ")}.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) return "A valid email address is required.";
  if (!Number.isInteger(body.yearLevel) || body.yearLevel < 1) return "Year level must be a positive whole number.";
  return null;
}

function sendDatabaseError(res, error) {
  if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
  if (error.code === 11000) return res.status(409).json({ message: "A student with these details already exists." });
  console.error(`Student database request failed: ${error.message}`);
  return res.status(503).json({ message: "Unable to complete student request. Check MongoDB and try again." });
}
