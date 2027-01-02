import { existsSync } from 'node:fs';
import { loadEnvFile } from 'node:process';
import postgres from 'postgres';

export function loadLocalEnvFiles(): void {
  for (const file of ['.env.local', '.env']) {
    if (!existsSync(file)) continue;
    try {
      loadEnvFile(file);
    } catch {
      // abaikan env yang tidak dapat diparse di sini; error konfigurasi akan muncul saat koneksi
    }
  }
}

export function getScriptDatabaseUrl(): string {
  loadLocalEnvFiles();
  const url = process.env.DIRECT_URL ?? process.env.DATABASE_URL;
  if (!url) {
    throw new Error('DIRECT_URL atau DATABASE_URL wajib diset untuk migrasi/seed.');
  }
  return url;
}

export function createScriptSql() {
  return postgres(getScriptDatabaseUrl(), {
    prepare: false,
    max: 1,
    idle_timeout: 20,
    connect_timeout: 15,
    onnotice: () => {},
  });
}
