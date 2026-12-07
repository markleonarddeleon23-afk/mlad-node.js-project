const express = require('express');
const path = require('path');

const router = express.Router();
const pages = path.join(__dirname, '..', 'public', 'staff');

router.get(['/dashboard', '/dashboard.html'], (_req, res) => res.sendFile(path.join(pages, 'dashboard.html')));
router.get(['/records', '/records.html'], (_req, res) => res.sendFile(path.join(pages, 'records.html')));
router.get(['/services', '/services.html'], (_req, res) => res.sendFile(path.join(pages, 'services.html')));

module.exports = router;
