import fs from 'fs';
import path from 'path';
import pg from 'pg';
import type { DatabaseSchema } from './types';

/** Where the workspace data lives between restarts. */
export interface Store {
  readonly description: string;
  load(): Promise<DatabaseSchema | null>;
  save(doc: DatabaseSchema): Promise<void>;
}

/**
 * JSON file on local disk. Fine for development. On hosts with a temporary
 * disk (Render free, Railway without a volume, Heroku), the file is wiped on
 * every deploy or restart, which is why data kept "resetting".
 */
export class FileStore implements Store {
  readonly description: string;
  constructor(private file: string) {
    this.description = `file ${path.relative(process.cwd(), file)}`;
  }

  async load(): Promise<DatabaseSchema | null> {
    if (!fs.existsSync(this.file)) return null;
    const raw = await fs.promises.readFile(this.file, 'utf-8');
    try {
      return JSON.parse(raw) as DatabaseSchema;
    } catch (err) {
      // Never overwrite a file we could not read: it may hold real data.
      const backup = `${this.file}.unreadable-${Date.now()}`;
      await fs.promises.copyFile(this.file, backup);
      throw new Error(`Database file is not valid JSON; copied it to ${backup}. Fix or remove it, then restart. (${err})`);
    }
  }

  async save(doc: DatabaseSchema): Promise<void> {
    await fs.promises.mkdir(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    await fs.promises.writeFile(tmp, JSON.stringify(doc, null, 2), { encoding: 'utf-8', mode: 0o600 });
    await fs.promises.rename(tmp, this.file);
  }
}

/**
 * Postgres (Supabase, Neon, Render Postgres, …). The whole workspace is one
 * JSONB row, written in a transaction on every change. This keeps the data
 * model identical to the file store; it suits one API instance and the data
 * size of an agency. Move to real tables if it grows past a few MB.
 */
export class PostgresStore implements Store {
  readonly description: string;
  private pool: pg.Pool;

  constructor(url: string) {
    const host = (() => {
      try {
        return new URL(url).hostname;
      } catch {
        throw new Error('DATABASE_URL is not a valid URL');
      }
    })();
    const local = host === 'localhost' || host === '127.0.0.1' || host === '::1';
    const mode = process.env.DATABASE_SSL || (local ? 'disable' : 'verify');
    // Strip sslmode from the URL so these explicit settings are what applies.
    const cleanUrl = url.replace(/([?&])sslmode=[^&]*&?/, '$1').replace(/[?&]$/, '');
    this.pool = new pg.Pool({
      connectionString: cleanUrl,
      ssl: mode === 'disable' ? false : { rejectUnauthorized: mode !== 'no-verify' },
      max: 4,
      // Fail fast instead of hanging a request when the database is slow or unreachable.
      connectionTimeoutMillis: 10_000,
      query_timeout: 15_000,
      statement_timeout: 15_000,
      idleTimeoutMillis: 30_000,
    });
    this.description = `Postgres at ${host}`;
  }

  private async ready() {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS creatorops_state (
        id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
        doc jsonb NOT NULL,
        updated_at timestamptz NOT NULL DEFAULT now()
      )`);
  }

  async load(): Promise<DatabaseSchema | null> {
    await this.ready();
    const { rows } = await this.pool.query<{ doc: DatabaseSchema }>('SELECT doc FROM creatorops_state WHERE id = 1');
    return rows[0]?.doc ?? null;
  }

  async save(doc: DatabaseSchema): Promise<void> {
    await this.pool.query(
      `INSERT INTO creatorops_state (id, doc, updated_at) VALUES (1, $1, now())
       ON CONFLICT (id) DO UPDATE SET doc = EXCLUDED.doc, updated_at = now()`,
      [JSON.stringify(doc)]
    );
  }
}

export function createStore(): Store {
  if (process.env.DATABASE_URL) return new PostgresStore(process.env.DATABASE_URL);
  return new FileStore(path.resolve(process.cwd(), process.env.DATA_FILE || 'data/creatorops_db.json'));
}
