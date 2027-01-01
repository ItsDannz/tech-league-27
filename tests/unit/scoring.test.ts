import { describe, expect, it } from 'vitest';
import { scoreCities, scoreCity } from '@/lib/market/scoring';
import { scoreResellers } from '@/lib/resellers/scoring';
import { SEED_CITIES, SEED_CITY_IDS, SEED_RESELLERS } from '@/db/seed/data';

describe('skor kota', () => {
  it('menghitung skor berbobot sesuai faktor seed', () => {
    const bandung = SEED_CITIES.find((c) => c.id === SEED_CITY_IDS.bandung)!;
    const surabaya = SEED_CITIES.find((c) => c.id === SEED_CITY_IDS.surabaya)!;
    expect(scoreCity(bandung).skor_total).toBe(78.25);
    expect(scoreCity(surabaya).skor_total).toBe(72.5);
  });

  it('mengurutkan kota berdasarkan skor total menurun (tie-break nama)', () => {
    const results = scoreCities(SEED_CITIES.map((c) => ({ ...c, id: c.id })));
    expect(results.map((r) => r.nama_kota)).toEqual(['Bandung', 'Surabaya', 'Makassar', 'Medan']);
    expect(results[2].skor_total).toBe(60.3);
    expect(results[3].skor_total).toBe(60.3);
  });

  it('membalik faktor kompetisi (kompetisi tinggi menurunkan skor)', () => {
    const base = scoreCity({
      skor_permintaan: 70,
      skor_kompetisi: 20,
      skor_kekuatan_kanal: 70,
      skor_kepadatan_mitra: 70,
      skor_keterjangkauan_logistik: 70,
    });
    const tinggi = scoreCity({
      skor_permintaan: 70,
      skor_kompetisi: 80,
      skor_kekuatan_kanal: 70,
      skor_kepadatan_mitra: 70,
      skor_keterjangkauan_logistik: 70,
    });
    expect(tinggi.skor_total).toBeLessThan(base.skor_total);
  });
});

describe('skor reseller', () => {
  const results = scoreResellers([...SEED_RESELLERS], { threshold: 60, maxPerCity: 2 });

  it('menghasilkan skor untuk seluruh 12 reseller dengan peringkat per kota', () => {
    expect(results).toHaveLength(12);
    for (const cityId of [SEED_CITY_IDS.surabaya, SEED_CITY_IDS.medan, SEED_CITY_IDS.makassar]) {
      const cityRows = results.filter((r) => r.city_id === cityId);
      expect(cityRows.map((r) => r.peringkat)).toEqual([1, 2, 3, 4]);
      expect(cityRows.filter((r) => r.direkomendasikan).length).toBeLessThanOrEqual(2);
    }
  });

  it('menandai reseller di bawah ambang sebagai tidak direkomendasikan', () => {
    const weak = results.find((r) => r.reseller_id === '90000000-0000-4000-8000-000000000004')!;
    expect(weak.skor_total).toBeLessThan(60);
    expect(weak.direkomendasikan).toBe(false);
  });

  it('membatasi maksimal 2 rekomendasi per kota meski semua lolos ambang', () => {
    const high = [...SEED_RESELLERS].map((r) => ({
      ...r,
      rekam_jejak: 95,
      ketersediaan_gudang: 95,
      responsivitas: 95,
      termin_pembayaran_hari: 1,
      kapasitas_unit_per_bulan: 150,
      tipe: 'toko_oleh_oleh',
    }));
    const scored = scoreResellers(high, { threshold: 60, maxPerCity: 2 });
    const sby = scored.filter((r) => r.city_id === SEED_CITY_IDS.surabaya);
    expect(sby.filter((r) => r.direkomendasikan)).toHaveLength(2);
  });
});
