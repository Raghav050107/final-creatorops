import { createHash } from 'crypto';
import type { Request, Response, NextFunction, ErrorRequestHandler } from 'express';
import { HttpError } from './validate';
import { IS_PROD } from './config';

// Security headers (the subset of helmet's defaults this app needs).
export function securityHeaders(req: Request, res: Response, next: NextFunction) {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
  res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  if (IS_PROD) res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');

  if (req.path.startsWith('/api')) {
    res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    res.setHeader('Cache-Control', 'no-store');
  } else {
    res.setHeader(
      'Content-Security-Policy',
      [
        "default-src 'self'",
        "script-src 'self'",
        "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
        "font-src 'self' https://fonts.gstatic.com",
        "img-src 'self' data: https:",
        "connect-src 'self'",
        "frame-ancestors 'none'",
        "base-uri 'self'",
        "form-action 'self'",
        "object-src 'none'",
      ].join('; ')
    );
  }
  next();
}

type SharedCounter = (key: string, windowMs: number) => Promise<{ count: number; resetAt: number }>;
let sharedCounter: SharedCounter | null = null;

/**
 * Lets rate limits count in the database, so every server instance (Vercel runs
 * several) sees the same totals. Without it, each instance counts in memory.
 */
export function setSharedRateLimitCounter(counter: SharedCounter | null) {
  sharedCounter = counter;
}

// Keys hold IP addresses and emails; only a hash of them is stored.
const hashKey = (name: string, raw: string) => createHash('sha256').update(`${name}:${raw}`).digest('hex');

let limiterCount = 0;

/** Fixed-window rate limiter: shared through the database when available, in memory otherwise. */
export function rateLimit({ windowMs, max, key = (req: Request) => req.ip || 'unknown', message }: {
  windowMs: number;
  max: number;
  key?: (req: Request) => string;
  message: string;
}) {
  const name = `rl${++limiterCount}:${windowMs}:${max}`;
  const hits = new Map<string, { count: number; resetAt: number }>();
  setInterval(() => {
    const now = Date.now();
    for (const [k, entry] of hits) if (entry.resetAt <= now) hits.delete(k);
  }, windowMs).unref();

  const countInMemory = (k: string) => {
    const now = Date.now();
    let entry = hits.get(k);
    if (!entry || entry.resetAt <= now) {
      entry = { count: 0, resetAt: now + windowMs };
      hits.set(k, entry);
    }
    entry.count += 1;
    return { count: entry.count, resetAt: entry.resetAt };
  };

  return async (req: Request, res: Response, next: NextFunction) => {
    const k = hashKey(name, key(req));
    let entry: { count: number; resetAt: number };
    try {
      entry = sharedCounter ? await sharedCounter(k, windowMs) : countInMemory(k);
    } catch (err) {
      // If the database can't be reached, keep limiting in memory rather than letting everything through.
      console.error('[API] Shared rate limit unavailable, counting in memory:', (err as Error)?.message);
      entry = countInMemory(k);
    }
    res.setHeader('RateLimit-Limit', String(max));
    res.setHeader('RateLimit-Remaining', String(Math.max(0, max - entry.count)));
    if (entry.count > max) {
      res.setHeader('Retry-After', String(Math.max(1, Math.ceil((entry.resetAt - Date.now()) / 1000))));
      res.status(429).json({ error: message });
      return;
    }
    next();
  };
}

export const notFound = (_req: Request, res: Response) => {
  res.status(404).json({ error: 'Not found' });
};

// Never sends stack traces or internal messages to the client.
export const errorHandler: ErrorRequestHandler = (err, req, res, _next) => {
  if (err instanceof HttpError) {
    res.status(err.status).json({ error: err.message });
    return;
  }
  // Errors raised by express.json(): malformed JSON, body too large, etc.
  const status = typeof err?.status === 'number' ? err.status : typeof err?.statusCode === 'number' ? err.statusCode : 500;
  if (status === 413) {
    res.status(413).json({ error: 'Request body is too large' });
    return;
  }
  if (status >= 400 && status < 500) {
    res.status(status).json({ error: err?.type === 'entity.parse.failed' ? 'Request body is not valid JSON' : 'Bad request' });
    return;
  }
  console.error(`[API] ${req.method} ${req.path} failed:`, err);
  res.status(500).json({ error: 'Something went wrong on the server' });
};
