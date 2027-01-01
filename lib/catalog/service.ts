import { getSql } from '@/lib/db/client';
import type { SessionUser } from '@/lib/auth/session';

export interface BrandDto {
  id: string;
  kota_asal_id: string;
  nama_brand: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
  catatan: string | null;
}

export interface CityDto {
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
  catatan: string | null;
}

export interface ProductDocumentDto {
  id: string;
  product_id: string;
  jenis_dokumen: 'bpom' | 'halal' | 'label' | 'uji_kedaluwarsa' | 'bukti_klaim';
  status: 'valid' | 'expired' | 'missing' | 'pending';
  nomor_dokumen_mock: string | null;
  berlaku_sampai: string | null;
  catatan: string | null;
}

export interface ProductWithDocumentsDto {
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
  teks_klaim: string | null;
  documents: ProductDocumentDto[];
}

export interface ResellerDto {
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

function assertActor(actor: SessionUser): void {
  if (!actor?.id || !actor.peran) {
    throw new Error('Actor tidak valid.');
  }
}

export async function getBrand(actor: SessionUser): Promise<BrandDto> {
  assertActor(actor);
  const sql = getSql();
  const rows = await sql<BrandDto[]>`
    SELECT id, kota_asal_id, nama_brand, target_margin_brand_bps,
           margin_reseller_min_bps, margin_reseller_max_bps, catatan
    FROM brands
    ORDER BY id
    LIMIT 1
  `;
  const brand = rows[0];
  if (!brand) {
    throw new Error('Data brand belum di-seed.');
  }
  return brand;
}

export async function getCities(actor: SessionUser): Promise<CityDto[]> {
  assertActor(actor);
  const sql = getSql();
  const rows = await sql<CityDto[]>`
    SELECT id, nama_kota, provinsi, pulau, is_origin,
           skor_permintaan, skor_kompetisi, skor_kekuatan_kanal,
           skor_kepadatan_mitra, skor_keterjangkauan_logistik, catatan
    FROM cities
    ORDER BY is_origin DESC, nama_kota ASC
  `;
  return [...rows];
}

export async function getProducts(actor: SessionUser): Promise<ProductWithDocumentsDto[]> {
  assertActor(actor);
  const sql = getSql();
  const products = await sql<Omit<ProductWithDocumentsDto, 'documents'>[]>`
    SELECT id, brand_id, sku, nama_produk, kategori, hpp, packaging_cost,
           berat_gram, masa_simpan_hari, stok, teks_klaim
    FROM products
    ORDER BY sku ASC
  `;
  const documents = await sql<ProductDocumentDto[]>`
    SELECT id, product_id, jenis_dokumen, status, nomor_dokumen_mock,
           berlaku_sampai::text AS berlaku_sampai, catatan
    FROM product_documents
    ORDER BY product_id, jenis_dokumen
  `;
  const docsByProduct = new Map<string, ProductDocumentDto[]>();
  for (const doc of documents) {
    const list = docsByProduct.get(doc.product_id) ?? [];
    list.push(doc);
    docsByProduct.set(doc.product_id, list);
  }
  return [...products].map((product) => ({
    ...product,
    documents: docsByProduct.get(product.id) ?? [],
  }));
}

export async function getResellers(actor: SessionUser): Promise<ResellerDto[]> {
  assertActor(actor);
  const sql = getSql();
  const rows = await sql<ResellerDto[]>`
    SELECT id, city_id, nama_reseller, tipe, kapasitas_unit_per_bulan,
           rekam_jejak, ketersediaan_gudang, termin_pembayaran_hari,
           responsivitas, kontak_mock, status
    FROM resellers
    ORDER BY city_id, id
  `;
  return [...rows];
}
