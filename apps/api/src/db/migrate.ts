/** Exécuteur de migrations SQL (ordre lexical, chaque fichier dans une transaction). */
import { existsSync } from 'node:fs';
import { readdir, readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import pg from 'pg';

/**
 * Emplacement des migrations : variable MIGRATIONS_DIR, sinon recherche à partir du fichier
 * courant (source : src/db → ../../migrations ; bundle : dist → ../migrations), puis du cwd.
 */
export function resolveMigrationsDir(): string {
  if (process.env.MIGRATIONS_DIR) return process.env.MIGRATIONS_DIR;
  const here = dirname(fileURLToPath(import.meta.url));
  const candidates = [
    join(here, '../../migrations'),
    join(here, '../migrations'),
    join(process.cwd(), 'migrations'),
  ];
  const found = candidates.find((c) => existsSync(join(c, '001_initial.sql')));
  if (!found)
    throw new Error(`Dossier de migrations introuvable (essayé : ${candidates.join(', ')})`);
  return found;
}

export async function migrate(pool: pg.Pool, dir?: string): Promise<string[]> {
  const migrationsDir = dir ?? resolveMigrationsDir();
  await pool.query(
    `CREATE TABLE IF NOT EXISTS schema_migrations (name TEXT PRIMARY KEY, applied_at TIMESTAMPTZ NOT NULL DEFAULT now())`,
  );
  const applied = new Set(
    (await pool.query<{ name: string }>('SELECT name FROM schema_migrations')).rows.map(
      (r) => r.name,
    ),
  );
  const files = (await readdir(migrationsDir)).filter((f) => f.endsWith('.sql')).sort();
  const done: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const sql = await readFile(join(migrationsDir, file), 'utf8');
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (name) VALUES ($1)', [file]);
      await client.query('COMMIT');
      done.push(file);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
  return done;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const url = process.env.DATABASE_URL;
  if (!url) {
    console.error('DATABASE_URL manquant');
    process.exit(1);
  }
  const pool = new pg.Pool({ connectionString: url });
  migrate(pool)
    .then((done) =>
      console.log(done.length ? `Migrations appliquées : ${done.join(', ')}` : 'Schéma à jour'),
    )
    .catch((err) => {
      console.error(err);
      process.exitCode = 1;
    })
    .finally(() => pool.end());
}
