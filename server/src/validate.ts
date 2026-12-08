import crypto from 'crypto';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

const bad = (message: string) => new HttpError(400, message);

export type Validator<T> = (value: unknown, field: string) => T;

const isBlank = (v: unknown) => v === undefined || v === null || (typeof v === 'string' && v.trim() === '');

export const v = {
  string:
    ({ max, min = 1 }: { max: number; min?: number }): Validator<string> =>
    (value, field) => {
      if (typeof value !== 'string') throw bad(`${field} must be text`);
      const s = value.trim();
      if (s.length < min) throw bad(min <= 1 ? `${field} is required` : `${field} must be at least ${min} characters`);
      if (s.length > max) throw bad(`${field} must be at most ${max} characters`);
      return s;
    },

  email: (): Validator<string> => (value, field) => {
    if (typeof value !== 'string') throw bad(`${field} must be text`);
    const s = value.trim().toLowerCase();
    if (s.length > 254 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(s)) throw bad(`${field} is not a valid email address`);
    return s;
  },

  // Not trimmed. bcrypt ignores bytes past 72, so cap the length there.
  password: (): Validator<string> => (value, field) => {
    if (typeof value !== 'string') throw bad(`${field} must be text`);
    if (value.length < 8) throw bad(`${field} must be at least 8 characters`);
    if (Buffer.byteLength(value, 'utf8') > 72) throw bad(`${field} must be at most 72 bytes`);
    return value;
  },

  oneOf:
    <T extends string>(values: readonly T[]): Validator<T> =>
    (value, field) => {
      if (typeof value !== 'string' || !values.includes(value as T)) throw bad(`${field} must be one of: ${values.join(', ')}`);
      return value as T;
    },

  number:
    ({ min, max, integer = false }: { min: number; max: number; integer?: boolean }): Validator<number> =>
    (value, field) => {
      const n = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
      if (typeof n !== 'number' || !Number.isFinite(n)) throw bad(`${field} must be a number`);
      if (integer && !Number.isInteger(n)) throw bad(`${field} must be a whole number`);
      if (n < min || n > max) throw bad(`${field} must be between ${min} and ${max}`);
      return n;
    },

  // YYYY-MM-DD, optionally followed by an ISO time.
  date: (): Validator<string> => (value, field) => {
    if (typeof value !== 'string' || value.length > 40 || !/^\d{4}-\d{2}-\d{2}(T[\d:.]+(Z|[+-]\d{2}:?\d{2})?)?$/.test(value) || Number.isNaN(Date.parse(value))) {
      throw bad(`${field} must be a date (YYYY-MM-DD)`);
    }
    return value;
  },

  // http(s) only, so a stored link can never become a javascript: URL.
  url:
    ({ max = 2048 }: { max?: number } = {}): Validator<string> =>
    (value, field) => {
      if (typeof value !== 'string' || value.length > max) throw bad(`${field} must be a link of at most ${max} characters`);
      const raw = value.trim();
      let u: URL;
      try {
        // Accept "youtube.com/watch?v=…" by assuming https.
        u = new URL(/^[a-z][a-z0-9+.-]*:/i.test(raw) ? raw : `https://${raw}`);
      } catch {
        throw bad(`${field} must be a full link starting with https://`);
      }
      if (u.protocol !== 'https:' && u.protocol !== 'http:') throw bad(`${field} must start with http:// or https://`);
      return u.toString();
    },

  color: (): Validator<string> => (value, field) => {
    if (typeof value !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(value)) throw bad(`${field} must be a hex colour like #512C4D`);
    return value;
  },

  // Indian tax and bank identifiers, upper-cased.
  pan: (): Validator<string> => (value, field) => {
    const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
    if (!/^[A-Z]{5}[0-9]{4}[A-Z]$/.test(s)) throw bad(`${field} must look like ABCDE1234F`);
    return s;
  },

  gstin: (): Validator<string> => (value, field) => {
    const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
    if (!/^[0-9]{2}[A-Z0-9]{13}$/.test(s)) throw bad(`${field} must be a 15-character GSTIN`);
    return s;
  },

  ifsc: (): Validator<string> => (value, field) => {
    const s = typeof value === 'string' ? value.trim().toUpperCase() : '';
    if (!/^[A-Z]{4}0[A-Z0-9]{6}$/.test(s)) throw bad(`${field} must look like HDFC0001234`);
    return s;
  },

  accountNumber: (): Validator<string> => (value, field) => {
    const s = typeof value === 'string' ? value.replace(/\s/g, '') : '';
    if (!/^[0-9]{6,20}$/.test(s)) throw bad(`${field} must be 6 to 20 digits`);
    return s;
  },

  id: (): Validator<string> => (value, field) => {
    if (typeof value !== 'string' || !/^[A-Za-z0-9_-]{1,100}$/.test(value)) throw bad(`${field} is not a valid id`);
    return value;
  },

  array:
    <T>(item: Validator<T>, { max }: { max: number }): Validator<T[]> =>
    (value, field) => {
      if (!Array.isArray(value)) throw bad(`${field} must be a list`);
      if (value.length > max) throw bad(`${field} can have at most ${max} items`);
      return [...new Set(value.map((x, i) => item(x, `${field}[${i}]`)))];
    },

  object:
    <S extends Spec>(spec: S): Validator<Parsed<S>> =>
    (value, field) =>
      parse(value, spec, { partial: true, label: field }),

  // Missing, null or empty string clears the field (returns undefined).
  optional:
    <T>(inner: Validator<T>): Validator<T | undefined> =>
    (value, field) =>
      isBlank(value) ? undefined : inner(value, field),
};

export type Spec = Record<string, Validator<unknown>>;
export type Parsed<S extends Spec> = { [K in keyof S]: ReturnType<S[K]> };

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value) && Object.getPrototypeOf(value) === Object.prototype;
}

/**
 * Copies only the fields named in `spec`, validating each. Unknown fields are
 * dropped, so clients can't set id, agencyId, passwordHash or anything else.
 * With `partial`, fields not present in the body are left out of the result.
 */
export function parse<S extends Spec>(body: unknown, spec: S, { partial = false, label = 'Request body' } = {}): Parsed<S> {
  if (!isPlainObject(body)) throw bad(`${label} must be a JSON object`);
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(spec)) {
    if (partial && !Object.prototype.hasOwnProperty.call(body, key)) continue;
    out[key] = spec[key](body[key], key);
  }
  return out as Parsed<S>;
}

export const newId = (prefix: string) => `${prefix}_${crypto.randomUUID().replace(/-/g, '')}`;

export const ROLES = ['owner', 'manager', 'viewer'] as const;
export const PLATFORMS = ['YouTube', 'Instagram', 'X', 'TikTok', 'Twitch', 'LinkedIn'] as const;
export const DEAL_STAGES = ['Inbound', 'Negotiating', 'Signed', 'In Progress', 'Delivered', 'Paid'] as const;
export const PAYMENT_STATUSES = ['Invoice Pending', 'Invoice Sent', 'Payment Processing', 'Paid & Completed', 'Overdue'] as const;
export const DELIVERABLE_TYPES = ['video', 'reel', 'post', 'story', 'short', 'podcast', 'livestream'] as const;
export const DELIVERABLE_STATUSES = ['Not started', 'Draft', 'Submitted', 'Approved', 'Live'] as const;
export const CATEGORIES = ['sponsored', 'organic'] as const;
export const REPRESENTATION = ['In-House Exclusive', 'Non-Exclusive / Other'] as const;
