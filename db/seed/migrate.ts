import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import type { ISql, Sql } from 'postgres';

const MIGRATIONS_DIR = path.resolve(process.cwd(), 'db/schema');

/**
 * Menjalankan file SQL bernomor di db/schema secara berurutan dan mencatatnya
 * di schema_migrations. Idempoten: file yang sudah tercatat dilewati.
 */
export async function runMigrations(sql: Sql): Promise<string[]> {
  await sql`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `;

  const rows = await sql<{ version: string }[]>`SELECT version FROM schema_migrations`;
  const applied = new Set(rows.map((row) => row.version));

  const files = (await readdir(MIGRATIONS_DIR))
    .filter((file) => file.endsWith('.sql'))
    .sort();

  const newlyApplied: string[] = [];
  for (const file of files) {
    if (applied.has(file)) continue;
    const content = await readFile(path.join(MIGRATIONS_DIR, file), 'utf8');
    await sql.begin(async (tx) => {
      await tx.unsafe(content);
      await tx`INSERT INTO schema_migrations (version) VALUES (${file})`;
    });
    newlyApplied.push(file);
  }
  return newlyApplied;
}
