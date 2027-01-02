export interface ResellerInput {
  id: string;
  city_id: string;
  tipe: string;
  kapasitas_unit_per_bulan: number;
  rekam_jejak: number;
  ketersediaan_gudang: number;
  termin_pembayaran_hari: number;
  responsivitas: number;
}

export interface ResellerScoreResult {
  reseller_id: string;
  city_id: string;
  skor_total: number;
  rincian_faktor: {
    kapasitas: number;
    kecocokan_tipe_kanal: number;
    rekam_jejak: number;
    ketersediaan_gudang: number;
    termin_pembayaran: number;
    responsivitas: number;
  };
  peringkat: number;
  direkomendasikan: boolean;
  alasan: string;
}

export interface ResellerScoringOptions {
  threshold?: number;
  maxPerCity?: number;
}

const TYPE_SCORE: Record<string, number> = {
  toko_oleh_oleh: 90,
  koperasi: 85,
  distributor: 80,
  warung: 60,
};

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, value));
}

export function scoreResellers(
  resellers: ResellerInput[],
  options: ResellerScoringOptions = {},
): ResellerScoreResult[] {
  const threshold = options.threshold ?? 60;
  const maxPerCity = options.maxPerCity ?? 2;

  const scored = resellers.map((reseller) => {
    const kapasitas = clampScore(Math.round((reseller.kapasitas_unit_per_bulan / 150) * 100));
    const kecocokan = TYPE_SCORE[reseller.tipe] ?? 50;
    const rekam = clampScore(reseller.rekam_jejak);
    const gudang = clampScore(reseller.ketersediaan_gudang);
    const termin = clampScore(100 - reseller.termin_pembayaran_hari * 2);
    const respons = clampScore(reseller.responsivitas);
    const raw =
      kapasitas * 0.25 +
      kecocokan * 0.2 +
      rekam * 0.2 +
      gudang * 0.15 +
      termin * 0.1 +
      respons * 0.1;
    return {
      reseller_id: reseller.id,
      city_id: reseller.city_id,
      skor_total: Math.round(raw * 100) / 100,
      rincian_faktor: {
        kapasitas,
        kecocokan_tipe_kanal: kecocokan,
        rekam_jejak: rekam,
        ketersediaan_gudang: gudang,
        termin_pembayaran: termin,
        responsivitas: respons,
      },
      alasan: `Skor tertimbang ${Math.round(raw * 100) / 100} (kapasitas ${kapasitas}, tipe/kanal ${kecocokan}, rekam jejak ${rekam}, gudang ${gudang}, termin ${termin}, responsivitas ${respons}).`,
    };
  });

  const byCity = new Map<string, typeof scored>();
  for (const item of scored) {
    const list = byCity.get(item.city_id) ?? [];
    list.push(item);
    byCity.set(item.city_id, list);
  }

  const result: ResellerScoreResult[] = [];
  for (const [, items] of byCity) {
    items.sort((a, b) => {
      if (b.skor_total !== a.skor_total) return b.skor_total - a.skor_total;
      return a.reseller_id.localeCompare(b.reseller_id);
    });
    let recommendedCount = 0;
    items.forEach((item, index) => {
      const eligible = item.skor_total >= threshold;
      const direkomendasikan = eligible && recommendedCount < maxPerCity;
      if (direkomendasikan) recommendedCount += 1;
      result.push({
        ...item,
        peringkat: index + 1,
        direkomendasikan,
      });
    });
  }
  return result.sort((a, b) => {
    if (a.city_id !== b.city_id) return a.city_id.localeCompare(b.city_id);
    return a.peringkat - b.peringkat;
  });
}
