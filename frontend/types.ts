export type Peran = 'owner' | 'admin' | 'viewer';

export interface SessionUser {
  id: string;
  email: string;
  nama: string;
  peran: Peran;
}

export type ApiErrorCode =
  | 'VALIDATION_ERROR'
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'NOT_FOUND'
  | 'GATE_OUT_OF_ORDER'
  | 'APPROVAL_NOT_PENDING'
  | 'SNAPSHOT_MISMATCH'
  | 'GATE_NOT_APPROVED'
  | 'PLAN_NOT_EXECUTABLE'
  | 'INSUFFICIENT_STOCK'
  | 'SCENARIO_NOT_APPLICABLE'
  | 'INTERNAL_ERROR';

export interface ApiErrorPayload {
  code: ApiErrorCode | string;
  message: string;
  details?: unknown;
}

export type JenisDokumen =
  | 'bpom'
  | 'halal'
  | 'label'
  | 'uji_kedaluwarsa'
  | 'bukti_klaim';

export type StatusDokumen = 'valid' | 'expired' | 'missing' | 'pending';

export type PlanStatus =
  | 'draft'
  | 'awaiting_approval'
  | 'locked'
  | 'superseded'
  | 'rejected';

export type ApprovalStatus =
  | 'pending'
  | 'approved'
  | 'rejected'
  | 'revoked'
  | 'superseded';

export type StockAllocationStatus = 'preview' | 'reserved' | 'released';
export type LaunchKitStatus = 'generated' | 'failed' | 'superseded';
export type OutboxStatus = 'queued' | 'sent_mock' | 'superseded';
export type ResellerScheme = 'komisi' | 'konsinyasi';
export type ResellerTermStatus = 'draft' | 'approved' | 'superseded';
export type SellThroughAction = 'restok' | 'pantau' | 'promosi';

export interface Brand {
  id: string;
  kota_asal_id: string;
  nama_brand: string;
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
  catatan: string | null;
}

