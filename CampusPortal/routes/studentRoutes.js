const express = require('express');
const path = require('path');

const router = express.Router();
const pages = path.join(__dirname, '..', 'public', 'student');

router.get(['/dashboard', '/dashboard.html'], (_req, res) => res.sendFile(path.join(pages, 'dashboard.html')));
router.get(['/grades', '/grades.html'], (_req, res) => res.sendFile(path.join(pages, 'grades.html')));
router.get(['/enrollment', '/enrollment.html'], (_req, res) => res.sendFile(path.join(pages, 'enrollment.html')));

module.exports = router;
