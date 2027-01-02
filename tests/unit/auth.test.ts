import { describe, expect, it } from 'vitest';
import { loginBodySchema } from '@/lib/validation/auth';

describe('validasi auth', () => {
  it('menerima email dan password valid', () => {
    const parsed = loginBodySchema.parse({
      email: ' Demo-Owner@Example.test ',
      password: 'rahasia-demo',
    });
    expect(parsed.email).toBe('demo-owner@example.test');
  });

  it('menolak email tidak valid dan password kosong', () => {
    expect(() => loginBodySchema.parse({ email: 'bukan-email', password: 'x' })).toThrow();
    expect(() => loginBodySchema.parse({ email: 'demo@example.test', password: '' })).toThrow();
  });
});
