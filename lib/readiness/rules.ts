export type JenisDokumen = 'bpom' | 'halal' | 'label' | 'uji_kedaluwarsa' | 'bukti_klaim';
export type StatusDokumen = 'valid' | 'expired' | 'missing' | 'pending';
export type ReadinessLevel = 'blocked' | 'warning';

export interface ReadinessProduct {
  id: string;
  nama_produk: string;
  masa_simpan_hari: number;
}

export interface ReadinessDocument {
  jenis_dokumen: JenisDokumen;
  status: StatusDokumen;
  berlaku_sampai?: string | null;
}

export interface ReadinessRequirement {
  jenis_aturan: string;
  wajib: boolean;
}

export interface ReadinessInput {
  product: ReadinessProduct;
  documents: ReadinessDocument[];
  requirements?: ReadinessRequirement[];
  asOf?: string | Date;
  sisa_masa_simpan_hari?: number;
}

export interface ReadinessFinding {
  jenis: string;
  level: ReadinessLevel;
  alasan: string;
}

export interface ReadinessResult {
  lolos: boolean;
  temuan: ReadinessFinding[];
  ringkasan: string;
}

const BASE_REQUIRED: JenisDokumen[] = ['bpom', 'label', 'uji_kedaluwarsa', 'bukti_klaim'];

function toDate(value: string | Date): Date {
  return value instanceof Date ? value : new Date(`${value}T00:00:00.000Z`);
}

export function auditReadiness(input: ReadinessInput): ReadinessResult {
  const findings: ReadinessFinding[] = [];
  const required = new Set<JenisDokumen>(BASE_REQUIRED);
  for (const req of input.requirements ?? []) {
    if (!req.wajib) continue;
    if (req.jenis_aturan === 'wajib_bpom') required.add('bpom');
    if (req.jenis_aturan === 'wajib_halal') required.add('halal');
    if (req.jenis_aturan === 'wajib_label') required.add('label');
    if (req.jenis_aturan === 'wajib_uji_kedaluwarsa') required.add('uji_kedaluwarsa');
    if (req.jenis_aturan === 'wajib_bukti_klaim') required.add('bukti_klaim');
  }

  const asOf = input.asOf ? toDate(input.asOf) : new Date();
  const docsByType = new Map<JenisDokumen, ReadinessDocument[]>();
  for (const doc of input.documents) {
    const list = docsByType.get(doc.jenis_dokumen) ?? [];
    list.push(doc);
    docsByType.set(doc.jenis_dokumen, list);
  }

  for (const jenis of required) {
    const docs = docsByType.get(jenis) ?? [];
    if (docs.length === 0) {
      findings.push({
        jenis: `dokumen_${jenis}`,
        level: 'blocked',
        alasan: `Dokumen ${jenis} belum tersedia.`,
      });
      continue;
    }
    const validDoc = docs.find((doc) => {
      if (doc.status !== 'valid') return false;
      if (doc.berlaku_sampai) {
        const expiry = toDate(doc.berlaku_sampai);
        if (expiry.getTime() < asOf.getTime()) return false;
      }
      return true;
    });
    if (!validDoc) {
      const statuses = [...new Set(docs.map((doc) => doc.status))].join(', ');
      const expired = docs.some((doc) => doc.berlaku_sampai && toDate(doc.berlaku_sampai) < asOf);
      findings.push({
        jenis: `dokumen_${jenis}`,
        level: 'blocked',
        alasan: expired
          ? `Dokumen ${jenis} kedaluwarsa.`
          : `Dokumen ${jenis} tidak valid (status: ${statuses}).`,
      });
    }
  }

  for (const [jenis, docs] of docsByType) {
    if (required.has(jenis)) continue;
    for (const doc of docs) {
      if (doc.status !== 'valid') {
        findings.push({
          jenis: `dokumen_${jenis}`,
          level: 'warning',
          alasan: `Dokumen opsional ${jenis} berstatus ${doc.status}.`,
        });
      } else if (doc.berlaku_sampai && toDate(doc.berlaku_sampai) < asOf) {
        findings.push({
          jenis: `kedaluwarsa_${jenis}`,
          level: 'warning',
          alasan: `Dokumen opsional ${jenis} sudah kedaluwarsa.`,
        });
      }
    }
  }

  const sisa = input.sisa_masa_simpan_hari ?? input.product.masa_simpan_hari;
  const rasio = input.product.masa_simpan_hari > 0 ? sisa / input.product.masa_simpan_hari : 0;
  if (sisa < 180 && rasio < 0.6) {
    findings.push({
      jenis: 'masa_simpan',
      level: 'blocked',
      alasan: `Sisa masa simpan ${sisa} hari di bawah 60% atau 180 hari.`,
    });
  }

  const blocked = findings.filter((finding) => finding.level === 'blocked');
  const lolos = blocked.length === 0;
  const ringkasan = lolos
    ? findings.length > 0
      ? `Siap dengan ${findings.length} peringatan.`
      : 'Siap untuk ekspansi.'
    : `Belum layak: ${blocked.length} temuan blocked.`;

  return { lolos, temuan: findings, ringkasan };
}
