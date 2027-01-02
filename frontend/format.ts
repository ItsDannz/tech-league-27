const idIntegerFormatter = new Intl.NumberFormat('id-ID', {
  maximumFractionDigits: 0,
});

const idPercentFormatter = new Intl.NumberFormat('id-ID', {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const idDateFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const idDateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
});

/** Format integer rupiah sesuai kontrak (tanpa desimal). */
export function formatRupiah(amount: number | null | undefined): string {
  if (amount === null || amount === undefined || !Number.isFinite(amount)) {
    return '—';
  }
  const rounded = Math.trunc(amount);
  const sign = rounded < 0 ? '-' : '';
  return `${sign}Rp ${idIntegerFormatter.format(Math.abs(rounded))}`;
}

/** Format basis points (bps) dari backend ke teks persen (mis. 2015 -> "20,15%"). */
export function formatBps(bps: number | null | undefined): string {
  if (bps === null || bps === undefined || !Number.isFinite(bps)) {
    return '—';
  }
  return `${idPercentFormatter.format(bps / 100)}%`;
}

/** Konversi tampilan bps -> angka persen 2 desimal khusus sumbu/tooltip grafik Recharts. */
export function bpsToChartPercent(bps: number): number {
  return Number((bps / 100).toFixed(2));
}

export function formatNumber(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return idIntegerFormatter.format(value);
}

export function formatScore(value: number | null | undefined): string {
  if (value === null || value === undefined || !Number.isFinite(value)) {
    return '—';
  }
  return new Intl.NumberFormat('id-ID', {
    minimumFractionDigits: 1,
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatGram(gram: number | null | undefined): string {
  if (gram === null || gram === undefined || !Number.isFinite(gram)) {
    return '—';
  }
  return `${idIntegerFormatter.format(gram)} g`;
}

export function formatDays(days: number | null | undefined): string {
  if (days === null || days === undefined || !Number.isFinite(days)) {
    return '—';
  }
  return `${idIntegerFormatter.format(days)} hari`;
}

export function formatDateId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return idDateFormatter.format(date);
}

export function formatDateTimeId(iso: string | null | undefined): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return idDateTimeFormatter.format(date);
}

export function shortHash(hash: string | null | undefined, length = 14): string {
  if (!hash) return '—';
  if (hash.length <= length) return hash;
  return `${hash.slice(0, length)}…`;
}

export function formatResellerType(tipe: string): string {
  const labels: Record<string, string> = {
    toko_oleh_oleh: 'Toko Oleh-Oleh',
    koperasi: 'Koperasi',
    distributor: 'Distributor',
    warung: 'Warung Mitra',
  };
  return labels[tipe] ?? tipe;
}

export function formatDocumentKind(jenis: string): string {
  const labels: Record<string, string> = {
    bpom: 'Izin Edar BPOM',
    halal: 'Sertifikat Halal',
    label: 'Label Kemasan',
    uji_kedaluwarsa: 'Uji Kedaluwarsa',
    bukti_klaim: 'Bukti Klaim',
  };
  return labels[jenis] ?? jenis;
}
