const path = require('path');

const maintenanceMode = false;

function maintenanceMiddleware(req, res, next) {
  if (maintenanceMode) {
    res.set('Cache-Control', 'no-store');
    return res.status(503).sendFile(path.join(__dirname, '..', 'public', 'maintenance.html'));
  }
  next();
}

module.exports = maintenanceMiddleware;
