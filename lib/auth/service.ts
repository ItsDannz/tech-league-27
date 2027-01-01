import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import { createSupabaseServerClient, getSessionUser, type SessionUser } from './session';

export async function loginWithPassword(email: string, password: string): Promise<SessionUser> {
  const supabase = await createSupabaseServerClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  if (error || !data.user) {
    throw new AppError('UNAUTHENTICATED', 'Email atau password salah.');
  }

  const sql = getSql();
  const rows = await sql<SessionUser[]>`
    SELECT id, email, nama, peran
    FROM users
    WHERE id = ${data.user.id}
    LIMIT 1
  `;
  const profile = rows[0];
  if (!profile) {
    await supabase.auth.signOut();
    throw new AppError('UNAUTHENTICATED', 'Akun belum terdaftar sebagai pengguna aplikasi.');
  }
  return profile;
}

export async function logoutCurrentSession(): Promise<void> {
  const supabase = await createSupabaseServerClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  }
  const { error } = await supabase.auth.signOut();
  if (error) {
    throw new AppError('INTERNAL_ERROR', 'Gagal menghapus sesi.');
  }
}

export async function getCurrentUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  }
  return user;
}
