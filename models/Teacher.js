const mongoose = require("mongoose");

const teacherSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  subject: { type: String, required: true, trim: true },
  department: { type: String, required: true, trim: true },
});

module.exports = mongoose.model("Teacher", teacherSchema);
