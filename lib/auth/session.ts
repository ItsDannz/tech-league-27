import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';

export type Peran = 'owner' | 'admin' | 'viewer';

export interface SessionUser {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
}

export async function createSupabaseServerClient() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !supabaseAnonKey) {
    throw new AppError(
      'INTERNAL_ERROR',
      'Konfigurasi Supabase (URL/anon key) belum lengkap.',
    );
  }

  const cookieStore = await cookies();

  return createServerClient(supabaseUrl, supabaseAnonKey, {
    cookies: {
      getAll() {
        return cookieStore.getAll().map(({ name, value }) => ({ name, value }));
      },
      setAll(cookiesToSet) {
        try {
          for (const { name, value, options } of cookiesToSet) {
            cookieStore.set(name, value, options);
          }
        } catch {
          // Server Component tidak dapat menulis cookie; aman diabaikan di sini.
        }
      },
    },
  });
}

/** Mengembalikan user aktif + peran dari public.users, atau null bila tidak ada sesi. */
export async function getSessionUser(): Promise<SessionUser | null> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
    error,
  } = await supabase.auth.getUser();

  if (error || !user) return null;

  const sql = getSql();
  const rows = await sql<SessionUser[]>`
    SELECT id, email, nama, peran
    FROM users
    WHERE id = ${user.id}
    LIMIT 1
  `;
  return rows[0] ?? null;
}
