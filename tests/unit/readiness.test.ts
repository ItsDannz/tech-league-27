import { describe, expect, it } from 'vitest';
import { auditReadiness, type ReadinessDocument } from '@/lib/readiness/rules';
import {
  SEED_CITY_REQUIREMENTS,
  SEED_CITY_IDS,
  SEED_PRODUCTS,
  SEED_PRODUCT_DOCUMENTS,
} from '@/db/seed/data';

function docsForProduct(productId: string): ReadinessDocument[] {
  return SEED_PRODUCT_DOCUMENTS.filter((doc) => doc.product_id === productId).map((doc) => ({
    jenis_dokumen: doc.jenis_dokumen,
    status: doc.status,
    berlaku_sampai: doc.berlaku_sampai,
  }));
}

const product = {
  id: SEED_PRODUCTS[0].id,
  nama_produk: SEED_PRODUCTS[0].nama_produk,
  masa_simpan_hari: SEED_PRODUCTS[0].masa_simpan_hari,
};

describe('readiness rules', () => {
  it('meloloskan SKU seed di Makassar (wajib halal + label)', () => {
    const reqs = SEED_CITY_REQUIREMENTS.filter((r) => r.city_id === SEED_CITY_IDS.makassar);
    const result = auditReadiness({
      product,
      documents: docsForProduct(product.id),
      requirements: reqs,
      asOf: '2027-01-01',
    });
    expect(result.lolos).toBe(true);
    expect(result.temuan).toHaveLength(0);
    expect(result.ringkasan).toBe('Siap untuk ekspansi.');
  });

  it('memblokir bila dokumen halal wajib tidak ada', () => {
    const reqs = SEED_CITY_REQUIREMENTS.filter((r) => r.city_id === SEED_CITY_IDS.makassar);
    const docs = docsForProduct(product.id).filter((d) => d.jenis_dokumen !== 'halal');
    const result = auditReadiness({
      product,
      documents: docs,
      requirements: reqs,
      asOf: '2027-01-01',
    });
    expect(result.lolos).toBe(false);
    expect(result.temuan.some((t) => t.jenis === 'dokumen_halal' && t.level === 'blocked')).toBe(true);
  });

  it('memblokir dokumen kedaluwarsa', () => {
    const docs = docsForProduct(product.id).map((d) =>
      d.jenis_dokumen === 'bpom' ? { ...d, berlaku_sampai: '2026-12-31' } : d,
    );
    const result = auditReadiness({ product, documents: docs, asOf: '2027-01-01' });
    expect(result.lolos).toBe(false);
    expect(result.temuan.some((t) => t.jenis === 'dokumen_bpom')).toBe(true);
  });

  it('memblokir sisa masa simpan di bawah 60% dan 180 hari', () => {
    const result = auditReadiness({
      product,
      documents: docsForProduct(product.id),
      asOf: '2027-01-01',
      sisa_masa_simpan_hari: 100,
    });
    expect(result.lolos).toBe(false);
    expect(result.temuan.some((t) => t.jenis === 'masa_simpan' && t.level === 'blocked')).toBe(true);
  });

  it('menerima dokumen opsional tidak valid sebagai warning', () => {
    const docs = docsForProduct(product.id).map((d) =>
      d.jenis_dokumen === 'halal' ? { ...d, status: 'pending' as const } : d,
    );
    const result = auditReadiness({ product, documents: docs, asOf: '2027-01-01' });
    expect(result.lolos).toBe(true);
    expect(result.temuan.some((t) => t.level === 'warning')).toBe(true);
  });
});
