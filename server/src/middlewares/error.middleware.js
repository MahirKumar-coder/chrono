const errorMiddleware = (err, req, res, next) => {
  if (res.headersSent) {
    return next(err);
  }

  let status = Number.isInteger(err.status) ? err.status : err.statusCode;
  if (!Number.isInteger(status) || status < 400 || status > 599) {
    status = 500;
  }

  if (
    err.name === 'ValidationError' ||
    err.name === 'CastError' ||
    err.type === 'entity.parse.failed'
  ) {
    status = 400;
  } else if (err.code === 11000) {
    status = 409;
  } else if (err.type === 'entity.too.large') {
    status = 413;
  }

  if (status >= 500) {
    console.error('Request failed:', err);
  }

  const message =
    status >= 500 ? 'An unexpected server error occurred.' : err.message;
  return res.status(status).json({ error: message || 'Request failed.' });
};

module.exports = errorMiddleware;
