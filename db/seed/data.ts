/**
 * Dataset seed kanonik Lintasara Nasional (sintetis, 100% mock).
 * Kontrak: docs/contracts.md §9 dan docs/backend-plan.md §2/§5.
 * Semua UUID data domain bersifat tetap; jangan diubah tanpa memperbarui kontrak & test.
 */

export type Peran = 'owner' | 'admin' | 'viewer';

export interface SeedDemoUser {
  email: string;
  nama: string;
  peran: Peran;
}

export interface SeedCity {
  id: string;
  nama_kota: string;
  provinsi: string;
  pulau: string;
  is_origin: boolean;
  skor_permintaan: number;
  skor_kompetisi: number;
  skor_kekuatan_kanal: number;
  skor_kepadatan_mitra: number;
  skor_keterjangkauan_logistik: number;
  catatan: string;
}

export interface SeedBrand {
  id: string;
  kota_asal_id: string;
  nama_brand: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
  catatan: string;
}

export interface SeedProduct {
  id: string;
  brand_id: string;
  sku: string;
  nama_produk: string;
  kategori: string;
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
  masa_simpan_hari: number;
  stok: number;
  teks_klaim: string;
}

export type JenisDokumen = 'bpom' | 'halal' | 'label' | 'uji_kedaluwarsa' | 'bukti_klaim';
export type StatusDokumen = 'valid' | 'expired' | 'missing' | 'pending';

export interface SeedProductDocument {
  id: string;
  product_id: string;
  jenis_dokumen: JenisDokumen;
  status: StatusDokumen;
  nomor_dokumen_mock: string;
  berlaku_sampai: string; // ISO date (YYYY-MM-DD)
  catatan: string;
}

export interface SeedKnowledgeSource {
  id: string;
  topik: string;
  judul: string;
  ringkasan_aturan: string;
  tipe_sumber: string;
  versi: number;
  catatan: string;
}

export interface SeedCityRequirement {
  id: string;
  city_id: string;
  knowledge_source_id: string;
  jenis_aturan: string;
  deskripsi: string;
  wajib: boolean;
  catatan: string;
}

export interface SeedLogisticsRate {
  id: string;
  origin_city_id: string;
  destination_city_id: string;
  versi_tarif: number;
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
  lead_time_hari: number;
  aktif: boolean;
  label_sumber: 'synthetic';
}

export interface SeedReseller {
  id: string;
  city_id: string;
  nama_reseller: string;
  tipe: string;
  kapasitas_unit_per_bulan: number;
  rekam_jejak: number;
  ketersediaan_gudang: number;
  termin_pembayaran_hari: number;
  responsivitas: number;
  kontak_mock: string;
  status: string;
}

/** Akun demo; id publik.users mengikuti auth.users (Supabase Auth). */
export const DEMO_USERS: readonly SeedDemoUser[] = [
  { email: 'demo-owner@example.test', nama: 'Budi Pemilik (Demo)', peran: 'owner' },
  { email: 'demo-admin@example.test', nama: 'Sari Admin (Demo)', peran: 'admin' },
  { email: 'demo-viewer@example.test', nama: 'Dimas Viewer (Demo)', peran: 'viewer' },
] as const;

export const SEED_CITY_IDS = {
  bandung: '30000000-0000-4000-8000-000000000001',
  surabaya: '30000000-0000-4000-8000-000000000002',
  medan: '30000000-0000-4000-8000-000000000003',
  makassar: '30000000-0000-4000-8000-000000000004',
} as const;

export const SEED_BRAND_ID = '20000000-0000-4000-8000-000000000001';

export const SEED_PRODUCT_IDS = {
  robusta: '40000000-0000-4000-8000-000000000001',
  arabika: '40000000-0000-4000-8000-000000000002',
  tehRempah: '40000000-0000-4000-8000-000000000003',
} as const;

export const SEED_KNOWLEDGE_SOURCE_IDS = {
  izinEdarLabel: '60000000-0000-4000-8000-000000000001',
  sertifikasiHalal: '60000000-0000-4000-8000-000000000002',
  masaSimpan: '60000000-0000-4000-8000-000000000003',
} as const;

