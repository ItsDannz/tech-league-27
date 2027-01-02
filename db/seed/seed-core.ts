import { createClient } from '@supabase/supabase-js';
import type { ISql, Sql } from 'postgres';
import {
  DEMO_USERS,
  SEED_BRAND,
  SEED_CITIES,
  SEED_CITY_REQUIREMENTS,
  SEED_KNOWLEDGE_SOURCES,
  SEED_LOGISTICS_RATES,
  SEED_PRODUCTS,
  SEED_PRODUCT_DOCUMENTS,
  SEED_RESELLERS,
  type Peran,
} from './data';

interface SeedUserRow {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
}

export interface SeedSummary {
  users: number;
  brand: number;
  cities: number;
  products: number;
  productDocuments: number;
  knowledgeSources: number;
  cityRequirements: number;
  logisticsRates: number;
  resellers: number;
}

async function resolveAuthUsers(): Promise<SeedUserRow[]> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const password = process.env.DEMO_PASSWORD;

  if (!url || !serviceKey || !password) {
    console.warn(
      '[seed] Akun demo dilewati: NEXT_PUBLIC_SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, dan DEMO_PASSWORD belum diset.',
    );
    return [];
  }

  const admin = createClient(url, serviceKey, {
    auth: { autoRefreshToken: false, persistSession: false },
  });

  const existing = new Map<string, { id: string; email?: string | null }>();
  let page = 1;
  while (true) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
    if (error) throw new Error(`Gagal list auth users: ${error.message}`);
    for (const user of data.users) {
      if (user.email) existing.set(user.email.toLowerCase(), user);
    }
    if (data.users.length < 1000) break;
    page += 1;
  }

  const rows: SeedUserRow[] = [];
  for (const demo of DEMO_USERS) {
    let authUser = existing.get(demo.email.toLowerCase());
    if (!authUser) {
      const { data, error } = await admin.auth.admin.createUser({
        email: demo.email,
        password,
        email_confirm: true,
        user_metadata: { nama: demo.nama, peran: demo.peran },
      });
      if (error || !data.user) {
        throw new Error(`Gagal membuat akun demo ${demo.email}: ${error?.message ?? 'user null'}`);
      }
      authUser = data.user;
    }
    rows.push({ id: authUser.id, email: demo.email, nama: demo.nama, peran: demo.peran });
  }
  return rows;
}

