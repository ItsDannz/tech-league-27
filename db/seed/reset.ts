import { createScriptSql } from './connection';
import { runMigrations } from './migrate';
import { resetDatabase } from './seed-core';

async function main() {
  const sql = createScriptSql();
  try {
    const applied = await runMigrations(sql);
    if (applied.length > 0) console.log(`[db:reset] migrasi diterapkan: ${applied.join(', ')}`);
    const summary = await resetDatabase(sql);
    console.log('[db:reset] selesai:', JSON.stringify(summary));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error('[db:reset] gagal:', error);
  process.exitCode = 1;
});