export const SEED_CITIES: readonly SeedCity[] = [
  {
    id: SEED_CITY_IDS.bandung,
    nama_kota: 'Bandung',
    provinsi: 'Jawa Barat',
    pulau: 'Jawa',
    is_origin: true,
    skor_permintaan: 90,
    skor_kompetisi: 60,
    skor_kekuatan_kanal: 85,
    skor_kepadatan_mitra: 80,
    skor_keterjangkauan_logistik: 95,
    catatan: 'Kota asal brand (data sintetis).',
  },
  {
    id: SEED_CITY_IDS.surabaya,
    nama_kota: 'Surabaya',
    provinsi: 'Jawa Timur',
    pulau: 'Jawa',
    is_origin: false,
    skor_permintaan: 86,
    skor_kompetisi: 68,
    skor_kekuatan_kanal: 80,
    skor_kepadatan_mitra: 72,
    skor_keterjangkauan_logistik: 90,
    catatan: 'Kota tujuan gelombang 1 (data sintetis).',
  },
  {
    id: SEED_CITY_IDS.medan,
    nama_kota: 'Medan',
    provinsi: 'Sumatera Utara',
    pulau: 'Sumatera',
    is_origin: false,
    skor_permintaan: 78,
    skor_kompetisi: 70,
    skor_kekuatan_kanal: 66,
    skor_kepadatan_mitra: 62,
    skor_keterjangkauan_logistik: 56,
    catatan: 'Kota tujuan gelombang 1 (data sintetis).',
  },
  {
    id: SEED_CITY_IDS.makassar,
    nama_kota: 'Makassar',
    provinsi: 'Sulawesi Selatan',
    pulau: 'Sulawesi',
    is_origin: false,
    skor_permintaan: 80,
    skor_kompetisi: 72,
    skor_kekuatan_kanal: 68,
    skor_kepadatan_mitra: 64,
    skor_keterjangkauan_logistik: 50,
    catatan: 'Kota tujuan gelombang 1; dipakai skenario kenaikan ongkir +35% (data sintetis).',
  },
] as const;

export const SEED_BRAND: SeedBrand = {
  id: SEED_BRAND_ID,
  kota_asal_id: SEED_CITY_IDS.bandung,
  nama_brand: 'Kopi Lintas Rasa (Sintetis)',
  target_margin_brand_bps: 2000,
  margin_reseller_min_bps: 1500,
  margin_reseller_max_bps: 2000,
  catatan: 'Brand fiktif untuk demo; target margin brand 20%, rentang margin reseller 15–20%.',
};

export const SEED_PRODUCTS: readonly SeedProduct[] = [
  {
    id: SEED_PRODUCT_IDS.robusta,
    brand_id: SEED_BRAND_ID,
    sku: 'SKU-001',
    nama_produk: 'Kopi Robusta Sintetis 200g',
    kategori: 'kopi',
    hpp: 18000,
    packaging_cost: 2500,
    berat_gram: 220,
    masa_simpan_hari: 365,
    stok: 600,
    teks_klaim: '100% robusta sintetis, sangrai sedang.',
  },
  {
    id: SEED_PRODUCT_IDS.arabika,
    brand_id: SEED_BRAND_ID,
    sku: 'SKU-002',
    nama_produk: 'Kopi Arabika Sintetis 200g',
    kategori: 'kopi',
    hpp: 26000,
    packaging_cost: 3000,
    berat_gram: 220,
    masa_simpan_hari: 365,
    stok: 480,
    teks_klaim: 'Single origin sintetis, profil rasa buah.',
  },
  {
    id: SEED_PRODUCT_IDS.tehRempah,
    brand_id: SEED_BRAND_ID,
    sku: 'SKU-003',
    nama_produk: 'Teh Rempah Sintetis 150g',
    kategori: 'teh',
    hpp: 14000,
    packaging_cost: 2200,
    berat_gram: 170,
    masa_simpan_hari: 540,
    stok: 720,
    teks_klaim: 'Racikan rempah sintetis tanpa pengawet.',
  },
] as const;

const DOC_TEMPLATE: ReadonlyArray<{
  code: string;
  jenis: JenisDokumen;
  prefix: string;
  berlakuSampai: string;
}> = [
  { code: '01', jenis: 'bpom', prefix: 'BPOM-MOCK', berlakuSampai: '2028-12-31' },
  { code: '02', jenis: 'halal', prefix: 'HALAL-MOCK', berlakuSampai: '2028-12-31' },
  { code: '03', jenis: 'label', prefix: 'LABEL-MOCK', berlakuSampai: '2028-12-31' },
  { code: '04', jenis: 'uji_kedaluwarsa', prefix: 'UJI-EXP-MOCK', berlakuSampai: '2027-12-31' },
  { code: '05', jenis: 'bukti_klaim', prefix: 'KLAIM-MOCK', berlakuSampai: '2028-12-31' },
];