async function upsertSeedData(tx: ISql, users: SeedUserRow[]): Promise<SeedSummary> {
  for (const city of SEED_CITIES) {
    await tx`
      INSERT INTO cities (
        id, nama_kota, provinsi, pulau, is_origin,
        skor_permintaan, skor_kompetisi, skor_kekuatan_kanal,
        skor_kepadatan_mitra, skor_keterjangkauan_logistik, catatan
      ) VALUES (
        ${city.id}, ${city.nama_kota}, ${city.provinsi}, ${city.pulau}, ${city.is_origin},
        ${city.skor_permintaan}, ${city.skor_kompetisi}, ${city.skor_kekuatan_kanal},
        ${city.skor_kepadatan_mitra}, ${city.skor_keterjangkauan_logistik}, ${city.catatan}
      )
      ON CONFLICT (id) DO UPDATE SET
        nama_kota = EXCLUDED.nama_kota,
        provinsi = EXCLUDED.provinsi,
        pulau = EXCLUDED.pulau,
        is_origin = EXCLUDED.is_origin,
        skor_permintaan = EXCLUDED.skor_permintaan,
        skor_kompetisi = EXCLUDED.skor_kompetisi,
        skor_kekuatan_kanal = EXCLUDED.skor_kekuatan_kanal,
        skor_kepadatan_mitra = EXCLUDED.skor_kepadatan_mitra,
        skor_keterjangkauan_logistik = EXCLUDED.skor_keterjangkauan_logistik,
        catatan = EXCLUDED.catatan
    `;
  }

  await tx`
    INSERT INTO brands (
      id, kota_asal_id, nama_brand, target_margin_brand_bps,
      margin_reseller_min_bps, margin_reseller_max_bps, catatan
    ) VALUES (
      ${SEED_BRAND.id}, ${SEED_BRAND.kota_asal_id}, ${SEED_BRAND.nama_brand},
      ${SEED_BRAND.target_margin_brand_bps}, ${SEED_BRAND.margin_reseller_min_bps},
      ${SEED_BRAND.margin_reseller_max_bps}, ${SEED_BRAND.catatan}
    )
    ON CONFLICT (id) DO UPDATE SET
      kota_asal_id = EXCLUDED.kota_asal_id,
      nama_brand = EXCLUDED.nama_brand,
      target_margin_brand_bps = EXCLUDED.target_margin_brand_bps,
      margin_reseller_min_bps = EXCLUDED.margin_reseller_min_bps,
      margin_reseller_max_bps = EXCLUDED.margin_reseller_max_bps,
      catatan = EXCLUDED.catatan
  `;

  for (const product of SEED_PRODUCTS) {
    await tx`
      INSERT INTO products (
        id, brand_id, sku, nama_produk, kategori, hpp, packaging_cost,
        berat_gram, masa_simpan_hari, stok, teks_klaim
      ) VALUES (
        ${product.id}, ${product.brand_id}, ${product.sku}, ${product.nama_produk},
        ${product.kategori}, ${product.hpp}, ${product.packaging_cost},
        ${product.berat_gram}, ${product.masa_simpan_hari}, ${product.stok}, ${product.teks_klaim}
      )
      ON CONFLICT (id) DO UPDATE SET
        brand_id = EXCLUDED.brand_id,
        sku = EXCLUDED.sku,
        nama_produk = EXCLUDED.nama_produk,
        kategori = EXCLUDED.kategori,
        hpp = EXCLUDED.hpp,
        packaging_cost = EXCLUDED.packaging_cost,
        berat_gram = EXCLUDED.berat_gram,
        masa_simpan_hari = EXCLUDED.masa_simpan_hari,
        stok = EXCLUDED.stok,
        teks_klaim = EXCLUDED.teks_klaim
    `;
  }

  for (const doc of SEED_PRODUCT_DOCUMENTS) {
    await tx`
      INSERT INTO product_documents (
        id, product_id, jenis_dokumen, status, nomor_dokumen_mock, berlaku_sampai, catatan
      ) VALUES (
        ${doc.id}, ${doc.product_id}, ${doc.jenis_dokumen}, ${doc.status},
        ${doc.nomor_dokumen_mock}, ${doc.berlaku_sampai}, ${doc.catatan}
      )
      ON CONFLICT (id) DO UPDATE SET
        product_id = EXCLUDED.product_id,
        jenis_dokumen = EXCLUDED.jenis_dokumen,
        status = EXCLUDED.status,
        nomor_dokumen_mock = EXCLUDED.nomor_dokumen_mock,
        berlaku_sampai = EXCLUDED.berlaku_sampai,
        catatan = EXCLUDED.catatan
    `;
  }

  for (const source of SEED_KNOWLEDGE_SOURCES) {
    await tx`
      INSERT INTO knowledge_sources (
        id, topik, judul, ringkasan_aturan, tipe_sumber, versi, catatan
      ) VALUES (
        ${source.id}, ${source.topik}, ${source.judul}, ${source.ringkasan_aturan},
        ${source.tipe_sumber}, ${source.versi}, ${source.catatan}
      )
      ON CONFLICT (id) DO UPDATE SET
        topik = EXCLUDED.topik,
        judul = EXCLUDED.judul,
        ringkasan_aturan = EXCLUDED.ringkasan_aturan,
        tipe_sumber = EXCLUDED.tipe_sumber,
        versi = EXCLUDED.versi,
        catatan = EXCLUDED.catatan
    `;
  }

  for (const req of SEED_CITY_REQUIREMENTS) {
    await tx`
      INSERT INTO city_requirements (
        id, city_id, knowledge_source_id, jenis_aturan, deskripsi, wajib, catatan
      ) VALUES (
        ${req.id}, ${req.city_id}, ${req.knowledge_source_id},
        ${req.jenis_aturan}, ${req.deskripsi}, ${req.wajib}, ${req.catatan}
      )
      ON CONFLICT (id) DO UPDATE SET
        city_id = EXCLUDED.city_id,
        knowledge_source_id = EXCLUDED.knowledge_source_id,
        jenis_aturan = EXCLUDED.jenis_aturan,
        deskripsi = EXCLUDED.deskripsi,
        wajib = EXCLUDED.wajib,
        catatan = EXCLUDED.catatan
    `;
  }

  for (const rate of SEED_LOGISTICS_RATES) {
    await tx`
      INSERT INTO logistics_rates (
        id, origin_city_id, destination_city_id, versi_tarif, tarif_per_kg,
        minimum_charge, asuransi_bps, handling_fee, lead_time_hari, aktif, label_sumber
      ) VALUES (
        ${rate.id}, ${rate.origin_city_id}, ${rate.destination_city_id}, ${rate.versi_tarif},
        ${rate.tarif_per_kg}, ${rate.minimum_charge}, ${rate.asuransi_bps}, ${rate.handling_fee},
        ${rate.lead_time_hari}, ${rate.aktif}, ${rate.label_sumber}
      )
      ON CONFLICT (id) DO UPDATE SET
        origin_city_id = EXCLUDED.origin_city_id,
        destination_city_id = EXCLUDED.destination_city_id,
        versi_tarif = EXCLUDED.versi_tarif,
        tarif_per_kg = EXCLUDED.tarif_per_kg,
        minimum_charge = EXCLUDED.minimum_charge,
        asuransi_bps = EXCLUDED.asuransi_bps,
        handling_fee = EXCLUDED.handling_fee,
        lead_time_hari = EXCLUDED.lead_time_hari,
        aktif = EXCLUDED.aktif,
        label_sumber = EXCLUDED.label_sumber
    `;
  }

  for (const reseller of SEED_RESELLERS) {
    await tx`
      INSERT INTO resellers (
        id, city_id, nama_reseller, tipe, kapasitas_unit_per_bulan,
        rekam_jejak, ketersediaan_gudang, termin_pembayaran_hari,
        responsivitas, kontak_mock, status
      ) VALUES (
        ${reseller.id}, ${reseller.city_id}, ${reseller.nama_reseller}, ${reseller.tipe},
        ${reseller.kapasitas_unit_per_bulan}, ${reseller.rekam_jejak},
        ${reseller.ketersediaan_gudang}, ${reseller.termin_pembayaran_hari},
        ${reseller.responsivitas}, ${reseller.kontak_mock}, ${reseller.status}
      )
      ON CONFLICT (id) DO UPDATE SET
        city_id = EXCLUDED.city_id,
        nama_reseller = EXCLUDED.nama_reseller,
        tipe = EXCLUDED.tipe,
        kapasitas_unit_per_bulan = EXCLUDED.kapasitas_unit_per_bulan,
        rekam_jejak = EXCLUDED.rekam_jejak,
        ketersediaan_gudang = EXCLUDED.ketersediaan_gudang,
        termin_pembayaran_hari = EXCLUDED.termin_pembayaran_hari,
        responsivitas = EXCLUDED.responsivitas,
        kontak_mock = EXCLUDED.kontak_mock,
        status = EXCLUDED.status
    `;
  }

  for (const user of users) {
    await tx`
      INSERT INTO users (id, email, nama, peran)
      VALUES (${user.id}, ${user.email}, ${user.nama}, ${user.peran})
      ON CONFLICT (id) DO UPDATE SET
        email = EXCLUDED.email,
        nama = EXCLUDED.nama,
        peran = EXCLUDED.peran
    `;
  }

  return {
    users: users.length,
    brand: 1,
    cities: SEED_CITIES.length,
    products: SEED_PRODUCTS.length,
    productDocuments: SEED_PRODUCT_DOCUMENTS.length,
    knowledgeSources: SEED_KNOWLEDGE_SOURCES.length,
    cityRequirements: SEED_CITY_REQUIREMENTS.length,
    logisticsRates: SEED_LOGISTICS_RATES.length,
    resellers: SEED_RESELLERS.length,
  };
}

export async function seedDatabase(sql: Sql): Promise<SeedSummary> {
  const users = await resolveAuthUsers();
  return sql.begin(async (tx) => upsertSeedData(tx, users)) as Promise<SeedSummary>;
}

const DOMAIN_TABLES = [
  'sell_through',
  'outbox_messages',
  'launch_kits',
  'stock_allocations',
  'reseller_scores',
  'city_scores',
  'pricing_scenarios',
  'readiness_audits',
  'reseller_terms',
  'audit_logs',
  'approvals',
  'launch_plans',
  'resellers',
  'logistics_rates',
  'city_requirements',
  'knowledge_sources',
  'product_documents',
  'products',
  'brands',
  'cities',
  'users',
] as const;

export async function resetDatabase(sql: Sql): Promise<SeedSummary> {
  const users = await resolveAuthUsers();
  return sql.begin(async (tx) => {
    await tx.unsafe(`TRUNCATE TABLE ${DOMAIN_TABLES.join(', ')} RESTART IDENTITY CASCADE`);
    return upsertSeedData(tx, users);
  }) as Promise<SeedSummary>;
}
