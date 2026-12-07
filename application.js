const express = require("express");
const app = express();

app.use(express.json());

let students = [
  { id: 1, name: "Juan", course: "BSIT" },
  { id: 2, name: "Maria", course: "BSIT" },
];

let nextId = 3;

// READ: Retrieve all students
app.get("/api/students", (req, res) => {
  res.status(200).json(students);
});

// READ: Retrieve one student
app.get("/api/students/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid student ID",
    });
  }

  const student = students.find((s) => s.id === id);
  if (!student) {
    return res.status(404).json({ message: "Student not found" });
  }
  res.status(200).json(student);
});

// CREATE: Add a student
app.post("/api/students", (req, res) => {
  const { name, course } = req.body || {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof course !== "string" ||
    !course.trim()
  ) {
    return res.status(400).json({
      message: "Name and course are required",
    });
  }

  const newStudent = {
    id: nextId++,
    name: name.trim(),
    course: course.trim(),
  };

  students.push(newStudent);

  res.status(201).json({
    message: "Student created successfully",
    student: newStudent,
  });
});

// UPDATE: Replace a student's data
app.put("/api/students/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid student ID",
    });
  }

  const { name, course } = req.body || {};

  if (
    typeof name !== "string" ||
    !name.trim() ||
    typeof course !== "string" ||
    !course.trim()
  ) {
    return res.status(400).json({
      message: "Name and course are required",
    });
  }

  const index = students.findIndex((s) => s.id === id);

  if (index === -1) {
    return res.status(404).json({ message: "Student not found" });
  }

  students[index] = {
    id,
    name: name.trim(),
    course: course.trim(),
  };

  res.status(200).json({
    message: "Student updated successfully",
    student: students[index],
  });
});

// DELETE: Remove a student
app.delete("/api/students/:id", (req, res) => {
  const id = Number(req.params.id);

  if (!Number.isInteger(id) || id <= 0) {
    return res.status(400).json({
      message: "Invalid student ID",
    });
  }

  const index = students.findIndex((s) => s.id === id);

  if (index === -1) {
    return res.status(404).json({ message: "Student not found" });
  }

  students.splice(index, 1);

  res.status(204).end();
});

app.get("/home", (req, res) => {
  res.send("Welcome to my page.");
});

// Handle requests to unknown endpoints
app.use((req, res) => {
  res.status(404).json({ message: "Endpoint not found" });
});

app.listen(3000, () => {
  console.log("Server is running on http://localhost:3000");
});
