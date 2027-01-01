# Kontrak Data & API — Lintasara Nasional (Backend)

> **Status:** kontrak backend **WP0 — T-01** dikunci. Data 100% sintetis.
> **Rujukan:** `docs/backend-plan.md`, `docs/specs/architecture.md`, `docs/specs/architecture-essentials.md`, `docs/specs/prd.md`, `docs/diagrams/cdm.drawio`, `docs/diagrams/pdm.drawio`, `docs/diagrams/erd.drawio`.
> **Sumber dataset kanonik:** `db/seed/data.ts`.
> **Aturan perubahan:** kontrak ini tidak boleh diubah sepihak; perubahan lewat `planner` dan harus disinkronkan ke `docs/specs/architecture.md` + `docs/specs/architecture-essentials.md` (+ test).

---

## 1. Konvensi & Tipe Bersama

| Aspek | Aturan |
|---|---|
| Bahasa/format | JSON; field snake_case mengikuti database/kontrak; waktu ISO-8601 UTC string. |
| ID | UUID string. Data seed domain memakai UUID tetap; plan/approval/artefak runtime memakai UUID acak. |
| Uang | `integer` rupiah penuh. Tidak ada desimal/floating-point untuk uang. |
| Persen | `integer` basis points (bps); `2000` = 20%, `1750` = 17,5%, rentang valid `0..10000`. |
| Skor | Input faktor `integer 0..100`; skor terhitung `numeric(5,2)`/number 0..100. |
| Pembulatan | `roundHalfUp(x) = floor(x + 0.5)` untuk nilai non-negatif. `roundUp(x, step) = ceil(x / step) × step`. |
| Berat | `berat_gram` disimpan gram; perhitungan tarif memakai `berat_gram / 1000` kg. |
| Kontak mock | Wajib domain `@example.test`; tidak ada PII nyata. |
| Adaptor mock | Semua output mock berlabel `source: "synthetic"` / `label_sumber: "synthetic"`. |
| Envelope sukses | `{ "data": ... }`. |
| Envelope gagal | `{ "error": { "code": "...", "message": "...", "details"?: ... } }`. |

`Actor` yang diteruskan ke service:
```ts
type Peran = 'owner' | 'admin' | 'viewer';
type Actor = { userId: string; peran: Peran };
```
Service memvalidasi `Actor` terhadap tabel `users`; bukan terhadap klaim klien.

---

## 2. Enum & Status Final

| Tabel/Kolom | Nilai final |
|---|---|
| `users.peran` | `owner`, `admin`, `viewer` |
| `product_documents.jenis_dokumen` | `bpom`, `halal`, `label`, `uji_kedaluwarsa`, `bukti_klaim` |
| `product_documents.status` | `valid`, `expired`, `missing`, `pending` |
| `launch_plans.status` | `draft`, `awaiting_approval`, `locked`, `superseded`, `rejected` |
| `approvals.status` | `pending`, `approved`, `rejected`, `revoked`, `superseded` |
| `stock_allocations.status` | `preview`, `reserved`, `released` |
| `launch_kits.status` | `generated`, `failed`, `superseded` |
| `outbox_messages.status` | `queued`, `sent_mock`, `superseded` |
| `reseller_terms.skema` | `komisi`, `konsinyasi` |
| `reseller_terms.status` | `draft`, `approved`, `superseded` |
| `logistics_rates.label_sumber` | `synthetic` (mock) |
| `approvals.gerbang` | `1`, `2`, `3` |

Status `resellers.status` pada seed = `calon` (free text; tidak dijadikan enum khusus pada MVP).

---

## 3. Kode Error & Pemetaan HTTP

