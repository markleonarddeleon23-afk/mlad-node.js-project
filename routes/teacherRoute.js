const express = require("express");
const teacherController = require("../controllers/teacherController");

const router = express.Router();

// Mounted by the server at /api/teachers.
// READ (all rows) - GET /api/teachers
router.get("/", teacherController.getTeachers);

router.param("id", (req, res, next, id) => {
  if (!/^[a-f\d]{24}$/i.test(id)) {
    return res.status(400).json({ message: "Invalid teacher ID." });
  }
  next();
});

// READ (specific row) - GET /api/teachers/:id
router.get("/:id", teacherController.getTeacher);

// CREATE - POST /api/teachers
router.post("/", teacherController.createTeacher);

// UPDATE - PUT /api/teachers/:id
router.put("/:id", teacherController.updateTeacher);

// DELETE - DELETE /api/teachers/:id
router.delete("/:id", teacherController.deleteTeacher);

module.exports = router;
