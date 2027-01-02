import { describe, expect, it } from 'vitest';
import { buildOnboardingMessage } from '@/lib/adapters/outbox';

describe('adaptor outbox mock', () => {
  it('menyusun pesan onboarding mock berlabel sintetis', () => {
    const message = buildOnboardingMessage({
      planId: 'plan-12345678',
      resellerId: 'reseller-1',
      namaReseller: 'Toko Sintetis',
      kontakMock: 'mitra@example.test',
      cityId: 'city-1',
    });
    expect(message.kanal).toBe('email_mock');
    expect(message.penerima_mock).toBe('mitra@example.test');
    expect(message.status).toBe('queued');
    expect(message.isi_pesan).toContain('Toko Sintetis');
    expect(message.isi_pesan).toContain('mock');
  });
});
