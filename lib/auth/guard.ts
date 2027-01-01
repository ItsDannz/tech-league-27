import { AppError } from '@/lib/http/response';
import { getSessionUser, type Peran, type SessionUser } from './session';

export async function requireUser(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AppError('UNAUTHENTICATED', 'Sesi tidak valid atau belum login.');
  }
  return user;
}

export async function requireRole(allowed: readonly Peran[]): Promise<SessionUser> {
  const user = await requireUser();
  if (!allowed.includes(user.peran)) {
    throw new AppError('FORBIDDEN', 'Anda tidak memiliki akses untuk aksi ini.');
  }
  return user;
}
