const { randomUUID } = require("crypto");

function notFound(req, _res, next) {
  const error = new Error("Route not found");
  error.status = 404;
  next(error);
}

function errorHandler(error, _req, res, _next) {
  const requestId = randomUUID();
  const status = error.status
    || (error.code === 11000 ? 409 : error.name === "ValidationError" || error.name === "CastError" ? 400 : 500);
  if (status >= 500) console.error({ requestId, error });
  res.status(status).json({
    error: {
      code: typeof error.code === "string" ? error.code : status === 500 ? "INTERNAL_ERROR" : "REQUEST_ERROR",
      message: status === 500
        ? "An unexpected error occurred"
        : error.name === "ValidationError" || error.name === "CastError"
          ? "Request data is invalid"
          : status === 409 && error.code === 11000
            ? "A record with these details already exists"
            : error.message,
      ...(error.details ? { details: error.details } : {}),
      requestId,
    },
  });
}

module.exports = { notFound, errorHandler };
