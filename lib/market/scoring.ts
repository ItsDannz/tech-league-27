export interface CityScoreInput {
  id?: string;
  nama_kota?: string;
  skor_permintaan: number;
  skor_kompetisi: number;
  skor_kekuatan_kanal: number;
  skor_kepadatan_mitra: number;
  skor_keterjangkauan_logistik: number;
}

export interface CityScoreFactor {
  permintaan: number;
  kompetisi_terbalik: number;
  kekuatan_kanal: number;
  kepadatan_mitra: number;
  keterjangkauan_logistik: number;
}

export interface CityScoreResult {
  city_id?: string;
  nama_kota?: string;
  skor_total: number;
  rincian_faktor: CityScoreFactor;
  alasan: string;
}

const WEIGHTS = {
  permintaan: 0.3,
  kompetisi_terbalik: 0.2,
  kekuatan_kanal: 0.2,
  kepadatan_mitra: 0.15,
  keterjangkauan_logistik: 0.15,
} as const;

export function scoreCity(city: CityScoreInput): CityScoreResult {
  const factors: CityScoreFactor = {
    permintaan: city.skor_permintaan,
    kompetisi_terbalik: 100 - city.skor_kompetisi,
    kekuatan_kanal: city.skor_kekuatan_kanal,
    kepadatan_mitra: city.skor_kepadatan_mitra,
    keterjangkauan_logistik: city.skor_keterjangkauan_logistik,
  };
  const raw =
    factors.permintaan * WEIGHTS.permintaan +
    factors.kompetisi_terbalik * WEIGHTS.kompetisi_terbalik +
    factors.kekuatan_kanal * WEIGHTS.kekuatan_kanal +
    factors.kepadatan_mitra * WEIGHTS.kepadatan_mitra +
    factors.keterjangkauan_logistik * WEIGHTS.keterjangkauan_logistik;
  const skorTotal = Math.round(raw * 100) / 100;
  const alasan = `Permintaan ${factors.permintaan}, kompetisi terbalik ${factors.kompetisi_terbalik}, kanal ${factors.kekuatan_kanal}, mitra ${factors.kepadatan_mitra}, logistik ${factors.keterjangkauan_logistik}.`;

  return {
    city_id: city.id,
    nama_kota: city.nama_kota,
    skor_total: skorTotal,
    rincian_faktor: factors,
    alasan,
  };
}

export function scoreCities(cities: CityScoreInput[]): CityScoreResult[] {
  return cities
    .map((city) => scoreCity(city))
    .sort((a, b) => {
      if (b.skor_total !== a.skor_total) return b.skor_total - a.skor_total;
      return (a.nama_kota ?? a.city_id ?? '').localeCompare(b.nama_kota ?? b.city_id ?? '');
    });
}