/** 15 dokumen (3 produk × 5 jenis), semuanya valid agar 3 SKU layak di semua kota. */
export const SEED_PRODUCT_DOCUMENTS: readonly SeedProductDocument[] = SEED_PRODUCTS.flatMap((product, pIdx) => {
  const productCode = `00${pIdx + 1}`;
  return DOC_TEMPLATE.map((doc, dIdx) => ({
    id: `50000000-0000-4000-8000-${String((pIdx * 5 + dIdx + 1)).padStart(12, '0')}`,
    product_id: product.id,
    jenis_dokumen: doc.jenis,
    status: 'valid' as const,
    nomor_dokumen_mock: `${doc.prefix}-${productCode}-001`,
    berlaku_sampai: doc.berlakuSampai,
    catatan: `Dokumen mock sintetis untuk ${product.sku}.`,
  }));
});

export const SEED_KNOWLEDGE_SOURCES: readonly SeedKnowledgeSource[] = [
  {
    id: SEED_KNOWLEDGE_SOURCE_IDS.izinEdarLabel,
    topik: 'izin_edar_label',
    judul: 'Checklist Izin Edar & Label (Sintetis)',
    ringkasan_aturan: 'Produk wajib memiliki dokumen izin edar (BPOM) valid dan label lengkap sebelum ekspansi.',
    tipe_sumber: 'regulasi_mock',
    versi: 1,
    catatan: 'Aturan sintetis untuk demo; bukan referensi regulasi nyata.',
  },
  {
    id: SEED_KNOWLEDGE_SOURCE_IDS.sertifikasiHalal,
    topik: 'sertifikasi_halal',
    judul: 'Checklist Sertifikasi Halal (Sintetis)',
    ringkasan_aturan: 'Kota dengan persyaratan halal mewajibkan dokumen halal berstatus valid.',
    tipe_sumber: 'regulasi_mock',
    versi: 1,
    catatan: 'Aturan sintetis untuk demo.',
  },
  {
    id: SEED_KNOWLEDGE_SOURCE_IDS.masaSimpan,
    topik: 'masa_simpan',
    judul: 'Checklist Masa Simpan & Kedaluwarsa (Sintetis)',
    ringkasan_aturan: 'Sisa masa simpan minimal 60% dari masa simpan total atau 180 hari; dokumen tidak boleh kedaluwarsa.',
    tipe_sumber: 'regulasi_mock',
    versi: 1,
    catatan: 'Aturan sintetis untuk demo.',
  },
] as const;

export const SEED_CITY_REQUIREMENTS: readonly SeedCityRequirement[] = [
  {
    id: '70000000-0000-4000-8000-000000000001',
    city_id: SEED_CITY_IDS.surabaya,
    knowledge_source_id: SEED_KNOWLEDGE_SOURCE_IDS.izinEdarLabel,
    jenis_aturan: 'wajib_bpom',
    deskripsi: 'Produk yang dijual di Surabaya wajib memiliki dokumen BPOM valid.',
    wajib: true,
    catatan: 'Sintetis.',
  },
  {
    id: '70000000-0000-4000-8000-000000000002',
    city_id: SEED_CITY_IDS.medan,
    knowledge_source_id: SEED_KNOWLEDGE_SOURCE_IDS.izinEdarLabel,
    jenis_aturan: 'wajib_bpom',
    deskripsi: 'Produk yang dijual di Medan wajib memiliki dokumen BPOM valid.',
    wajib: true,
    catatan: 'Sintetis.',
  },
  {
    id: '70000000-0000-4000-8000-000000000003',
    city_id: SEED_CITY_IDS.medan,
    knowledge_source_id: SEED_KNOWLEDGE_SOURCE_IDS.sertifikasiHalal,
    jenis_aturan: 'wajib_halal',
    deskripsi: 'Produk yang dijual di Medan wajib memiliki dokumen halal valid.',
    wajib: true,
    catatan: 'Sintetis.',
  },
  {
    id: '70000000-0000-4000-8000-000000000004',
    city_id: SEED_CITY_IDS.makassar,
    knowledge_source_id: SEED_KNOWLEDGE_SOURCE_IDS.sertifikasiHalal,
    jenis_aturan: 'wajib_halal',
    deskripsi: 'Produk yang dijual di Makassar wajib memiliki dokumen halal valid.',
    wajib: true,
    catatan: 'Sintetis.',
  },
  {
    id: '70000000-0000-4000-8000-000000000005',
    city_id: SEED_CITY_IDS.makassar,
    knowledge_source_id: SEED_KNOWLEDGE_SOURCE_IDS.izinEdarLabel,
    jenis_aturan: 'wajib_label',
    deskripsi: 'Produk yang dijual di Makassar wajib memiliki label lengkap.',
    wajib: true,
    catatan: 'Sintetis.',
  },
] as const;

