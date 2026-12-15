function errorHandler(error, req, res, next) {
  if (res.headersSent) return next(error);
  if (error.type === "entity.parse.failed") {
    return res.status(400).json({ message: "Invalid JSON data." });
  }
  if (error.type === "entity.too.large") {
    return res.status(413).json({ message: "Request body must be 64 KB or smaller." });
  }
  console.error(`Unable to process request: ${error.message}`);
  return res.status(500).json({ message: "Unable to process request." });
}

module.exports = errorHandler;
