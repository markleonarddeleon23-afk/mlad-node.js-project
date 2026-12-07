const mongoose = require("mongoose");

// Student model
const studentSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  course: { type: String, required: true, trim: true },
  email: {
    type: String,
    required: true,
    trim: true,
    lowercase: true,
    match: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  },
  yearLevel: {
    type: Number,
    required: true,
    min: 1,
    validate: Number.isInteger,
  },
});

module.exports = mongoose.model("Student", studentSchema);

