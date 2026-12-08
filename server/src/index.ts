// config must load first: it reads .env before any module looks at process.env.
import { CORS_ORIGINS, IS_PROD, PORT, TRUST_PROXY } from './config';
import express from 'express';
import cors from 'cors';
import path from 'path';
import { authRouter } from './routes/auth';
import { agencyRouter, addMember } from './routes/agency';
import { creatorsRouter } from './routes/creators';
import { dealsRouter } from './routes/deals';
import { deliverablesRouter } from './routes/deliverables';
import { calendarRouter } from './routes/calendar';
import { reportsRouter } from './routes/reports';
import { youtubeRouter } from './routes/youtube';
import { requireAuth, requireOwnerOrManager } from './auth';
import { errorHandler, notFound, rateLimit, securityHeaders, setSharedRateLimitCounter } from './security';
import { db } from './db';

// With Postgres, rate limits are counted in the database so all instances share them.
setSharedRateLimitCounter(db.sharedCounter);

const app = express();
app.disable('x-powered-by');
app.set('trust proxy', TRUST_PROXY);

// Behind the host's proxy, send plain-HTTP visitors to HTTPS. The proxy sets
// X-Forwarded-Proto; health checks from inside the host don't, so they pass.
if (IS_PROD) {
  app.use((req, res, next) => {
    if (req.headers['x-forwarded-proto'] === 'http') {
      if (req.method === 'GET' || req.method === 'HEAD') {
        res.redirect(301, `https://${req.headers.host}${req.originalUrl}`);
      } else {
        res.status(403).json({ error: 'Use https://' });
      }
      return;
    }
    next();
  });
}

app.use(securityHeaders);

// The page and API share an address on hosts like Vercel, and browsers send
// Origin on same-origin POSTs, so the request's own host always counts.
const sameHost = (req: express.Request, origin: string) => {
  try {
    return new URL(origin).host === req.headers.host;
  } catch {
    return false;
  }
};

// Only the web app's own origins may call the API from a browser. Requests
// without an Origin header (curl, calendar apps, same-origin) are unaffected.
app.use(
  '/api',
  cors((req, cb) => {
    const origin = req.headers.origin;
    cb(null, {
      origin: !origin || CORS_ORIGINS.includes(origin) || sameHost(req as express.Request, origin),
      methods: ['GET', 'POST', 'PUT', 'DELETE'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    });
  })
);

// Reject cross-origin writes outright rather than relying on the browser to
// hide the response.
app.use('/api', (req, res, next) => {
  const origin = req.headers.origin;
  if (origin && req.method !== 'GET' && req.method !== 'OPTIONS' && !CORS_ORIGINS.includes(origin) && !sameHost(req, origin)) {
    res.status(403).json({ error: 'Origin not allowed' });
    return;
  }
  next();
});

app.use('/api', rateLimit({ windowMs: 60_000, max: 300, message: 'Too many requests. Slow down and try again in a minute.' }));
app.use(express.json({ limit: '100kb', strict: true }));

app.use((req, res, next) => {
  const start = Date.now();
  res.on('finish', () => {
    // req.path has no query string, so feed keys never reach the log.
    if (req.path.startsWith('/api')) console.log(`[API] ${req.method} ${req.path} -> ${res.statusCode} (${Date.now() - start}ms)`);
  });
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// Load the workspace, and pick up changes other server instances saved.
app.use('/api', async (_req, _res, next) => {
  await db.refresh();
  next();
});

app.use('/api/auth', authRouter);
// Older clients invite teammates here; same handler and rules as /api/agency/managers.
app.post('/api/auth/users', requireAuth, requireOwnerOrManager, addMember);
app.use('/api/agency', agencyRouter);
app.use('/api/creators', creatorsRouter);
app.use('/api/deals', dealsRouter);
app.use('/api/deliverables', deliverablesRouter);
app.use('/api/calendar', calendarRouter);
app.use('/api/reports', reportsRouter);
app.use('/api/youtube', youtubeRouter);
app.use('/api', notFound);

// Serve the built frontend.
const DIST_DIR = path.resolve(process.cwd(), 'dist');
app.use(express.static(DIST_DIR, { index: false, dotfiles: 'deny' }));
app.use((req, res, next) => {
  if (req.method !== 'GET') return next();
  res.sendFile(path.join(DIST_DIR, 'index.html'), err => {
    if (err) res.status(404).type('text').send('Frontend not built. Run `pnpm build`, or use the Vite dev server.');
  });
});
app.use(notFound);
app.use(errorHandler);

// On Vercel the platform calls the exported app; locally it listens on PORT.
if (!process.env.VERCEL) {
  db.init()
    .then(() => {
      if (IS_PROD && !process.env.DATABASE_URL) {
        console.warn('No DATABASE_URL: data is kept in a local file. On hosts with a temporary disk it is lost on every restart or deploy.');
      }
      const server = app.listen(PORT, () => {
        console.log(`CreatorOps API on http://localhost:${PORT} (${IS_PROD ? 'production' : 'development'})`);
      });
      // A slow or stalled client can't hold a connection open indefinitely.
      server.requestTimeout = 30_000;
      server.headersTimeout = 20_000;
      server.keepAliveTimeout = 65_000;
    })
    .catch(err => {
      console.error('Could not open the database:', err);
      process.exit(1);
    });
}

export default app;
