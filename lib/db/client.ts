import postgres from 'postgres';

type Sql = ReturnType<typeof postgres>;

let client: Sql | null = null;

/**
 * Singleton postgres.js untuk runtime (pooler Supabase).
 * `prepare: false` diperlukan untuk transaksi melalui pooler.
 */
export function getSql(): Sql {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    throw new Error('DATABASE_URL belum dikonfigurasi.');
  }
  if (!client) {
    client = postgres(databaseUrl, {
      prepare: false,
      max: Number(process.env.DB_POOL_MAX ?? 5),
      idle_timeout: 20,
      connect_timeout: 10,
    });
  }
  return client;
}

export async function closeSql(): Promise<void> {
  if (client) {
    await client.end({ timeout: 5 });
    client = null;
  }
}