| Kode | HTTP | Arti |
|---|---|---|
| `VALIDATION_ERROR` | 400/422 | Input tidak lolos validasi Zod/aturan parameter. |
| `UNAUTHENTICATED` | 401 | Tidak ada sesi valid. |
| `FORBIDDEN` | 403 | Peran tidak berwenang. |
| `NOT_FOUND` | 404 | Resource tidak ditemukan. |
| `GATE_OUT_OF_ORDER` | 409 | Gerbang 2/3 dibuat sebelum gerbang sebelumnya approved pada plan sama. |
| `APPROVAL_NOT_PENDING` | 409 | Approve/reject pada gerbang yang bukan `pending`/sudah diputuskan, atau sudah ada approval non-terminal. |
| `SNAPSHOT_MISMATCH` | 409 | `snapshot_hash` tidak cocok dengan data rencana. |
| `GATE_NOT_APPROVED` | 409 | Aksi/eksekusi membutuhkan gerbang `approved`. |
| `PLAN_NOT_EXECUTABLE` | 409 | Plan `superseded`/tidak layak eksekusi. |
| `INSUFFICIENT_STOCK` | 409 | Stok tidak cukup; tidak ada perubahan parsial. |
| `SCENARIO_NOT_APPLICABLE` | 409 | Skenario ongkir tidak berlaku untuk plan/kota/tarif. |
| `INTERNAL_ERROR` | 500 | Error tak terduga; detail hanya di-log server. |

Error tidak boleh memuat stack trace, `passwordHash`, token, secret, atau detail internal.

---

## 4. RBAC Matrix

| Aksi | Owner | Admin | Viewer | Catatan |
|---|:---:|:---:|:---:|---|
| Login/logout/me, health | ✓ | ✓ | ✓ | Absen sesi hanya login/logout/health. |
| Baca brand, kota, produk, reseller, plans, detail, approvals, audit, outbox, sell-through, unduh kit | ✓ | ✓ | ✓ | Sesi diperlukan. |
| Simulasi harga | ✓ | ✓ | ✓ | Stateless; sesi diperlukan. |
| Approve/reject/revoke gerbang | ✓ | ✗ | ✗ | `403 FORBIDDEN` untuk non-owner. |
| Terapkan skenario freight surge | ✓ | ✓ | ✗ | `403`. |
| Reset data demo | ✓ | ✓ | ✗ | `403`. |
| Akses DB langsung / bypass service | ✗ | ✗ | ✗ | RLS deny-all; hanya server/service role. |

---

## 5. Kontrak Data Backend

### 5.1 Entitas (21)

Sesuai `docs/diagrams/pdm.drawio` dan `docs/diagrams/erd.drawio`: `users`, `brands`, `cities`, `products`, `product_documents`, `knowledge_sources`, `city_requirements`, `logistics_rates`, `resellers`, `launch_plans`, `approvals`, `audit_logs`, `reseller_terms`, `readiness_audits`, `pricing_scenarios`, `city_scores`, `reseller_scores`, `stock_allocations`, `launch_kits`, `outbox_messages`, `sell_through`.

Tabel AI Engineering (`agent_runs`, `agent_steps`, `localizations`) berada di luar kontrak backend; lihat `docs/diagrams/cdm-ai-engineering.drawio`.

### 5.2 Aturan Data Wajib

1. **Stok:** `stok tersedia = products.stok − Σ stock_allocations.qty(status='reserved')`; tidak pernah minus; total reservasi ≤ pool ekspansi.
2. **Approval:** `snapshot_hash` SHA-256 berantai (Gerbang 2 memuat hash Gerbang 1; Gerbang 3 memuat hash Gerbang 2); approval imutabel per snapshot; satu approval non-terminal per `(plan_id, gerbang)`.
3. **Versi rencana:** perubahan kondisi → `launch_plans` versi baru + `supersedes_plan_id`; plan lama `superseded`; artefak lama tidak diubah.
4. **Kunci unik:** `users.email`; `products.sku`; `cities(nama_kota, provinsi)`; `stock_allocations(plan_id, reseller_id, city_id, product_id)`; `reseller_terms(plan_id, reseller_id)`; `approvals(plan_id, gerbang, versi_kejadian)`; `readiness_audits`/`pricing_scenarios(plan_id, product_id, city_id)`; `city_scores(plan_id, city_id)`; `reseller_scores(plan_id, reseller_id)`; `sell_through(plan_id, reseller_id, city_id, product_id, periode)`; `launch_kits(plan_id, city_id, versi)`; `logistics_rates(origin_city_id, destination_city_id, versi_tarif)`; partial unique rate aktif per rute dan approval pending per `(plan_id, gerbang)`.
5. **RLS:** deny-all untuk anon di semua tabel domain; akses hanya server/service role.
6. **Mock:** logistik, outbox, pasar/penjualan mock; kontak `@example.test`.

