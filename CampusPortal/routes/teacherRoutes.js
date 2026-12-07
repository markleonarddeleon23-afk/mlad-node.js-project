const express = require('express');
const path = require('path');

const router = express.Router();
const pages = path.join(__dirname, '..', 'public', 'teacher');

router.get(['/dashboard', '/dashboard.html'], (_req, res) => res.sendFile(path.join(pages, 'dashboard.html')));
router.get(['/classes', '/classes.html'], (_req, res) => res.sendFile(path.join(pages, 'classes.html')));
router.get(['/grades', '/grades.html'], (_req, res) => res.sendFile(path.join(pages, 'grades.html')));

module.exports = router;