export const SEED_LOGISTICS_RATES: readonly SeedLogisticsRate[] = [
  {
    id: '80000000-0000-4000-8000-000000000001',
    origin_city_id: SEED_CITY_IDS.bandung,
    destination_city_id: SEED_CITY_IDS.surabaya,
    versi_tarif: 1,
    tarif_per_kg: 18000,
    minimum_charge: 7000,
    asuransi_bps: 50,
    handling_fee: 1000,
    lead_time_hari: 2,
    aktif: true,
    label_sumber: 'synthetic',
  },
  {
    id: '80000000-0000-4000-8000-000000000002',
    origin_city_id: SEED_CITY_IDS.bandung,
    destination_city_id: SEED_CITY_IDS.medan,
    versi_tarif: 1,
    tarif_per_kg: 26000,
    minimum_charge: 12000,
    asuransi_bps: 75,
    handling_fee: 1500,
    lead_time_hari: 4,
    aktif: true,
    label_sumber: 'synthetic',
  },
  {
    id: '80000000-0000-4000-8000-000000000003',
    origin_city_id: SEED_CITY_IDS.bandung,
    destination_city_id: SEED_CITY_IDS.makassar,
    versi_tarif: 1,
    tarif_per_kg: 30000,
    minimum_charge: 14000,
    asuransi_bps: 100,
    handling_fee: 2000,
    lead_time_hari: 5,
    aktif: true,
    label_sumber: 'synthetic',
  },
] as const;

