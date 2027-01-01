import { Document, Page, StyleSheet, Text, View, renderToBuffer } from '@react-pdf/renderer';

export interface KitPricingRow {
  sku: string;
  nama_produk: string;
  landed_cost: number;
  reseller_price: number;
  srp: number;
  margin_brand_bps: number;
  margin_reseller_bps: number;
}

export interface KitResellerRow {
  nama_reseller: string;
  tipe: string;
  skema: string;
  komisi_bps: number | null;
  allocations: Array<{ sku: string; qty: number }>;
}

export interface KitRenderData {
  planId: string;
  version: number;
  brandName: string;
  cityName: string;
  generatedAt: string;
  pricing: KitPricingRow[];
  resellers: KitResellerRow[];
}

const styles = StyleSheet.create({
  page: { padding: 32, fontFamily: 'Helvetica', fontSize: 10, color: '#0f172a' },
  h1: { fontSize: 18, fontWeight: 'bold', marginBottom: 4 },
  subtitle: { fontSize: 9, color: '#475569', marginBottom: 16 },
  section: { marginTop: 12 },
  sectionTitle: { fontSize: 12, fontWeight: 'bold', marginBottom: 6 },
  row: { flexDirection: 'row', borderBottomWidth: 1, borderBottomColor: '#e2e8f0', paddingVertical: 4 },
  cell: { flex: 1 },
  cellWide: { flex: 2 },
  footer: { marginTop: 20, fontSize: 8, color: '#64748b' },
});

function rupiah(value: number): string {
  return `Rp ${value.toLocaleString('id-ID')}`;
}

export async function renderKitPdf(data: KitRenderData): Promise<Buffer> {
  const doc = (
    <Document title={`Kit Peluncuran ${data.cityName}`}>
      <Page size="A4" style={styles.page}>
        <Text style={styles.h1}>Kit Peluncuran Kota — {data.cityName}</Text>
        <Text style={styles.subtitle}>
          {data.brandName} · Rencana {data.planId} · versi {data.version} · dibuat {data.generatedAt}
        </Text>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Ringkasan Harga & Margin</Text>
          <View style={[styles.row, { fontWeight: 'bold' }]}>
            <Text style={styles.cellWide}>SKU</Text>
            <Text style={styles.cell}>Landed</Text>
            <Text style={styles.cell}>Harga Reseller</Text>
            <Text style={styles.cell}>SRP</Text>
            <Text style={styles.cell}>Margin Brand</Text>
            <Text style={styles.cell}>Margin Reseller</Text>
          </View>
          {data.pricing.map((row) => (
            <View style={styles.row} key={row.sku}>
              <Text style={styles.cellWide}>{row.sku} — {row.nama_produk}</Text>
              <Text style={styles.cell}>{rupiah(row.landed_cost)}</Text>
              <Text style={styles.cell}>{rupiah(row.reseller_price)}</Text>
              <Text style={styles.cell}>{rupiah(row.srp)}</Text>
              <Text style={styles.cell}>{(row.margin_brand_bps / 100).toFixed(2)}%</Text>
              <Text style={styles.cell}>{(row.margin_reseller_bps / 100).toFixed(2)}%</Text>
            </View>
          ))}
        </View>

        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Reseller & Alokasi Stok</Text>
          {data.resellers.length === 0 ? (
            <Text>Belum ada reseller terpilih untuk kota ini.</Text>
          ) : (
            data.resellers.map((reseller) => (
              <View key={reseller.nama_reseller} style={{ marginBottom: 8 }}>
                <Text style={{ fontWeight: 'bold' }}>
                  {reseller.nama_reseller} ({reseller.tipe}) — {reseller.skema}
                  {reseller.komisi_bps !== null ? ` ${reseller.komisi_bps} bps` : ''}
                </Text>
                {reseller.allocations.map((alloc) => (
                  <Text key={alloc.sku}>• {alloc.sku}: {alloc.qty} unit</Text>
                ))}
              </View>
            ))
          )}
        </View>

        <Text style={styles.footer}>
          Dokumen mock/sintetis untuk demo Lintasara Nasional. Seluruh angka dihitung deterministik oleh backend.
        </Text>
      </Page>
    </Document>
  );
  const buffer = await renderToBuffer(doc);
  return Buffer.from(buffer);
}
