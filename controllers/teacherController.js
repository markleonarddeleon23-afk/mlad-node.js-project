const Teacher = require("../models/Teacher");

exports.createTeacher = async (req, res) => {
  const message = validateTeacherBody(req.body);
  if (message) return res.status(400).json({ message });
  try {
    const { name, email, subject, department } = req.body;
    return res.status(201).json(await Teacher.create({ name, email, subject, department }));
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.getTeachers = async (_req, res) => {
  try { return res.json(await Teacher.find().sort({ _id: -1 })); }
  catch (error) { return sendDatabaseError(res, error); }
};

exports.getTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findById(req.params.id);
    if (!teacher) return res.status(404).json({ message: "Teacher not found." });
    return res.json(teacher);
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.updateTeacher = async (req, res) => {
  const message = validateTeacherBody(req.body);
  if (message) return res.status(400).json({ message });
  try {
    const { name, email, subject, department } = req.body;
    const teacher = await Teacher.findByIdAndUpdate(req.params.id, { name, email, subject, department }, { returnDocument: "after", runValidators: true });
    if (!teacher) return res.status(404).json({ message: "Teacher not found." });
    return res.json(teacher);
  } catch (error) { return sendDatabaseError(res, error); }
};

exports.deleteTeacher = async (req, res) => {
  try {
    const teacher = await Teacher.findByIdAndDelete(req.params.id);
    if (!teacher) return res.status(404).json({ message: "Teacher not found." });
    return res.status(204).end();
  } catch (error) { return sendDatabaseError(res, error); }
};

function validateTeacherBody(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) return "Send a teacher object in the request body.";
  const missing = ["name", "email", "subject", "department"].filter((key) => typeof body[key] !== "string" || !body[key].trim());
  if (missing.length) return `These fields must contain text: ${missing.join(", ")}.`;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.email.trim())) return "A valid email address is required.";
  return null;
}

function sendDatabaseError(res, error) {
  if (error.name === "ValidationError") return res.status(400).json({ message: error.message });
  console.error(`Teacher database request failed: ${error.message}`);
  return res.status(503).json({ message: "Unable to complete teacher request. Check MongoDB and try again." });
}