/** 12 reseller: 4 per kota tujuan (Surabaya, Medan, Makassar). */
export const SEED_RESELLERS: readonly SeedReseller[] = [
  {
    id: '90000000-0000-4000-8000-000000000001',
    city_id: SEED_CITY_IDS.surabaya,
    nama_reseller: 'Toko Oleh-Oleh Sintetis Surabaya',
    tipe: 'toko_oleh_oleh',
    kapasitas_unit_per_bulan: 140,
    rekam_jejak: 82,
    ketersediaan_gudang: 80,
    termin_pembayaran_hari: 30,
    responsivitas: 85,
    kontak_mock: 'mitra-sby-01@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000002',
    city_id: SEED_CITY_IDS.surabaya,
    nama_reseller: 'Koperasi Mitra Sintetis Surabaya',
    tipe: 'koperasi',
    kapasitas_unit_per_bulan: 110,
    rekam_jejak: 75,
    ketersediaan_gudang: 70,
    termin_pembayaran_hari: 21,
    responsivitas: 78,
    kontak_mock: 'mitra-sby-02@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000003',
    city_id: SEED_CITY_IDS.surabaya,
    nama_reseller: 'Distributor Sintetis Jawa Timur',
    tipe: 'distributor',
    kapasitas_unit_per_bulan: 90,
    rekam_jejak: 68,
    ketersediaan_gudang: 60,
    termin_pembayaran_hari: 14,
    responsivitas: 65,
    kontak_mock: 'mitra-sby-03@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000004',
    city_id: SEED_CITY_IDS.surabaya,
    nama_reseller: 'Warung Mitra Sintetis Sidoarjo',
    tipe: 'warung',
    kapasitas_unit_per_bulan: 70,
    rekam_jejak: 55,
    ketersediaan_gudang: 45,
    termin_pembayaran_hari: 7,
    responsivitas: 52,
    kontak_mock: 'mitra-sby-04@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000005',
    city_id: SEED_CITY_IDS.medan,
    nama_reseller: 'Toko Oleh-Oleh Sintetis Medan',
    tipe: 'toko_oleh_oleh',
    kapasitas_unit_per_bulan: 120,
    rekam_jejak: 78,
    ketersediaan_gudang: 74,
    termin_pembayaran_hari: 30,
    responsivitas: 80,
    kontak_mock: 'mitra-mdn-01@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000006',
    city_id: SEED_CITY_IDS.medan,
    nama_reseller: 'Koperasi Mitra Sintetis Medan',
    tipe: 'koperasi',
    kapasitas_unit_per_bulan: 100,
    rekam_jejak: 70,
    ketersediaan_gudang: 65,
    termin_pembayaran_hari: 21,
    responsivitas: 72,
    kontak_mock: 'mitra-mdn-02@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000007',
    city_id: SEED_CITY_IDS.medan,
    nama_reseller: 'Distributor Sintetis Sumatera Utara',
    tipe: 'distributor',
    kapasitas_unit_per_bulan: 80,
    rekam_jejak: 62,
    ketersediaan_gudang: 58,
    termin_pembayaran_hari: 14,
    responsivitas: 60,
    kontak_mock: 'mitra-mdn-03@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000008',
    city_id: SEED_CITY_IDS.medan,
    nama_reseller: 'Warung Mitra Sintetis Binjai',
    tipe: 'warung',
    kapasitas_unit_per_bulan: 60,
    rekam_jejak: 50,
    ketersediaan_gudang: 42,
    termin_pembayaran_hari: 7,
    responsivitas: 48,
    kontak_mock: 'mitra-mdn-04@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000009',
    city_id: SEED_CITY_IDS.makassar,
    nama_reseller: 'Toko Oleh-Oleh Sintetis Makassar',
    tipe: 'toko_oleh_oleh',
    kapasitas_unit_per_bulan: 130,
    rekam_jejak: 80,
    ketersediaan_gudang: 76,
    termin_pembayaran_hari: 30,
    responsivitas: 82,
    kontak_mock: 'mitra-mks-01@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000010',
    city_id: SEED_CITY_IDS.makassar,
    nama_reseller: 'Koperasi Mitra Sintetis Makassar',
    tipe: 'koperasi',
    kapasitas_unit_per_bulan: 95,
    rekam_jejak: 72,
    ketersediaan_gudang: 68,
    termin_pembayaran_hari: 21,
    responsivitas: 75,
    kontak_mock: 'mitra-mks-02@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000011',
    city_id: SEED_CITY_IDS.makassar,
    nama_reseller: 'Distributor Sintetis Sulawesi Selatan',
    tipe: 'distributor',
    kapasitas_unit_per_bulan: 85,
    rekam_jejak: 64,
    ketersediaan_gudang: 56,
    termin_pembayaran_hari: 14,
    responsivitas: 62,
    kontak_mock: 'mitra-mks-03@example.test',
    status: 'calon',
  },
  {
    id: '90000000-0000-4000-8000-000000000012',
    city_id: SEED_CITY_IDS.makassar,
    nama_reseller: 'Warung Mitra Sintetis Gowa',
    tipe: 'warung',
    kapasitas_unit_per_bulan: 65,
    rekam_jejak: 52,
    ketersediaan_gudang: 44,
    termin_pembayaran_hari: 7,
    responsivitas: 50,
    kontak_mock: 'mitra-mks-04@example.test',
    status: 'calon',
  },
] as const;

/** Konstanta simulasi default (bukan tabel); dipakai pricing engine bila tidak di-override. */
export const SEED_PRICING_DEFAULTS = {
  fulfillmentFeePerUnit: 1500,
  targetResellerBps: 1750,
  safetyStockPct: 20,
  safetyStockMinUnit: 30,
  recommendedResellerThreshold: 60,
  maxRecommendedResellersPerCity: 2,
  minAllocationPerResellerSku: 12,
} as const;

export const SEED_DATASET = {
  users: DEMO_USERS,
  brand: SEED_BRAND,
  cities: SEED_CITIES,
  products: SEED_PRODUCTS,
  productDocuments: SEED_PRODUCT_DOCUMENTS,
  knowledgeSources: SEED_KNOWLEDGE_SOURCES,
  cityRequirements: SEED_CITY_REQUIREMENTS,
  logisticsRates: SEED_LOGISTICS_RATES,
  resellers: SEED_RESELLERS,
  pricingDefaults: SEED_PRICING_DEFAULTS,
} as const;
