import { getSql } from '@/lib/db/client';
import { AppError } from '@/lib/http/response';
import { auditReadiness, type ReadinessResult } from './rules';

export interface ReadinessAuditOptions {
  asOf?: string | Date;
  sisa_masa_simpan_hari?: number;
}

interface ProductRow {
  id: string;
  nama_produk: string;
  masa_simpan_hari: number;
}

interface DocumentRow {
  jenis_dokumen: 'bpom' | 'halal' | 'label' | 'uji_kedaluwarsa' | 'bukti_klaim';
  status: 'valid' | 'expired' | 'missing' | 'pending';
  berlaku_sampai: string | null;
}

interface RequirementRow {
  jenis_aturan: string;
  wajib: boolean;
}

/**
 * Audit kesiapan SKU di suatu kota (stateless, tanpa menulis DB).
 * Kontrak: docs/contracts.md §6 `readiness.audit(productId, cityId)`.
 */
export async function audit(
  productId: string,
  cityId: string,
  options: ReadinessAuditOptions = {},
): Promise<ReadinessResult> {
  const sql = getSql();

  const productRows = await sql<ProductRow[]>`
    SELECT id, nama_produk, masa_simpan_hari
    FROM products
    WHERE id = ${productId}
    LIMIT 1
  `;
  const product = productRows[0];
  if (!product) throw new AppError('NOT_FOUND', 'Produk tidak ditemukan.');

  const cityRows = await sql<{ id: string }[]>`
    SELECT id FROM cities WHERE id = ${cityId} LIMIT 1
  `;
  if (!cityRows[0]) throw new AppError('NOT_FOUND', 'Kota tidak ditemukan.');

  const documents = await sql<DocumentRow[]>`
    SELECT jenis_dokumen, status, berlaku_sampai::text AS berlaku_sampai
    FROM product_documents
    WHERE product_id = ${productId}
    ORDER BY jenis_dokumen
  `;
  const requirements = await sql<RequirementRow[]>`
    SELECT jenis_aturan, wajib
    FROM city_requirements
    WHERE city_id = ${cityId}
    ORDER BY jenis_aturan
  `;

  return auditReadiness({
    product: {
      id: product.id,
      nama_produk: product.nama_produk,
      masa_simpan_hari: product.masa_simpan_hari,
    },
    documents: [...documents],
    requirements: [...requirements],
    asOf: options.asOf,
    sisa_masa_simpan_hari: options.sisa_masa_simpan_hari,
  });
}

export const readiness = { audit };