### 5.3 `reseller_terms` (disetujui pada Gerbang 3)

| Field | Tipe | Keterangan |
|---|---|---|
| `id` | UUID | Identifier |
| `plan_id` | UUID | FK `launch_plans(id)` |
| `reseller_id` | UUID | FK `resellers(id)` |
| `skema` | enum | `komisi` atau `konsinyasi` |
| `komisi_bps` | integer? | Wajib bila `skema = komisi` (0–10000); `null` untuk konsinyasi |
| `catatan` | text? | Catatan tambahan |
| `status` | enum | `draft`, `approved`, `superseded` |

- Unik per `(plan_id, reseller_id)`.
- Dibuat oleh `prepareResellerAllocation(planId)` bersama `reseller_scores` dan `stock_allocations` preview.
- Masuk snapshot Gerbang 3; status menjadi `approved` setelah Gerbang 3 disetujui, `superseded` bila plan digantikan/dicabut.
- Hanya untuk reseller yang direkomendasikan pada plan tersebut; validasi di service backend.

---

## 6. Kontrak Service Backend (untuk UI & AI Engineering)

Semua fungsi menerima `actor: Actor` (atau `createdBy`/`userId` untuk internal) dan memvalidasi peran di service. Semua kegagalan melempar error domain dengan `code` §3. Fungsi `compute`/`audit`/`score` bersifat murni/stateless; fungsi `prepare*`/`execute*`/`apply*` memakai transaksi.

```ts
// Katalog & master (baca)
catalog.getBrand(actor): Promise<Brand>
catalog.getCities(actor): Promise<City[]>
catalog.getProducts(actor): Promise<(Product & { documents: ProductDocument[] })[]>
catalog.getResellers(actor): Promise<Reseller[]>

// Mesin deterministik (murni/stateless)
readiness.audit(productId: string, cityId: string): Promise<ReadinessAuditResult>
pricing.compute(input: PricingInput): PricingResult
market.scoreCities(input: { cities: City[] }): CityScoreResult[]
resellers.score(input: ResellerScoringInput): ResellerScoreResult[]
allocation.preview(input: AllocationInput): AllocationPreviewResult
sellthrough.summary(planId: string, actor: Actor): Promise<SellThroughSummary>

// Perencanaan & persetujuan
plans.preparePlan(input: { brandId: string; createdBy: string; goal?: string }): Promise<{ planId: string; version: number; status: 'awaiting_approval'; gate1Id: string }>
plans.prepareResellerAllocation(input: { planId: string; actor: Actor }): Promise<{ planId: string; scores: ResellerScoreResult[]; terms: ResellerTerm[]; allocations: AllocationPreviewResult[] }>
plans.getPlanDetail(input: { planId: string; actor: Actor }): Promise<PlanDetail>
plans.listPlans(input: { actor: Actor }): Promise<PlanSummary[]>

approvals.createGate(input: { planId: string; gate: 1|2|3; payload: GatePayload; actor: Actor }): Promise<{ gateId: string; snapshotHash: string; status: 'pending' }>
approvals.approveGate(input: { gateId: string; actor: Actor; comment?: string }): Promise<GateDecisionResult>
approvals.rejectGate(input: { gateId: string; actor: Actor; comment: string }): Promise<GateDecisionResult>
approvals.revokeGates(input: { planId: string; reason: string; actor: Actor }): Promise<void>
approvals.assertPlanExecutable(planId: string, tx: DbTx): Promise<void> // internal, dalam transaksi

// Eksekusi & skenario
execution.executePlan(input: { planId: string; actor: Actor }): Promise<ExecutionResult>
scenario.applyFreightSurge(input: { planId?: string; cityId?: string; increasePct?: number; actor: Actor }): Promise<FreightSurgeResult>
```

### 6.1 Bentuk Input/Output Kunci

