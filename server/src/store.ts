import fs from 'fs';
import path from 'path';
import pg from 'pg';
import type { DatabaseSchema } from './types';
import { SUPABASE_ROOT_2021_CA } from './certs';

/** The stored workspace plus a counter that goes up on every save. */
export interface Snapshot {
  doc: DatabaseSchema;
  version: number;
}

/** Where the workspace data lives between restarts. */
export interface Store {
  readonly description: string;
  /** True when other server instances may write too (so each request must check for newer data). */
  readonly shared: boolean;
  load(): Promise<Snapshot | null>;
  /** Returns newer data, or null when `version` is still the latest. */
  loadIfNewer(version: number): Promise<Snapshot | null>;
  /**
   * Saves only if the stored version is still `expected` (null: nothing stored
   * yet). Returns the new version, or null when someone else saved first.
   */
  save(doc: DatabaseSchema, expected: number | null): Promise<number | null>;
  /**
   * Counts one hit against `key` in a fixed window shared by every server instance.
   * Only stores that are shared implement it; the API falls back to memory otherwise.
   */
  hit?(key: string, windowMs: number): Promise<{ count: number; resetAt: number }>;
}

/**
 * JSON file on local disk. Fine for development. On hosts with a temporary
 * disk (Render free, Railway without a volume, Heroku), the file is wiped on
 * every deploy or restart, which is why data kept "resetting".
 */
export class FileStore implements Store {
  readonly description: string;
  readonly shared = false;
  private version = 0;
  constructor(private file: string) {
    this.description = `file ${path.relative(process.cwd(), file)}`;
  }

  async load(): Promise<Snapshot | null> {
    if (!fs.existsSync(this.file)) return null;
    const raw = await fs.promises.readFile(this.file, 'utf-8');
    try {
      return { doc: JSON.parse(raw) as DatabaseSchema, version: this.version };
    } catch (err) {
      // Never overwrite a file we could not read: it may hold real data.
      const backup = `${this.file}.unreadable-${Date.now()}`;
      await fs.promises.copyFile(this.file, backup);
      throw new Error(`Database file is not valid JSON; copied it to ${backup}. Fix or remove it, then restart. (${err})`);
    }
  }

  // One process owns the file, so nothing else can make it newer.
  async loadIfNewer(): Promise<Snapshot | null> {
    return null;
  }

  async save(doc: DatabaseSchema): Promise<number | null> {
    await fs.promises.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(doc, null, 2), { encoding: 'utf-8', mode: 0o600 });
    await fs.promises.rename(tmp, this.file);
    return ++this.version;
  }
}

/**
 * Postgres (Supabase, Neon, Render Postgres, …). The whole workspace is one
 * JSONB row with a version number. Every save checks the version it started
 * from, so several API instances (serverless hosts run many) never overwrite
 * each other's changes. Move to real tables if the data grows past a few MB.
 */
export class PostgresStore implements Store {
  readonly description: string;
  readonly shared = true;
  private pool: pg.Pool;
  private table: string;
  private limitsTable: string;
  private readyPromise: Promise<void> | null = null;
  private limitsReady: Promise<void> | null = null;

  constructor(url: string) {
    const host = (() => {
      try {
        return new URL(url).hostname;
      } catch {
        throw new Error('DATABASE_URL is not a valid URL');
      }
    })();
    const schema = process.env.DATABASE_SCHEMA || 'public';
    if (!/^[a-z_][a-z0-9_]*$/.test(schema)) throw new Error('DATABASE_SCHEMA must be a plain lowercase name');
    this.table = `"${schema}".creatorops_state`;
    this.limitsTable = `"${schema}".creatorops_rate_limits`;

    const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const mode = process.env.DATABASE_SSL || (local ? 'disable' : 'verify');
    // Strip sslmode from the URL so these explicit settings are what applies.
    const cleanUrl = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
    this.pool = new pg.Pool({
      connectionString: cleanUrl,
      ssl:
        mode === 'disable'
          ? false
          : {
              rejectUnauthorized: mode !== 'no-verify',
              // DATABASE_CA (PEM) for other providers with a private root.
              ca: process.env.DATABASE_CA || (host.endsWith('.supabase.com') ? SUPABASE_ROOT_2021_CA : undefined),
            },
      // Serverless instances each keep a small pool; the host's pooler multiplexes them.
      max: process.env.VERCEL ? 1 : 4,
      // Fail fast instead of hanging a request when the database is slow or unreachable.
      connectionTimeoutMillis: 10_000,
      query_timeout: 15_000,
      statement_timeout: 15_000,
      idleTimeoutMillis: 30_000,
    });
    this.description = `Postgres at ${host}`;
  }