export interface City {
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

export interface ProductDocument {
  id: string;
  product_id: string;
  jenis_dokumen: JenisDokumen;
  status: StatusDokumen;
  nomor_dokumen_mock: string | null;
  berlaku_sampai: string | null;
  catatan: string | null;
}

export interface ProductWithDocuments {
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
  documents: ProductDocument[];
}

export interface Reseller {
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

export interface PricingSimulateInput {
  product_id: string;
  city_id: string;
  hpp?: number;
  packaging_cost?: number;
  berat_gram?: number;
  fulfillment?: number;
  target_margin_brand_bps?: number;
  margin_reseller_min_bps?: number;
  margin_reseller_max_bps?: number;
  target_reseller_bps?: number;
  tarif_per_kg?: number;
  minimum_charge?: number;
  asuransi_bps?: number;
  handling_fee?: number;
  reseller_price_override?: number;
  srp_override?: number;
}

export interface PricingResult {
  hpp: number;
  biaya_kemasan: number;
  ongkir_unit: number;
  asuransi: number;
  handling: number;
  fulfillment: number;
  landed_cost: number;
  reseller_price: number;
  srp: number;
  margin_brand_bps: number;
  margin_reseller_bps: number;
  meets_target: boolean;
  asumsi_tarif: {
    tarif_per_kg: number;
    minimum_charge: number;
    asuransi_bps: number;
    handling_fee: number;
  };
}

export interface PlanRow {
  id: string;
  brand_id: string;
  created_by: string;
  versi: number;
  supersedes_plan_id: string | null;
  status: PlanStatus;
  urutan_kota: string[] | null;
  strategi_rekomendasi: {
    recommendation?: 'price_adjust' | 'delay_city';
    alternatives?: string[];
    affected_city_id?: string;
    increase_pct?: number;
    items?: Array<Record<string, unknown>>;
  } | null;
  alasan_rekomendasi: string | null;
  dibuat_pada: string;
  dikunci_pada: string | null;
  digantikan_pada: string | null;
  alasan_penggantian: string | null;
}

export interface ReadinessFinding {
  jenis: string;
  level: 'blocked' | 'warning';
  alasan: string;
}

export interface ReadinessAuditRow {
  id: string;
  plan_id: string;
  product_id: string;
  city_id: string;
  lolos: boolean;
  temuan: ReadinessFinding[];
  ringkasan: string | null;
}

export interface PricingScenarioRow extends PricingResult {
  id: string;
  plan_id: string;
  product_id: string;
  city_id: string;
}

export interface CityScoreRow {
  id: string;
  plan_id: string;
  city_id: string;
  skor_total: number;
  rincian_faktor: Record<string, number> | null;
  alasan: string | null;
}

export interface ResellerScoreRow {
  id: string;
  plan_id: string;
  reseller_id: string;
  skor_total: number;
  rincian_faktor: Record<string, number> | null;
  peringkat: number;
  direkomendasikan: boolean;
  alasan: string | null;
}

export interface ResellerTerm {
  id: string;
  plan_id: string;
  reseller_id: string;
  skema: ResellerScheme;
  komisi_bps: number | null;
  catatan: string | null;
  status: ResellerTermStatus;
}

export interface StockAllocationRow {
  id: string;
  plan_id: string;
  reseller_id: string;
  city_id: string;
  product_id: string;
  qty: number;
  status: StockAllocationStatus;
  landed_cost: number;
  dibuat_pada?: string;
}

export interface LaunchKitRow {
  id: string;
  plan_id: string;
  city_id: string;
  versi: number;
  lokasi_berkas: string;
  checksum: string | null;
  status: LaunchKitStatus;
  dibuat_pada: string;
}

export interface SellThroughRow {
  id: string;
  plan_id: string;
  reseller_id: string;
  city_id: string;
  product_id: string;
  periode: string;
  unit_teralokasi: number;
  unit_terjual: number;
  rate_bps: number;
  rate_persen: number;
  rekomendasi: SellThroughAction;
  alasan: string;
}

export interface SellThroughSummary {
  plan_id: string;
  rows: SellThroughRow[];
  totals: {
    unit_teralokasi: number;
    unit_terjual: number;
    rate_bps: number;
    rate_persen: number;
    rekomendasi: SellThroughAction;
    alasan: string;
  };
}

export interface ApprovalRow {
  id: string;
  plan_id: string;
  gerbang: 1 | 2 | 3;
  versi_kejadian: number;
  status: ApprovalStatus;
  snapshot_hash: string;
  isi_persetujuan: Record<string, unknown>;
  dibuat_pada: string;
  diputuskan_pada: string | null;
  diputuskan_oleh: string | null;
  komentar_keputusan: string | null;
  alasan_pencabutan: string | null;
}

export interface PlanDetail {
  plan: PlanRow;
  artifacts: {
    readiness_audits: ReadinessAuditRow[];
    pricing_scenarios: PricingScenarioRow[];
    city_scores: CityScoreRow[];
    reseller_scores: ResellerScoreRow[];
    reseller_terms: ResellerTerm[];
    stock_allocations: StockAllocationRow[];
    launch_kits: LaunchKitRow[];
    sell_through: Array<{
      id: string;
      plan_id: string;
      reseller_id: string;
      city_id: string;
      product_id: string;
      periode: string;
      unit_teralokasi: number;
      unit_terjual: number;
    }>;
  };
  approvals: ApprovalRow[];
}

export interface OutboxMessage {
  id: string;
  plan_id: string;
  reseller_id: string;
  kanal: string;
  penerima_mock: string;
  subjek: string;
  isi_pesan: string;
  status: OutboxStatus;
  dibuat_pada: string;
  dikirim_pada: string | null;
}

export interface AuditLog {
  id: string;
  aktor_id: string | null;
  plan_id: string | null;
  entity: string;
  entity_id: string;
  aksi: string;
  nilai_sebelum: unknown;
  nilai_sesudah: unknown;
  bukti: unknown;
  waktu: string;
}

export interface FreightSurgeInput {
  planId?: string;
  cityId?: string;
  increasePct?: number;
}

export interface FreightSurgeResult {
  oldPlanId: string;
  newPlanId: string;
  newVersion: number;
  rateVersion: number;
  recommendation: 'price_adjust' | 'delay_city';
  alternatives: string[];
  gate1: { gateId: string; status: 'pending'; snapshotHash: string };
  revokedApprovalIds: string[];
  releasedAllocationIds: string[];
  supersededKitIds: string[];
  supersededOutboxIds: string[];
  affectedCityId: string;
  increasePct: number;
}

export interface DemoResetResult {
  ok: boolean;
  seeded: {
    brand: number;
    products: number;
    cities: number;
    resellers: number;
    users: number;
    product_documents?: number;
    knowledge_sources?: number;
    city_requirements?: number;
    logistics_rates?: number;
  };
}

/** Tipe adapter sementara untuk workstream AI Engineering (`app/api/agent/**`). */
export type AgentStepStatus =
  | 'completed'
  | 'awaiting_approval'
  | 'pending'
  | 'revoked'
  | 'fallback';

export interface AgentStepItem {
  id: string;
  urutan: number;
  tool_name: string;
  kategori: 'query_db' | 'rule_engine' | 'deterministic' | 'llm' | 'gate' | 'mock_adapter';
  judul: string;
  status: AgentStepStatus;
  sumber_data: string;
  ringkasan_input: string;
  ringkasan_output: string;
  durasi_ms: number;
  waktu_label: string;
}

export interface AgentRunView {
  run_id: string;
  plan_id: string | null;
  mode: 'adapter_sementara';
  tujuan: string;
  status: 'awaiting_approval' | 'completed' | 'replan_needed' | 'idle';
  langkah: AgentStepItem[];
}

export interface ClaimFlag {
  frasa: string;
  status: 'terverifikasi' | 'perlu_bukti';
  rujukan_dokumen: JenisDokumen;
  catatan: string;
}

export interface LocalizationDraft {
  id: string;
  product_id: string;
  sku: string;
  nama_produk: string;
  city_id: string;
  nama_kota: string;
  bahasa: string;
  kanal: string;
  headline: string;
  bundling_usulan: string;
  konten_promosi: string;
  status_gerbang_2: 'draft' | 'approved' | 'blocked';
  source: 'synthetic_adapter';
  penanda_klaim: ClaimFlag[];
}

export type GateDecisionAction = 'approve' | 'request_changes' | 'reject';

export interface LocalGateDecision {
  gate_id: string;
  plan_id: string;
  gerbang: 1 | 2 | 3;
  action: GateDecisionAction;
  status_hasil: 'approved' | 'rejected' | 'changes_requested';
  komentar: string;
  diputuskan_oleh: string;
  diputuskan_pada: string;
  persisted: false;
  mode: 'adapter_sementara';
}