`PricingInput`:
```ts
type PricingInput = {
  hpp: number;
  packaging_cost: number;
  berat_gram: number;
  fulfillment?: number;       // default 1500
  target_margin_brand_bps: number;
  margin_reseller_min_bps: number;
  margin_reseller_max_bps: number;
  target_reseller_bps?: number; // default midpoint(min,max) = 1750
  tarif_per_kg: number;
  minimum_charge: number;
  asuransi_bps: number;
  handling_fee: number;
  reseller_price_override?: number;
  srp_override?: number;
};
type PricingResult = {
  hpp: number; biaya_kemasan: number; ongkir_unit: number; asuransi: number;
  handling: number; fulfillment: number; landed_cost: number;
  reseller_price: number; srp: number;
  margin_brand_bps: number; margin_reseller_bps: number; meets_target: boolean;
  asumsi_tarif: { tarif_per_kg: number; minimum_charge: number; asuransi_bps: number; handling_fee: number };
};
```

`ReadinessAuditResult`:
```ts
type ReadinessAuditResult = {
  lolos: boolean;
  temuan: Array<{ jenis: string; level: 'blocked' | 'warning'; alasan: string }>;
  ringkasan: string;
};
```

`GatePayload` (bentuk minimum yang diserahkan ke gerbang):
```ts
type GatePayload = {
  gate: 1 | 2 | 3;
  // Gate 1: ringkasan harga/margin/skor kota
  pricing_scenarios?: PricingResult[];
  city_scores?: CityScoreResult[];
  // Gate 2: klaim/izin/lokalisasi
  documents?: Array<{ product_id: string; jenis_dokumen: JenisDokumen; status: StatusDokumen; nomor_dokumen_mock?: string; berlaku_sampai?: string }>;
  localizations?: Array<{ product_id: string; city_id: string; bahasa: string; kanal: string; konten: string }>;
  // Gate 3: reseller/terms/alokasi
  reseller_terms?: Array<{ reseller_id: string; skema: 'komisi'|'konsinyasi'; komisi_bps?: number | null; catatan?: string | null }>;
  reseller_scores?: ResellerScoreResult[];
  stock_allocations?: AllocationPreviewResult[];
};
```

`ExecutionResult`:
```ts
type ExecutionResult = {
  planId: string;
  status: 'locked'; // idempoten: panggilan ulang mengembalikan bentuk sama
  allocations: Array<{ id: string; reseller_id: string; city_id: string; product_id: string; qty: number; status: 'reserved' }>;
  kits: Array<{ city_id: string; status: 'generated' | 'failed'; path?: string; checksum?: string }>;
  outboxCount: number;
  sellThroughCount: number;
  auditLogIds: string[];
};
```

`FreightSurgeResult`:
```ts
type FreightSurgeResult = {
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
};
```

### 6.2 Aturan Kunci Perhitungan (ringkas)

- **Pricing:** `ongkir_unit = max(minimum_charge, roundHalfUp(tarif_per_kg × berat_kg))`; `asuransi = roundHalfUp((hpp + kemasan) × asuransi_bps / 10000)`; `landed = hpp + kemasan + ongkir_unit + asuransi + handling + fulfillment`; `reseller_price = reseller_price_override ?? roundUp(landed / (1 − target_margin_brand_bps/10000), 100)`; `srp = srp_override ?? roundUp(reseller_price / (1 − target_reseller_bps/10000), 500)`; margin dihitung ulang dari nilai bulat final; `meets_target = margin_brand_bps ≥ target_margin_brand_bps && 1500 ≤ margin_reseller_bps ≤ 2000`.
- **Surge impact:** evaluasi dampak membandingkan `landed_cost` baru terhadap `reseller_price`/`srp` yang berlaku sebelumnya (harga lama tidak langsung diubah) → `meets_target` lama bisa menjadi `false`. Rekomendasi `price_adjust` dihitung dengan menyesuaikan harga baru agar target margin brand pulih dan margin reseller ∈ [1500, 2000]; syarat tambahan: kenaikan SRP ≤ 15% dari SRP lama. Jika tidak terpenuhi → `delay_city`.
- **Gerbang & hash:** hash dihitung dari canonical JSON data snapshot (key terurut deterministik); detail implementasi fungsi `snapshot.canonicalize` + `sha256` di `lib/approvals/snapshot.ts`.
- **Hash payload:** Gerbang 1 hash = SHA-256(canonical payload gate 1); Gerbang 2 hash = SHA-256(canonical payload gate 2 + `prev_hash: gate1.snapshot_hash`); Gerbang 3 = SHA-256(canonical payload gate 3 + `prev_hash: gate2.snapshot_hash`).
- **Alokasi:** pool = `stok − safety_stock`; safety = `max(roundUp?/floor?...)` — gunakan `Math.max(Math.ceil(stok * 20 / 100), 30)`; alokasi integer metode sisa terbesar; minimum 12 per pasangan bila memungkinkan; dibatasi kapasitas reseller dan pool.
- **Sell-through:** seed deterministik minggu 1–2 setelah eksekusi; `rate = unit_terjual / unit_teralokasi`; rekomendasi ≥70% restok, 40–69% pantau, <40% promosi.