  // Creates the table when it's missing; skips CREATE entirely when it exists,
  // so the app's database role needs no permission to create tables.
  private ready() {
    this.readyPromise ??= (async () => {
      const { rows } = await this.pool.query<{ t: string | null; v: boolean }>(
        `SELECT to_regclass($1) AS t,
                EXISTS (SELECT 1 FROM information_schema.columns
                        WHERE table_schema = $2 AND table_name = 'creatorops_state' AND column_name = 'version') AS v`,
        [this.table, this.table.split('.')[0].replace(/"/g, '')]
      );
      if (!rows[0].t) {
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS ${this.table} (
            id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
            doc jsonb NOT NULL,
            version bigint NOT NULL DEFAULT 1,
            updated_at timestamptz NOT NULL DEFAULT now()
          )`);
      } else if (!rows[0].v) {
        await this.pool.query(`ALTER TABLE ${this.table} ADD COLUMN version bigint NOT NULL DEFAULT 1`);
      }
    })().catch(err => {
      this.readyPromise = null;
      throw err;
    });
    return this.readyPromise;
  }

  // Same rule as ready(): create the rate-limit table only when it is missing.
  private readyLimits() {
    this.limitsReady ??= (async () => {
      const { rows } = await this.pool.query<{ t: string | null }>(`SELECT to_regclass($1) AS t`, [this.limitsTable]);
      if (!rows[0].t) {
        await this.pool.query(`
          CREATE TABLE IF NOT EXISTS ${this.limitsTable} (
            key text PRIMARY KEY,
            count integer NOT NULL,
            reset_at timestamptz NOT NULL
          )`);
      }
    })().catch(err => {
      this.limitsReady = null;
      throw err;
    });
    return this.limitsReady;
  }

  async hit(key: string, windowMs: number): Promise<{ count: number; resetAt: number }> {
    await this.readyLimits();
    // One atomic statement: start a new window when the old one has ended, else count up.
    const { rows } = await this.pool.query<{ count: number; reset_at: Date }>(
      `INSERT INTO ${this.limitsTable} AS r (key, count, reset_at)
       VALUES ($1, 1, now() + make_interval(secs => $2::double precision / 1000))
       ON CONFLICT (key) DO UPDATE SET
         count    = CASE WHEN r.reset_at <= now() THEN 1 ELSE r.count + 1 END,
         reset_at = CASE WHEN r.reset_at <= now() THEN EXCLUDED.reset_at ELSE r.reset_at END
       RETURNING count, reset_at`,
      [key, windowMs]
    );
    // Now and then, clear windows that ended over a day ago so the table stays small.
    if (Math.random() < 0.01) {
      this.pool.query(`DELETE FROM ${this.limitsTable} WHERE reset_at < now() - interval '1 day'`).catch(() => {});
    }
    return { count: rows[0].count, resetAt: new Date(rows[0].reset_at).getTime() };
  }

  async load(): Promise<Snapshot | null> {
    await this.ready();
    const { rows } = await this.pool.query<{ doc: DatabaseSchema; version: string }>(`SELECT doc, version FROM ${this.table} WHERE id = 1`);
    return rows[0] ? { doc: rows[0].doc, version: Number(rows[0].version) } : null;
  }

  async loadIfNewer(version: number): Promise<Snapshot | null> {
    await this.ready();
    // One round trip: the document only comes back when it changed.
    const { rows } = await this.pool.query<{ doc: DatabaseSchema | null; version: string }>(
      `SELECT CASE WHEN version <> $1 THEN doc END AS doc, version FROM ${this.table} WHERE id = 1`,
      [version]
    );
    const row = rows[0];
    return row?.doc ? { doc: row.doc, version: Number(row.version) } : null;
  }

  async save(doc: DatabaseSchema, expected: number | null): Promise<number | null> {
    await this.ready();
    const json = JSON.stringify(doc);
    const { rows } =
      expected === null
        ? await this.pool.query<{ version: string }>(
            `INSERT INTO ${this.table} (id, doc, version) VALUES (1, $1, 1) ON CONFLICT (id) DO NOTHING RETURNING version`,
            [json]
          )
        : await this.pool.query<{ version: string }>(
            `UPDATE ${this.table} SET doc = $1, version = version + 1, updated_at = now()
             WHERE id = 1 AND version = $2 RETURNING version`,
            [json, expected]
          );
    return rows[0] ? Number(rows[0].version) : null;
  }
}

export function createStore(): Store {
  if (process.env.DATABASE_URL) return new PostgresStore(process.env.DATABASE_URL);
  return new FileStore(path.resolve(process.cwd(), process.env.DATA_FILE || 'data/creatorops_db.json'));
}
