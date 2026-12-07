const express = require('express');
const path = require('path');

const router = express.Router();
const pages = path.join(__dirname, '..', 'public', 'admin');

router.get(['/dashboard', '/dashboard.html'], (_req, res) => res.sendFile(path.join(pages, 'dashboard.html')));
router.get(['/users', '/users.html'], (_req, res) => res.sendFile(path.join(pages, 'users.html')));
router.get(['/settings', '/settings.html'], (_req, res) => res.sendFile(path.join(pages, 'settings.html')));

module.exports = router;