---

## 7. Kontrak HTTP API Backend

Semua endpoint mengembalikan envelope §1. Semua selain `GET /api/health` dan `POST /api/auth/login` memerlukan sesi cookie httpOnly.

### 7.1 Auth & Health

| Endpoint | Request | Response `data` | Error |
|---|---|---|---|
| `POST /api/auth/login` | `{ "email": string, "password": string }` | `{ "user": { "id", "email", "nama", "peran" } }` + `Set-Cookie` sesi | `VALIDATION_ERROR`, `UNAUTHENTICATED` |
| `POST /api/auth/logout` | — | `{ "ok": true }` | `UNAUTHENTICATED` |
| `GET /api/auth/me` | — | `{ "id", "email", "nama", "peran" }` | `UNAUTHENTICATED` |
| `GET /api/health` | — | `{ "status": "ok", "db": "ok" }` | `INTERNAL_ERROR` |

### 7.2 Master & Read

| Endpoint | Response `data` | Error |
|---|---|---|
| `GET /api/brand` | `Brand` (profil + target margin) | `UNAUTHENTICATED` |
| `GET /api/cities` | `City[]` (termasuk faktor pasar & `is_origin`) | `UNAUTHENTICATED` |
| `GET /api/products` | `Product[]` + `documents[]` | `UNAUTHENTICATED` |
| `GET /api/resellers` | `Reseller[]` | `UNAUTHENTICATED` |
| `POST /api/pricing/simulate` | body `PricingInput` (partial diterima: `hpp`, `berat_gram`, `tarif_per_kg`, override, dll.) → `PricingResult` | `VALIDATION_ERROR`, `UNAUTHENTICATED` |
| `GET /api/plans` | `PlanSummary[]` (`id`, `brand_id`, `versi`, `status`, `supersedes_plan_id`, `dibuat_pada`, ringkasan) | `UNAUTHENTICATED` |
| `GET /api/plans/:id` | `PlanDetail`: plan + `artifacts` (`readiness_audits`, `pricing_scenarios`, `city_scores`, `reseller_scores`, `reseller_terms`, `stock_allocations`, `launch_kits`, `sell_through`) + `approvals` ringkas | `UNAUTHENTICATED`, `NOT_FOUND` |
| `GET /api/plans/:id/approvals` | `Approval[]` (gerbang, status, `snapshot_hash`, `isi_persetujuan`, waktu, diputuskan_oleh, komentar) | `UNAUTHENTICATED`, `NOT_FOUND` |
| `GET /api/kits/:id/download` | file `application/pdf` (bukan envelope JSON) | `UNAUTHENTICATED`, `NOT_FOUND`, `INTERNAL_ERROR` |
| `GET /api/outbox?plan_id=` | `OutboxMessage[]` | `VALIDATION_ERROR`, `UNAUTHENTICATED` |
| `GET /api/audit-logs?plan_id=` | `AuditLog[]` | `VALIDATION_ERROR`, `UNAUTHENTICATED` |
| `GET /api/sell-through?plan_id=` | `SellThroughSummary` (rekap + rekomendasi) | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `NOT_FOUND` |

### 7.3 Mutasi Skenario & Demo

