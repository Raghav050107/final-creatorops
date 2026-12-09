// Loads environment variables before any other module reads them.
// Import this first: ES imports are hoisted, so calling dotenv.config() in
// index.ts ran after auth.ts had already read JWT_SECRET.
import 'dotenv/config';
import crypto from 'crypto';

export const IS_PROD = process.env.NODE_ENV === 'production';
export const PORT = Number(process.env.PORT) || 3001;

// Secrets that were committed to the repo at some point and must never be accepted.
const LEAKED_SECRETS = new Set(['creatorops_jwt_secret_unseen_hours_2026_super_secure_key']);

function loadJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 32 && !LEAKED_SECRETS.has(secret)) return secret;

  const reason = !secret ? 'is not set' : LEAKED_SECRETS.has(secret) ? 'is a published value' : 'is shorter than 32 characters';
  if (IS_PROD) {
    console.error(`JWT_SECRET ${reason}. Set a random value of at least 32 characters, e.g. \`openssl rand -hex 48\`.`);
    process.exit(1);
  }
  console.warn(`JWT_SECRET ${reason}; using a random secret for this run. Sign-ins end when the API restarts.`);
  return crypto.randomBytes(48).toString('hex');
}

export const JWT_SECRET = loadJwtSecret();
export const JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || '7d';

const DEV_ORIGINS = ['http://localhost:5173', 'http://127.0.0.1:5173', 'http://localhost:4173', 'http://127.0.0.1:4173'];

export const CORS_ORIGINS: string[] = (process.env.CORS_ORIGINS ?? (IS_PROD ? '' : DEV_ORIGINS.join(',')))
  .split(',')
  .map(o => o.trim().replace(/\/$/, ''))
  .filter(Boolean);

// Set to 1 (or the number of proxies) when running behind a reverse proxy, so
// rate limiting sees the client IP instead of the proxy's.
export const TRUST_PROXY = process.env.TRUST_PROXY ? Number(process.env.TRUST_PROXY) || process.env.TRUST_PROXY : false;

// The web app's public address, used in emailed links. Never taken from the
// request's Host header, which a caller controls: a forged host would put the
// attacker's site in someone's reset email. On Vercel the production domain
// is provided automatically.
export const APP_URL = (
  process.env.APP_URL?.trim() ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '') ||
  (IS_PROD ? '' : 'http://localhost:5173')
).replace(/\/$/, '');

// Email sending (https://resend.com). Without a key, password reset by email is off.
export const RESEND_API_KEY = process.env.RESEND_API_KEY?.trim() || '';
export const MAIL_FROM = process.env.MAIL_FROM?.trim() || 'CreatorOps <onboarding@resend.dev>';
