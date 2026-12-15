const express = require("express");
const studentController = require("../controllers/studentController");

const router = express.Router();

// Mounted by the server at /api/students.
// CREATE - POST /api/students
router.post("/", studentController.createStudent);

// READ (all rows) - GET /api/students
router.get("/", studentController.getStudents);

router.param("id", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid student ID." });
  }
  next();
});

// READ (specific row) - GET /api/students/:id
router.get("/:id", studentController.getStudent);

// UPDATE - PUT /api/students/:id
router.put("/:id", studentController.updateStudent);

// DELETE - DELETE /api/students/:id
router.delete("/:id", studentController.deleteStudent);

module.exports = router;
