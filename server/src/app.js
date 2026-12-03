const express = require('express');
const cors = require('cors');
const cookieParser = require('cookie-parser');

const app = express();

app.set('trust proxy', 1);

const allowedOrigins = (process.env.CLIENT_URL || 'http://localhost:5173')
  .split(',')
  .map((origin) => origin.trim().replace(/\/$/, '')); // Strip trailing slashes
const safeMethods = new Set(['GET', 'HEAD', 'OPTIONS']);

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin || allowedOrigins.includes(origin)) {
        return callback(null, true);
      }
      const error = new Error('Origin is not allowed.');
      error.status = 403;
      return callback(error);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'PUT', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
  })
);

app.use(express.json({ limit: '20kb' }));
app.use(cookieParser());

app.use('/api', (req, res, next) => {
  const origin = req.get('origin');
  if (
    !safeMethods.has(req.method) &&
    origin &&
    !allowedOrigins.includes(origin.replace(/\/$/, ''))
  ) {
    return res.status(403).json({ error: 'Origin is not allowed.' });
  }
  return next();
});

app.get('/api/health', (req, res) => {
  res.status(200).json({ status: 'ok' });
});

app.use('/api/auth', require('./routes/auth.routes'));
app.use('/api/tasks', require('./routes/task.routes'));
app.use('/api/summary', require('./routes/summary.routes'));
app.use('/api/timers', require('./routes/timelog.routes'));

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API route not found.' });
});

app.use(require('./middlewares/error.middleware'));

module.exports = app;