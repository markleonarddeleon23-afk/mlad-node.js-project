function requireAuth(req, res, next) {
  if (!req.user) return res.status(403).send('<h1>Access Denied</h1>');
  next();
}

function allowRole(role) {
  return (req, res, next) => {
    if (!req.user) return res.status(403).send('<h1>Access Denied</h1>');
    if (req.user.role !== role) {
      return res.status(403).send(
        `<h1>Access Denied</h1><p>The ${req.user.role} role cannot access ${role} pages.</p>`
      );
    }
    next();
  };
}

module.exports = { requireAuth, allowRole };
