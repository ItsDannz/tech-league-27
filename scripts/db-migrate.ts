import { createScriptSql } from '../db/seed/connection';
import { runMigrations } from '../db/seed/migrate';

async function main() {
  const sql = createScriptSql();
  try {
    const applied = await runMigrations(sql);
    console.log(
      applied.length > 0
        ? `[db:migrate] applied: ${applied.join(', ')}`
        : '[db:migrate] tidak ada migrasi baru.',
    );
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error) => {
  console.error('[db:migrate] gagal:', error);
  process.exitCode = 1;
});
