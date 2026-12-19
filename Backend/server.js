const express = require('express');
const dotenv = require('dotenv');
const cors = require('cors');
const cookieParser = require('cookie-parser');
const { connectDB } = require('./database/db');
const { seedRootSuperAdmin } = require('./database/seed');
const adminRoutes = require('./routes/admin');
const contentRoutes = require('./routes/content');
const userRoutes = require('./routes/user');
const superAdminRoutes = require('./routes/superAdmin');
const authGoogleRoutes = require('./routes/authGoogle');
const notificationRoutes = require('./routes/notifications');
const errorMiddleware = require('./Middlewares/error');
const { startCleanupJob } = require('./jobs/cleanupTemp');

dotenv.config();
const app = express();
app.set('trust proxy', 1);

const allowedOrigins = [
  process.env.CLIENT_URL,
  'http://localhost:5173',
  'http://127.0.0.1:5173',
]
  .filter(Boolean)
  .map((url) => url.replace(/\/+$/, ''));

app.use(
  cors({
    origin: (origin, callback) => {
      if (!origin) return callback(null, true);

      const normalized = origin.replace(/\/+$/, '');
      const isLocal =
        normalized.startsWith('http://localhost:') ||
        normalized.startsWith('http://127.0.0.1:') ||
        normalized.startsWith('https://localhost:') ||
        normalized.startsWith('https://127.0.0.1:');

      if (allowedOrigins.includes(normalized) || isLocal) {
        return callback(null, true);
      }
      return callback(new Error('Not allowed by CORS'));
    },
    credentials: true,
  })
);

app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());

// Health check sits before the DB init middleware so uptime checks stay fast.
app.get('/api/health', (req, res) => {
  res.json({ ok: true, status: 'up' });
});

let initPromise = null;
app.use(async (req, res, next) => {
  try {
    await connectDB();
    if (!initPromise) {
      initPromise = seedRootSuperAdmin();
    }
    await initPromise;
    next();
  } catch (err) {
    next(err);
  }
});

app.use('/api/v1/admin', adminRoutes);
app.use('/api/v1/admin', contentRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/superadmin', superAdminRoutes);
app.use('/api/v1/auth/google', authGoogleRoutes);
app.use('/api/v1/notifications', notificationRoutes);

app.use(errorMiddleware);

const isServerless = Boolean(process.env.VERCEL);
const port = process.env.PORT || 3000;

if (!isServerless && process.env.NODE_ENV !== 'production') {
  connectDB()
    .then(async () => {
      initPromise = seedRootSuperAdmin();
      await initPromise;
      startCleanupJob();
      app.listen(port, () => {
        console.log(`Server is running on port ${port}`);
      });
    })
    .catch((err) => {
      console.error('Failed to start server:', err);
      process.exit(1);
    });
}

module.exports = app;
