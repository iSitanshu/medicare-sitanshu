require('dotenv').config();
const express = require('express');
const cors = require('cors');
const { Pool } = require('pg');
const { createWorkspaceRouter } = require('./routes/workspace');
const { WorkspaceStore } = require('./services/workspace-store');
const { createAuthRouter } = require('./routes/auth');
const { requireAuth } = require('./middleware/auth');

const app = express();
const port = Number(process.env.PORT || 4000);
const connectionString = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL;
const pool = connectionString ? new Pool({
  connectionString,
  ssl: process.env.DATABASE_SSL === 'true' ? { rejectUnauthorized: false } : undefined,
}) : null;
const store = new WorkspaceStore(pool);
const jwtSecret = process.env.JWT_SECRET || 'careloop-development-secret-change-before-deploy';
if (process.env.NODE_ENV === 'production' && (!process.env.JWT_SECRET || jwtSecret.length < 32 || jwtSecret.startsWith('replace-with-'))) {
  throw new Error('Set JWT_SECRET to a random value of at least 32 characters in production');
}

app.disable('x-powered-by');
app.use(express.json({ limit: '1mb' }));
const normalizeOrigin = origin => origin.trim().replace(/\/+$/, '');
const allowedOrigins = new Set([
  'https://medicare-sitanshu-n7j2jg81u-sitanshus-projects-97fd1453.vercel.app',
  'http://localhost:5173',
  'http://localhost:3000',
  ...(process.env.FRONTEND_ORIGIN || '').split(','),
  ...(process.env.CORS_ORIGINS || '').split(','),
].map(normalizeOrigin).filter(Boolean));
const corsOptions = {
  origin(origin, callback) {
    if (!origin || allowedOrigins.has(normalizeOrigin(origin))) return callback(null, true);
    return callback(new Error(`Not allowed by CORS: ${origin}`));
  },
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization'],
  credentials: true,
  maxAge: 86400,
};
// The global middleware also handles OPTIONS preflight with the same origin policy.
app.use(cors(corsOptions));
app.get('/api/health', async (_req, res) => {
  try { res.json({ status: 'ok', storage: await store.health() }); }
  catch { res.status(503).json({ status: 'unavailable' }); }
});
app.use('/api/auth', createAuthRouter(store, jwtSecret));
app.use('/api', requireAuth(jwtSecret, store), createWorkspaceRouter(store, jwtSecret));
app.use((error, _req, res, _next) => {
  console.error(error);
  res.status(500).json({ error: 'Internal server error' });
});

store.initialize().then(() => {
  app.listen(port, () => console.log(`CareLoop API listening on :${port} (${pool ? 'postgres' : 'memory'} storage)`));
}).catch(error => {
  console.error('Could not initialize database:', error);
  process.exit(1);
});

async function shutdown() {
  if (pool) await pool.end();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