| Endpoint | Akses | Request | Response `data` | Error |
|---|---|---|---|---|
| `POST /api/scenarios/freight-surge` | owner/admin | `{ "planId"?: string, "cityId"?: string, "increasePct"?: number }` (default Makassar +35%) | `FreightSurgeResult` | `VALIDATION_ERROR`, `UNAUTHENTICATED`, `FORBIDDEN`, `SCENARIO_NOT_APPLICABLE` |
| `POST /api/demo/reset` | owner/admin | — | `{ "ok": true, "seeded": { "brand":1,"products":3,"cities":4,"resellers":12,"users":3 } }` | `UNAUTHENTICATED`, `FORBIDDEN`, `INTERNAL_ERROR` |

### 7.4 Endpoint Milik AI Engineering (di luar backend)

`app/api/agent/**` (mis. memulai run, approve/reject yang melanjutkan fase agen, timeline agen) dimiliki AI Engineering. Endpoint tersebut **wajib** memanggil service backend §6 dan melewati guard; tidak boleh menulis tabel domain secara langsung.

### 7.5 Contoh Envelope Error

```json
{
  "error": {
    "code": "GATE_OUT_OF_ORDER",
    "message": "Gerbang 2 hanya dapat dibuat setelah Gerbang 1 disetujui pada rencana yang sama.",
    "details": { "planId": "uuid", "gate": 2, "previousGateStatus": "pending" }
  }
}
```

---

## 8. Kontrak Integrasi AI Engineering

1. AI Engineering memanggil service backend §6 (atau route handler internal); actor divalidasi backend.
2. Payload Gerbang 3 wajib memuat `reseller_terms` (lihat §5.3) bersama `reseller_scores` dan `stock_allocations` preview yang sudah disimpan `prepareResellerAllocation`.
3. `localize_offer` (LLM) menghasilkan `localizations` milik AI Engineering; payload yang disetujui pada Gerbang 2 diserahkan ke backend dan disimpan di `approvals.isi_persetujuan`.
4. Backend tidak bergantung pada AI Engineering. AI Engineering tidak boleh mengubah `approvals`/artefak tanpa lewat service atau mengirim aktor yang tidak valid.
5. Nama tabel AI (`agent_runs`, `agent_steps`, `localizations`) dan bentuk API agen dapat dilihat di `docs/diagrams/cdm-ai-engineering.drawio`, di luar kontrak backend ini.

---

## 9. Dataset Seed Kanonik (T-01)

**Sumber otoritatif:** `db/seed/data.ts` (nilai literal). Ringkasan kontrak:

- **1 brand:** `Kopi Lintas Rasa (Sintetis)` — id `20000000-0000-4000-8000-000000000001`, kota asal Bandung, target margin brand `2000 bps`, rentang margin reseller `1500–2000 bps`.
- **3 akun demo:** `demo-owner@example.test` (owner), `demo-admin@example.test` (admin), `demo-viewer@example.test` (viewer). Password berasal dari env `DEMO_PASSWORD` saat seed; `users.id` mengikuti `auth.users`.
- **4 kota:** Bandung (origin), Surabaya, Medan, Makassar.
- **3 produk/SKU**, **15 dokumen produk** (semua `valid`), **3 knowledge_sources**, **5 city_requirements**, **3 logistics_rates aktif versi 1**, **12 resellers** (4 per kota tujuan).
- **Default simulasi:** `fulfillmentFeePerUnit = 1500`, `targetResellerBps = 1750`, `safetyStockPct = 20`, `safetyStockMinUnit = 30`, `recommendedResellerThreshold = 60`, `maxRecommendedResellersPerCity = 2`, `minAllocationPerResellerSku = 12`.

### 9.1 UUID Tetap Domain

| Entitas | ID |
|---|---|
| Brand | `20000000-0000-4000-8000-000000000001` |
| Bandung / Surabaya / Medan / Makassar | `30000000-0000-4000-8000-000000000001` … `...004` |
| Produk SKU-001 / SKU-002 / SKU-003 | `40000000-0000-4000-8000-000000000001` … `...003` |
| Dokumen produk (15) | `50000000-0000-4000-8000-000000000001` … `...015` |
| Knowledge sources (3) | `60000000-0000-4000-8000-000000000001` … `...003` |
| City requirements (5) | `70000000-0000-4000-8000-000000000001` … `...005` |
| Logistics rates (3) | `80000000-0000-4000-8000-000000000001` … `...003` |
| Resellers (12) | `90000000-0000-4000-8000-000000000001` … `...012` |

