import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SessionUser } from '@/lib/auth/session';

vi.mock('@/lib/auth/session', () => ({
  getSessionUser: vi.fn(),
}));

import { getSessionUser } from '@/lib/auth/session';
import { requireRole, requireUser } from '@/lib/auth/guard';

const mockedGetSessionUser = vi.mocked(getSessionUser);

const owner: SessionUser = {
  id: 'a1111111-1111-4111-8111-111111111111',
  email: 'owner@example.test',
  nama: 'Owner',
  peran: 'owner',
};

describe('auth guard', () => {
  beforeEach(() => {
    mockedGetSessionUser.mockReset();
  });

  it('melempar UNAUTHENTICATED bila tidak ada sesi', async () => {
    mockedGetSessionUser.mockResolvedValue(null);
    await expect(requireUser()).rejects.toMatchObject({ code: 'UNAUTHENTICATED', status: 401 });
  });

  it('mengembalikan user bila sesi valid', async () => {
    mockedGetSessionUser.mockResolvedValue(owner);
    await expect(requireUser()).resolves.toEqual(owner);
  });

  it('menolak peran yang tidak diizinkan dan mengizinkan peran yang cocok', async () => {
    mockedGetSessionUser.mockResolvedValue({ ...owner, peran: 'viewer' });
    await expect(requireRole(['owner', 'admin'])).rejects.toMatchObject({
      code: 'FORBIDDEN',
      status: 403,
    });

    mockedGetSessionUser.mockResolvedValue(owner);
    await expect(requireRole(['owner'])).resolves.toEqual(owner);
  });
});
