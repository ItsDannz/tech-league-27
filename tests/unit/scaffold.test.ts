import { describe, expect, it } from 'vitest';
import { AppError, ERROR_STATUS } from '@/lib/http/response';
import { SEED_DATASET } from '@/db/seed/data';

describe('scaffold backend', () => {
  it('memetakan kode error ke status HTTP sesuai kontrak', () => {
    expect(ERROR_STATUS.VALIDATION_ERROR).toBe(400);
    expect(ERROR_STATUS.UNAUTHENTICATED).toBe(401);
    expect(ERROR_STATUS.FORBIDDEN).toBe(403);
    expect(ERROR_STATUS.NOT_FOUND).toBe(404);
    expect(ERROR_STATUS.GATE_OUT_OF_ORDER).toBe(409);
    expect(ERROR_STATUS.SNAPSHOT_MISMATCH).toBe(409);
    expect(ERROR_STATUS.INSUFFICIENT_STOCK).toBe(409);
    expect(ERROR_STATUS.INTERNAL_ERROR).toBe(500);
  });

  it('membuat AppError dengan status default dari kode', () => {
    const err = new AppError('FORBIDDEN', 'Tidak boleh.');
    expect(err.code).toBe('FORBIDDEN');
    expect(err.status).toBe(403);
    expect(err.message).toBe('Tidak boleh.');
  });

  it('memuat dataset seed kanonik dengan jumlah sesuai kontrak', () => {
    expect(SEED_DATASET.users).toHaveLength(3);
    expect(SEED_DATASET.cities).toHaveLength(4);
    expect(SEED_DATASET.products).toHaveLength(3);
    expect(SEED_DATASET.productDocuments).toHaveLength(15);
    expect(SEED_DATASET.knowledgeSources).toHaveLength(3);
    expect(SEED_DATASET.cityRequirements).toHaveLength(5);
    expect(SEED_DATASET.logisticsRates).toHaveLength(3);
    expect(SEED_DATASET.resellers).toHaveLength(12);
  });

  it('memakai UUID unik untuk seluruh data seed ber-ID', () => {
    const ids = [
      SEED_DATASET.brand.id,
      ...SEED_DATASET.cities.map((c) => c.id),
      ...SEED_DATASET.products.map((p) => p.id),
      ...SEED_DATASET.productDocuments.map((d) => d.id),
      ...SEED_DATASET.knowledgeSources.map((k) => k.id),
      ...SEED_DATASET.cityRequirements.map((r) => r.id),
      ...SEED_DATASET.logisticsRates.map((l) => l.id),
      ...SEED_DATASET.resellers.map((r) => r.id),
    ];
    expect(new Set(ids).size).toBe(ids.length);
  });
});
