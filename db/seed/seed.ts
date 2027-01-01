import { createScriptSql } from './connection';
import { runMigrations } from './migrate';
import { seedDatabase } from './seed-core';

async function main() {
  const sql = createScriptSql();
  try {
    const applied = await runMigrations(sql);
    if (applied.length > 0) console.log(`[db:seed] migrasi diterapkan: ${applied.join(', ')}`);
    const summary = await seedDatabase(sql);
    console.log('[db:seed] selesai:', JSON.stringify(summary));
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error('[db:seed] gagal:', error);
  process.exitCode = 1;
});