### 9.2 Kota & Faktor Pasar

| Kota | Provinsi/Pulau | Origin | Permintaan | Kompetisi | Kanal | Mitra | Logistik |
|---|---|:---:|---:|---:|---:|---:|---:|
| Bandung | Jawa Barat / Jawa | ya | 90 | 60 | 85 | 80 | 95 |
| Surabaya | Jawa Timur / Jawa | tidak | 86 | 68 | 80 | 72 | 90 |
| Medan | Sumatera Utara / Sumatera | tidak | 78 | 70 | 66 | 62 | 56 |
| Makassar | Sulawesi Selatan / Sulawesi | tidak | 80 | 72 | 68 | 64 | 50 |

### 9.3 Produk

| SKU | Nama | HPP | Kemasan | Berat (g) | Masa simpan (hari) | Stok |
|---|---|---:|---:|---:|---:|---:|
| SKU-001 | Kopi Robusta Sintetis 200g | 18000 | 2500 | 220 | 365 | 600 |
| SKU-002 | Kopi Arabika Sintetis 200g | 26000 | 3000 | 220 | 365 | 480 |
| SKU-003 | Teh Rempah Sintetis 150g | 14000 | 2200 | 170 | 540 | 720 |

Semua dokumen (`bpom`, `halal`, `label`, `uji_kedaluwarsa`, `bukti_klaim`) berstatus `valid` untuk ketiga produk.

### 9.4 Tarif Logistik Aktif (versi 1)

| Rute | Tarif/kg | Minimum charge | Asuransi bps | Handling | Lead time (hari) | Label |
|---|---:|---:|---:|---:|---:|---|
| Bandung → Surabaya | 18000 | 7000 | 50 | 1000 | 2 | synthetic |
| Bandung → Medan | 26000 | 12000 | 75 | 1500 | 4 | synthetic |
| Bandung → Makassar | 30000 | 14000 | 100 | 2000 | 5 | synthetic |

### 9.5 Reseller (12)

| ID suffix | Nama | Kota | Tipe | Kapasitas/bln | Rekam | Gudang | Termin (hari) | Respons | Kontak |
|---|---|---|---|---:|---:|---:|---:|---:|---|
| 001 | Toko Oleh-Oleh Sintetis Surabaya | Surabaya | toko_oleh_oleh | 140 | 82 | 80 | 30 | 85 | mitra-sby-01@example.test |
| 002 | Koperasi Mitra Sintetis Surabaya | Surabaya | koperasi | 110 | 75 | 70 | 21 | 78 | mitra-sby-02@example.test |
| 003 | Distributor Sintetis Jawa Timur | Surabaya | distributor | 90 | 68 | 60 | 14 | 65 | mitra-sby-03@example.test |
| 004 | Warung Mitra Sintetis Sidoarjo | Surabaya | warung | 70 | 55 | 45 | 7 | 52 | mitra-sby-04@example.test |
| 005 | Toko Oleh-Oleh Sintetis Medan | Medan | toko_oleh_oleh | 120 | 78 | 74 | 30 | 80 | mitra-mdn-01@example.test |
| 006 | Koperasi Mitra Sintetis Medan | Medan | koperasi | 100 | 70 | 65 | 21 | 72 | mitra-mdn-02@example.test |
| 007 | Distributor Sintetis Sumatera Utara | Medan | distributor | 80 | 62 | 58 | 14 | 60 | mitra-mdn-03@example.test |
| 008 | Warung Mitra Sintetis Binjai | Medan | warung | 60 | 50 | 42 | 7 | 48 | mitra-mdn-04@example.test |
| 009 | Toko Oleh-Oleh Sintetis Makassar | Makassar | toko_oleh_oleh | 130 | 80 | 76 | 30 | 82 | mitra-mks-01@example.test |
| 010 | Koperasi Mitra Sintetis Makassar | Makassar | koperasi | 95 | 72 | 68 | 21 | 75 | mitra-mks-02@example.test |
| 011 | Distributor Sintetis Sulawesi Selatan | Makassar | distributor | 85 | 64 | 56 | 14 | 62 | mitra-mks-03@example.test |
| 012 | Warung Mitra Sintetis Gowa | Makassar | warung | 65 | 52 | 44 | 7 | 50 | mitra-mks-04@example.test |

