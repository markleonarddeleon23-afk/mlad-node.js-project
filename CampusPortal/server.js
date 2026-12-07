const express = require('express');
const path = require('path');
const { randomUUID } = require('crypto');
const { allowRole } = require('./middleware/roleMiddleware');
const maintenanceMiddleware = require('./middleware/maintenanceMiddleware');

const app = express();
const validRoles = ['admin', 'student', 'teacher', 'staff'];
const sessions = new Map();
app.disable('x-powered-by');
app.use(express.urlencoded({ extended: false }));
app.use(maintenanceMiddleware);

// Visit /admin, /student, /teacher, or /staff to select a role in this browser.
// No user is selected until a role URI is visited.
app.use((req, _res, next) => {
  const sessionCookie = (req.headers.cookie || '').split(';')
    .map((cookie) => cookie.trim())
    .find((cookie) => cookie.startsWith('portalSession='));
  req.sessionId = sessionCookie?.slice('portalSession='.length);
  req.user = sessions.get(req.sessionId) || null;
  next();
});

for (const role of validRoles) {
  app.get(`/${role}`, (req, res) => {
    res.set('Cache-Control', 'no-store');
    if (req.user && req.user.role !== role) {
      return res.status(403).send(
        `<h1>Access Denied</h1><p>The ${req.user.role} role cannot access ${role} pages.</p>`
      );
    }
    if (!req.user) {
      const sessionId = randomUUID();
      sessions.set(sessionId, { role });
      // No maxAge or expires: this cookie lasts only for the browser session.
      res.cookie('portalSession', sessionId, { httpOnly: true, sameSite: 'lax', path: '/' });
    }
    res.sendFile(path.join(__dirname, 'public', role, 'dashboard.html'));
  });
}

app.get('/logout', (req, res) => {
  sessions.delete(req.sessionId);
  res.set('Cache-Control', 'no-store');
  res.clearCookie('portalSession', { httpOnly: true, sameSite: 'lax', path: '/' });
  res.send('<h1>Session ended</h1><p><a href="/">Return to Campus Portal</a></p>');
});

app.get('/', (_req, res) => {
  res.set('Cache-Control', 'no-store');

  res.send(`<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Campus Portal</title>
  <style>
    * { box-sizing: border-box; }
    body { margin: 0; padding: 56px 24px; background: #f5f7fa; color: #202b3c; font-family: Arial, Helvetica, sans-serif; line-height: 1.6; }
    main { max-width: 900px; margin: 0 auto; }
    header { margin-bottom: 32px; }
    h1 { margin: 0 0 8px; font-size: 2.25rem; }
    header p { margin: 0; color: #526174; }
    .portals { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 20px; }
    article { padding: 28px; border: 1px solid #dce2ea; border-radius: 8px; background: white; }
    h2 { margin: 0 0 8px; font-size: 1.25rem; }
    article p { margin: 0 0 20px; color: #526174; }
    a { color: #174ea6; text-decoration: underline; text-underline-offset: 3px; }
    a:hover { color: #103575; }
    a:focus-visible { outline: 3px solid #174ea6; outline-offset: 5px; }
    .note { margin-top: 24px; color: #526174; font-size: 0.9rem; }
    @media (max-width: 600px) {
      body { padding: 32px 16px; }
      .portals { grid-template-columns: 1fr; }
      article { padding: 24px; }
    }
  </style>
</head>
<body>
  <main>
    <header>
      <h1>Campus Portal</h1>
      <p>Welcome! Choose your portal to continue.</p>
    </header>
    <section class="portals" aria-label="Available portals">
      <article>
        <h2>Administrator</h2>
        <p>Manage portal users and system settings.</p>
        <a href="/admin">Open Admin Portal</a>
      </article>
      <article>
        <h2>Student</h2>
        <p>View your grades and enrollment information.</p>
        <a href="/student">Open Student Portal</a>
      </article>
      <article>
        <h2>Teacher</h2>
        <p>View your classes and manage student grades.</p>
        <a href="/teacher">Open Teacher Portal</a>
      </article>
      <article>
        <h2>Non-Teaching Staff</h2>
        <p>Access campus records and staff services.</p>
        <a href="/staff">Open Staff Portal</a>
      </article>
    </section>
    <p class="note">Once you select a portal, access is limited to that role for this browser session.</p>
  </main>
</body>
</html>`);
});

app.get('/health', (_req, res) => {
  res.json({ status: 'ok', maintenance: false });
});

app.use('/admin', allowRole('admin'), require('./routes/adminRoutes'));
app.use('/student', allowRole('student'), require('./routes/studentRoutes'));
app.use('/teacher', allowRole('teacher'), require('./routes/teacherRoutes'));
app.use('/staff', allowRole('staff'), require('./routes/staffRoutes'));

app.use((_req, res) => {
  res.status(404).send('<h1>404 Not Found</h1><p>The requested page does not exist.</p>');
});

const port = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(port, () => {
    console.log(`Campus Portal running at http://localhost:${port}`);
  });
}

module.exports = app;