Semua reseller berstatus `calon`.

### 9.6 Verifikasi Margin Basis (harga usulan, `roundHalfUp`/`roundUp`)

| SKU | Kota | Ongkir | Asuransi | Landed | Reseller price | SRP | Margin brand (bps) | Margin reseller (bps) | `meets_target` |
|---|---|---:|---:|---:|---:|---:|---:|---:|:---:|
| SKU-001 | Surabaya | 7000 | 103 | 30103 | 37700 | 46000 | 2015 | 1804 | ✓ |
| SKU-001 | Medan | 12000 | 154 | 35654 | 44600 | 54500 | 2006 | 1817 | ✓ |
| SKU-001 | Makassar | 14000 | 205 | 38205 | 47800 | 58000 | 2007 | 1759 | ✓ |
| SKU-002 | Surabaya | 7000 | 145 | 38645 | 48400 | 59000 | 2015 | 1797 | ✓ |
| SKU-002 | Medan | 12000 | 218 | 44218 | 55300 | 67500 | 2004 | 1807 | ✓ |
| SKU-002 | Makassar | 14000 | 290 | 46790 | 58500 | 71000 | 2002 | 1761 | ✓ |
| SKU-003 | Surabaya | 7000 | 81 | 25781 | 32300 | 39500 | 2018 | 1823 | ✓ |
| SKU-003 | Medan | 12000 | 122 | 31322 | 39200 | 48000 | 2010 | 1833 | ✓ |
| SKU-003 | Makassar | 14000 | 162 | 33862 | 42400 | 51500 | 2014 | 1767 | ✓ |

Seluruh basis 3 kota memenuhi **margin brand ≥ 2000 bps (20%)** dan margin reseller dalam `1500–2000 bps`.

### 9.7 Verifikasi Skenario Makassar +35%

Kenaikan +35% berlaku pada `tarif_per_kg` dan `minimum_charge` Makassar: `30000 × 1.35 = 40500/kg` dan `14000 × 1.35 = 18900` minimum. `ongkir = max(roundHalfUp(18900), roundHalfUp(40500 × berat_kg)) = 18900` untuk ketiga SKU.

| SKU | Landed baru | Margin brand vs harga lama (bps) | `meets_target` harga lama | Rencana `price_adjust` reseller/SRP | Margin brand baru (bps) | Margin reseller baru (bps) | Kenaikan SRP |
|---|---:|---:|---:|---|---:|---:|---:|
| SKU-001 | 43105 | 982 | ✗ | 53900 / 65500 | 2003 | 1771 | 12,93% |
| SKU-002 | 51690 | 1164 | ✗ | 64700 / 78500 | 2011 | 1758 | 10,56% |
| SKU-003 | 38762 | 858 | ✗ | 48500 / 59000 | 2008 | 1780 | 14,56% |

Kesimpulan kontrak seed: (a) basis 3 kota `margin_brand_bps ≥ 2000`; (b) setelah Makassar +35% memakai harga lama, ketiga SKU (minimal satu) memiliki `margin_brand_bps < 2000`; (c) rekomendasi `price_adjust` memenuhi margin reseller `1500..2000` dan kenaikan SRP `≤ 15%` untuk ketiga SKU. `db/seed/data.ts` adalah sumber nilai seed; tabel §9.6–§9.7 menjadi acuan unit test pricing.

---

## 10. Protokol Perubahan Kontrak

1. Perubahan bentuk request/response, enum, error code, nama field, RBAC, atau dataset seed wajib melalui `planner`.
2. `planner` memperbarui `docs/contracts.md` + `docs/specs/architecture.md` + `docs/specs/architecture-essentials.md` (+ `docs/specs/prd.md` bila AC berubah).
3. `backend` memperbarui implementasi + test; `validator` memverifikasi kontrak dan AC.
