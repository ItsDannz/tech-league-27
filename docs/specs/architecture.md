# Arsitektur Sistem — Lintasara Nasional (Backend)

> **Status:** pra-implementasi; spesifikasi hidup untuk **backend MVP**.
> **Fase aktif:** Backend WP0–WP6 (target deploy 4 Januari 2027; _code freeze_ 5 Januari 2027 pukul 10.00 WIB).
> **Lingkup:** backend saja (Next.js Route Handlers + `lib/**` + database + storage + adaptor mock). Lapisan AI Engineering dan UI/frontend hanya ditandai batasnya.
> **Rujukan utama:** `README.md`, `docs/backend-plan.md`, `docs/contracts.md`, `docs/use-case-specification.md`, diagram di `docs/diagrams/`.

---

## 1. Prinsip Arsitektur

1. **Route handler tipis, logika di service.** `app/api/**` hanya melakukan auth → validasi Zod → panggil service → response envelope. Logika bisnis berada di `lib/**`.
2. **LLM tidak menghitung uang, skor, atau alokasi.** Semua angka domain dihitung mesin deterministik murni; AI Engineering hanya memanggil service.
3. **Persetujuan ditegakkan di backend.** Tiga gerbang, `snapshot_hash` berantai, urutan, dan guard eksekusi tidak dapat dilewati lewat UI maupun pemanggilan API langsung.
4. **Server-only database.** Semua akses domain lewat `postgres.js` di server; RLS deny-all untuk anon; komponen visual/lapisan agen tidak menerima kredensial DB.
5. **Uang integer rupiah, persen basis points (bps).** Tidak ada floating-point untuk uang; pembulatan eksplisit dan teruji.
6. **Semua adaptor eksternal mock dan berlabel `synthetic`.** Demo tidak bergantung pada layanan pihak ketiga.
7. **Versi rencana imutabel.** Perubahan kondisi membuat versi rencana baru; artefak lama tidak diubah setelah gerbang terkait dibuat.
8. **Idempoten dan transaksional.** Seed/reset idempoten; approval + audit dan eksekusi stok memakai transaksi; eksekusi ulang tidak menggandakan data.

---

## 2. Stack Teknologi & Environment

### 2.1 Stack Target

> `package.json` saat ini belum diisi; versi final dependency dikunci saat scaffold WP1 setelah verifikasi riset. Jangan menganggap versi di bawah sudah terpasang.

| Lapisan | Teknologi target | Catatan |
|---|---|---|
| Bahasa | TypeScript | Satu bahasa untuk route handler, service, test, PDF. |
| Framework | Next.js App Router + React | Monolith modular; route handler di `app/api/**`. |
| Database | Supabase Postgres + `postgres` (postgres.js) | Transaksi `sql.begin`; runtime pooler `prepare:false`; migrasi via `DIRECT_URL`. |
| Auth | Supabase Auth (`@supabase/ssr`) | Cookie sesi httpOnly; tabel `users` untuk peran. |
| Storage | Supabase Storage bucket privat `kits` | PDF kit diunduh lewat route handler terautentikasi. |
| Validasi | Zod | Validasi input/output di batas route & tool. |
| PDF | `@react-pdf/renderer` | Runtime Node.js; unggah ke Storage. |
| Testing | Vitest + Playwright | Unit/integration backend; E2E frontend di luar backend. |
| Deploy | Vercel + Supabase | Project dev/test dan produksi bila memungkinkan. |
| AI/LLM | Vercel AI SDK + Gemini/OpenAI/OpenRouter | **Milik AI Engineering**; bukan dependensi inti backend. |

### 2.2 Perintah Utama (Rencana)

```bash
npm run dev                 # menjalankan aplikasi pengembangan
npm run build && npm run start
npm run db:migrate          # menjalankan SQL migrasi bernomor
npm run db:seed             # migrasi + seed idempoten
npm run db:reset            # truncate + seed baseline
npm test                    # unit test Vitest
npm run test:e2e            # E2E (frontend/QA)
# smoke backend via scripts/smoke-backend.ts (lihat WP5)
```

### 2.3 Environment Variables

| Variabel | Lingkup | Keterangan |
|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | klien | URL project Supabase. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | klien | Anon key (tidak boleh bisa membaca tabel domain karena RLS deny-all). |
| `SUPABASE_SERVICE_ROLE_KEY` | server | Hanya server/seed/admin; tidak di-commit. |
| `DATABASE_URL` | server | Pooler runtime; `prepare:false`. |
| `DIRECT_URL` | server | Koneksi langsung untuk migrasi & seed. |
| `NEXT_PUBLIC_APP_URL` | klien/server | URL aplikasi untuk tautan/PDF. |
| `DEMO_MODE` | server | `true` membatasi aksi eksternal ke mock/outbox. |
| `DEMO_PASSWORD` | server (seed) | Hanya untuk seed akun demo; tidak ditulis di README publik. |
| Env LLM (`LLM_PROVIDER`, `LLM_MODEL`, `*_API_KEY`) | AI Engineering | Di luar backend; disediakan lapisan AI Engineering. |

---

## 3. Batas Sistem & Kepemilikan

```text
Browser (Next.js UI — di luar backend)
        │ HTTP /api
        ▼
Next.js Route Handlers (app/api/**)  ──► lib/** service & engine ──► Supabase Postgres/Storage/Auth
        ▲                                        │
        │ service call                           └─► adapters mock (logistik, outbox, pasar, penjualan)
AI Engineering layer (di luar backend)
  orkestrator, LLM, tool registry, agent_runs/agent_steps/localizations
```

| Wilayah | Pemilik | Batas |
|---|---|---|
| `app/api/**` (non-agent), `lib/**` (non-agent), `db/**`, `scripts/smoke-backend.ts`, `tests/unit/**`, `tests/integration/**` | Backend | Satu-satunya yang menulis tabel domain & menegakkan guard. |
| Orkestrator agen, prompt/LLM, `localize_offer`, `lib/agent/**`, `app/api/agent/**`, tabel `agent_runs`, `agent_steps`, `localizations` | AI Engineering (tim terpisah) | Memanggil service backend; tidak menulis langsung ke tabel domain; migrasi tabel agen diajukan lewat backend/planner. |
| `app/(auth)/**`, `app/(dashboard)/**`, `components/**`, halaman UI | Frontend | Mengonsumsi API backend; tidak berisi logika harga/aturan bisnis. |
| SQL migrasi & skema domain | Backend | Perubahan skema lewat file migrasi bernomor dan kontrak yang diperbarui planner. |

---

## 4. Struktur Direktori Target (Backend)

```text
app/
  api/
    auth/            # login, logout, me
    health/
    brand/
    cities/
    products/
    resellers/
    pricing/simulate/
    plans/[id]/      # detail, approvals
    kits/[id]/download/
    outbox/
    audit-logs/
    sell-through/
    scenarios/freight-surge/
    demo/reset/
    agent/           # milik AI Engineering (di luar backend)
db/
  schema/0001_init.sql
  seed/data.ts       # dataset sintetis kanonik (UUID tetap)
  seed/seed.ts       # migrate + seed idempoten
  seed/reset.ts      # truncate + seed ulang
lib/
  db/client.ts
  auth/{session.ts,guard.ts}
  http/response.ts
  validation/schemas.ts
  catalog/service.ts
  pricing/{engine.ts,service.ts}
  readiness/{rules.ts,service.ts}
  market/scoring.ts
  resellers/scoring.ts
  allocation/engine.ts
  approvals/{snapshot.ts,service.ts}
  plans/service.ts
  execution/service.ts
  scenario/freight-surge.ts
  adapters/{logistics.ts,outbox.ts,storage.ts,...}
  kits/{render.tsx,service.ts}
  sellthrough/service.ts
  agent/             # milik AI Engineering (di luar backend)
scripts/smoke-backend.ts
tests/
  unit/**            # Vitest, tanpa DB
  integration/**     # env-gated RUN_DB_TESTS=1
  e2e/**             # Playwright (di luar backend)
```

---

## 5. Modul & Tanggung Jawab

| Modul | File utama | Tanggung jawab |
|---|---|---|
| DB | `lib/db/client.ts` | Singleton `postgres.js`; `prepare:false` untuk pooler; transaksi `sql.begin`. |
| Auth & RBAC | `lib/auth/session.ts`, `guard.ts` | Baca sesi Supabase, muat peran dari `users`, `requireUser`, `requireRole`. |
| HTTP | `lib/http/response.ts` | Amplop sukses/error, mapping error ke kode & status HTTP. |
| Validasi | `lib/validation/schemas.ts` | Skema Zod request/response dan payload tool. |
| Katalog | `lib/catalog/service.ts` | Baca brand, kota, produk+dokumen, reseller. |
| Pricing | `lib/pricing/engine.ts`, `service.ts` | Fungsi murni landed cost/harga/margin; simulator + persist skenario. |
| Readiness | `lib/readiness/rules.ts`, `service.ts` | Audit kesiapan per SKU × kota; temuan blocked/warning. |
| Market | `lib/market/scoring.ts` | Skor prioritas kota deterministik. |
| Reseller | `lib/resellers/scoring.ts` | Skor & peringkat reseller; rekomendasi shortlist. |
| Allocation | `lib/allocation/engine.ts` | Pool, bobot, alokasi integer, kebutuhan kas. |
| Approvals | `lib/approvals/snapshot.ts`, `service.ts` | Canonical JSON, SHA-256 berantai, buat gerbang, approve/reject/revoke, guard. |
| Plans | `lib/plans/service.ts` | `preparePlan`, `prepareResellerAllocation`, detail rencana, versi. |
| Execution | `lib/execution/service.ts` | Lock plan, reservasi stok, seed sell-through, outbox, orkestrasi kit; idempoten. |
| Scenario | `lib/scenario/freight-surge.ts` | Versi tarif baru, replan, revoke, rilis sumber daya, plan versi baru. |
| Adapters | `lib/adapters/*` | Logistik mock + versi tarif, outbox mock, storage PDF, pasar/penjualan mock. |
| Kits | `lib/kits/render.tsx`, `service.ts` | Render PDF kit per kota, unggah ke bucket privat, metadata checksum/status. |
| Sell-through | `lib/sellthrough/service.ts` | Seed penjualan sintetis, rekap, rekomendasi aturan. |
| Audit | via service approvals/execution/scenario | Tulis `audit_logs` dalam transaksi yang sama dengan perubahan status. |

---

## 6. Model Data

### 6.1 Entitas Backend (21)

Diagram: [`cdm.drawio`](../diagrams/cdm.drawio) · [`pdm.drawio`](../diagrams/pdm.drawio) · [`erd.drawio`](../diagrams/erd.drawio) · pratinjau PNG di `docs/diagrams/images/`.

- **Master/referensi:** `users`, `brands`, `cities`, `products`, `product_documents`, `knowledge_sources`, `city_requirements`, `logistics_rates`, `resellers`.
- **Rencana & governance:** `launch_plans`, `approvals`, `audit_logs`, `reseller_terms`.
- **Artefak & hasil per rencana:** `readiness_audits`, `pricing_scenarios`, `city_scores`, `reseller_scores`, `stock_allocations`, `launch_kits`, `outbox_messages`, `sell_through`.

**Di luar backend (milik AI Engineering):** `agent_runs`, `agent_steps`, `localizations`; lihat [`cdm-ai-engineering.drawio`](../diagrams/cdm-ai-engineering.drawio).

### 6.2 Aturan Data Penting

- Uang = `integer` rupiah; persen = `integer` bps; skor input `integer 0..100`; skor terhitung `numeric(5,2)`.
- Semua status memakai `text + CHECK` (bukan enum PostgreSQL) agar mudah dievolusi.
- Semua `id` UUID; data seed memakai UUID tetap; plan/approval/step/artefak runtime memakai UUID acak.
- RLS **deny-all** untuk anon di semua tabel domain; akses hanya lewat server/service role.
- FK `ON UPDATE CASCADE` eksplisit; `ON DELETE CASCADE` untuk anak milik induk (mis. produk→brand, artefak→plan, terms→plan), `RESTRICT` untuk referensi master/historis, `SET NULL` untuk `audit_logs.aktor_id/plan_id` dan `launch_plans.supersedes_plan_id`.
- Kunci unik penting: `(plan_id, produk, kota)` untuk readiness/pricing; `(plan_id, kota)` city score; `(plan_id, reseller)` reseller score/terms; `(plan_id, reseller, kota, produk, periode)` sell-through; `(plan_id, kota, versi)` launch kit; `(plan_id, gerbang, versi_kejadian)` approvals; satu approval non-terminal per `(plan_id, gerbang)` (partial unique pending).
- `reseller_terms`: `skema (komisi|konsinyasi)`, `komisi_bps`, `catatan`, `status (draft|approved|superseded)`, unik per `(plan_id, reseller_id)`; bagian snapshot Gerbang 3.
- Stok tersedia = `products.stok − Σ stock_allocations.qty(status='reserved')`; total reservasi ≤ pool ekspansi.
- Artefak per `plan_id` tidak diubah setelah gerbang terkait dibuat; perubahan kondisi → plan versi baru.

Detail kolom, tipe, PK/FK, constraint, index, dan ON DELETE/UPDATE ada di [`pdm.drawio`](../diagrams/pdm.drawio) dan [`erd.drawio`](../diagrams/erd.drawio).

---

## 7. Kontrak API

### 7.1 Amplop & Autentikasi

- Sukses: `{ "data": ... }`.
- Error: `{ "error": { "code": "...", "message": "...", "details"?: ... } }`.
- Semua endpoint selain `GET /api/health` dan `POST /api/auth/login` membutuhkan sesi.
- Sesi memakai cookie httpOnly dari `@supabase/ssr`; peran dibaca dari tabel `users`, bukan klaim klien.
- RBAC: `owner` = approve/reject/revoke gerbang + skenario + reset; `admin` = skenario + reset; `viewer` = baca. Semua peran terautentikasi boleh membaca data sesuai sesi.

### 7.2 Daftar Endpoint Backend

| Method & Path | Akses | Fungsi |
|---|---|---|
| `POST /api/auth/login` | publik | Login email/password Supabase, set cookie sesi. |
| `POST /api/auth/logout` | sesi | Hapus sesi. |
| `GET /api/auth/me` | sesi | Profil + peran. |
| `GET /api/health` | publik | Cek aplikasi + koneksi DB. |
| `GET /api/brand` | sesi | Profil brand + target margin. |
| `GET /api/cities` | sesi | Kota asal/tujuan + faktor pasar. |
| `GET /api/products` | sesi | Katalog + dokumen. |
| `GET /api/resellers` | sesi | Daftar calon reseller. |
| `POST /api/pricing/simulate` | sesi | Simulator harga stateless (override harga/ongkir). |
| `GET /api/plans` | sesi | Daftar rencana/versi (ringkas). |
| `GET /api/plans/:id` | sesi | Detail rencana terpadu: status + artefak (kesiapan, harga, skor kota, skor reseller, `reseller_terms`, alokasi, kit, sell-through). |
| `GET /api/plans/:id/approvals` | sesi | Daftar gerbang + payload + status. |
| `GET /api/kits/:id/download` | sesi | Unduh kit PDF. |
| `GET /api/outbox?plan_id=` | sesi | Daftar pesan outbox mock. |
| `GET /api/audit-logs?plan_id=` | sesi | Audit trail. |
| `GET /api/sell-through?plan_id=` | sesi | Rekap sell-through + rekomendasi aturan. |
| `POST /api/scenarios/freight-surge` | owner/admin | Terapkan skenario ongkir; mengembalikan plan versi baru + Gerbang 1. |
| `POST /api/demo/reset` | owner/admin | Reset seluruh data ke baseline seed. |

Endpoint mutasi pemicu orkestrasi agen (`mulai run`, `approve/reject` yang melanjutkan fase agen, timeline agen, analisis agen) berada di lapisan AI Engineering dan wajib memanggil service backend §9.

### 7.3 Kode Error & Status

| Kode | HTTP | Kapan |
|---|---|---|
| `VALIDATION_ERROR` | 400/422 | Input tidak valid (Zod/parameter). |
| `UNAUTHENTICATED` | 401 | Tidak ada sesi valid. |
| `FORBIDDEN` | 403 | Peran tidak berwenang. |
| `NOT_FOUND` | 404 | Resource tidak ada. |
| `GATE_OUT_OF_ORDER` | 409 | Membuat Gerbang 2/3 sebelum gerbang sebelumnya approved. |
| `APPROVAL_NOT_PENDING` | 409 | Approve/reject pada gerbang yang bukan pending/sudah diputuskan. |
| `SNAPSHOT_MISMATCH` | 409 | `snapshot_hash` tidak cocok dengan data rencana. |
| `GATE_NOT_APPROVED` | 409 | Eksekusi/aksi butuh gerbang approved. |
| `PLAN_NOT_EXECUTABLE` | 409 | Plan superseded/tidak layak eksekusi. |
| `INSUFFICIENT_STOCK` | 409 | Stok tidak cukup; tidak ada perubahan parsial. |
| `SCENARIO_NOT_APPLICABLE` | 409 | Skenario ongkir tidak berlaku untuk plan/kota/tarif. |
| `INTERNAL_ERROR` | 500 | Error tak terduga; detail hanya di log server. |

### 7.4 Enum Status Penting

- `users.peran`: `owner | admin | viewer`
- `product_documents.jenis_dokumen`: `bpom | halal | label | uji_kedaluwarsa | bukti_klaim`
- `product_documents.status`: `valid | expired | missing | pending`
- `launch_plans.status`: `draft | awaiting_approval | locked | superseded | rejected`
- `approvals.status`: `pending | approved | rejected | revoked | superseded`
- `stock_allocations.status`: `preview | reserved | released`
- `launch_kits.status`: `generated | failed | superseded`
- `outbox_messages.status`: `queued | sent_mock | superseded`
- `reseller_terms.skema`: `komisi | konsinyasi`; `reseller_terms.status`: `draft | approved | superseded`

---

## 8. Mesin Deterministik & Aturan Bisnis

### 8.1 Pricing (`lib/pricing/engine.ts`)
- `ongkir_unit = max(minimum_charge, tarif_per_kg × berat_kg)` (dibulatkan per komponen).
- `asuransi = round((hpp + kemasan) × insurance_bps / 10000)`.
- `landed_cost = hpp + kemasan + ongkir_unit + asuransi + handling + fulfillment`.
- `margin_brand = (reseller_price − landed_cost) / reseller_price`; `margin_reseller = (srp − reseller_price) / srp`.
- `reseller_price = roundUp(landed_cost / (1 − target_brand), 100)`; `srp = roundUp(reseller_price / (1 − target_reseller), 500)`; target reseller 15–20% (mis. 17,5%).
- Margin aktual dihitung ulang dari nilai bulat; `meets_target = margin_brand ≥ target_brand` **dan** `margin_reseller ∈ [1500, 2000] bps`.
- Simulator `POST /api/pricing/simulate` memakai fungsi yang sama dengan override harga/ongkir.
- Seed wajib: margin basis 3 kota ≥ 20%; ongkir Makassar +35% membuat minimal satu SKU Makassar < 20% (dijaga test).

### 8.2 Readiness (`lib/readiness/rules.ts`)
- Checklist per SKU: izin edar valid, label lengkap, halal bila disyaratkan kota, bukti klaim, sisa masa simpan ≥60% atau ≥180 hari, dokumen tidak kedaluwarsa.
- Output: `lolos` atau temuan `blocked`/`warning`. SKU blocked tidak masuk katalog ekspansi kota, tidak dihitung/ditawarkan di pricing kota, dan tampil sebagai diblokir + alasan.
- Aturan tidak dapat ditimpa pemanggil/LLM.

### 8.3 Skor Kota (`lib/market/scoring.ts`)
Total 0–100: permintaan 30%, kompetisi (terbalik) 20%, kekuatan kanal 20%, kepadatan mitra 15%, keterjangkauan logistik 15%. Output total, rincian faktor, alasan singkat; urutan kota mengikuti total.

### 8.4 Skor Reseller (`lib/resellers/scoring.ts`)
Bobot: kapasitas 25%, kecocokan tipe/kanal 20%, rekam jejak 20%, gudang 15%, termin pembayaran 10%, responsivitas 10%. Ambang rekomendasi 60; maksimal 2 reseller per kota; sisanya ditandai cadangan.

### 8.5 Alokasi Stok (`lib/allocation/engine.ts`)
- Pool ekspansi per SKU = `stok − safety_stock` (safety 20% stok atau minimal 30 unit).
- Bobot kota = skor kota × kapasitas reseller terpilih.
- Alokasi integer metode sisa terbesar, minimum 12 unit per pasangan reseller–SKU bila memungkinkan, dibatasi kapasitas dan pool.
- Total alokasi per SKU tidak pernah melebihi pool; kebutuhan kas = `Σ(qty × landed_cost per kota)`.
- Hanya preview sampai eksekusi setelah Gerbang 3.

### 8.6 Tiga Gerbang & Snapshot Hash (`lib/approvals/*`)
- `approvals` imutabel per snapshot; `snapshot_hash` SHA-256 berantai: Gerbang 2 memuat hash Gerbang 1, Gerbang 3 memuat hash Gerbang 2.
- Urutan: Gerbang 2 hanya boleh dibuat bila Gerbang 1 `approved` pada plan sama; Gerbang 3 setelah Gerbang 2. Pelanggaran → `409 GATE_OUT_OF_ORDER`.
- Hanya `owner` yang boleh approve/reject. Approve memverifikasi status `pending` dan kecocokan hash; approve ganda → `409 APPROVAL_NOT_PENDING`; hash tidak cocok → `409 SNAPSHOT_MISMATCH`.
- `assertPlanExecutable(planId)` memeriksa: plan tidak `superseded`, ketiga approval `approved` pada plan sama, hash berantai cocok dengan data plan. Dipanggil di dalam transaksi sebelum eksekusi mengubah apa pun.
- Setiap keputusan/penolakan/pencabutan menulis `audit_logs`.

### 8.7 Eksekusi (`lib/execution/service.ts`)
- Transaksi: lock baris plan (`FOR UPDATE`) → verifikasi guard → set `locked` → sisipkan `stock_allocations` `reserved` setelah cek ulang ketersediaan → seed `sell_through` sintetis → tulis `outbox_messages` mock → commit + audit.
- Kit PDF dibuat setelah commit (atau alur sama) idempoten per `(plan_id, city_id, versi)` dengan constraint unik; kegagalan menandai `launch_kits.status = failed` dan dapat diulang tanpa menggandakan stok/outbox.
- `executePlan` dua kali pada plan `locked` mengembalikan hasil sama tanpa duplikasi.
- Stok tidak cukup → `409 INSUFFICIENT_STOCK` tanpa perubahan parsial.

### 8.8 Freight Surge & Replan (`lib/scenario/freight-surge.ts`)
- Validasi kota tujuan, persen 1–100; default Makassar +35%.
- Buat versi tarif baru di `logistics_rates`, nonaktifkan versi lama, catat audit.
- Plan target `superseded`; approval `pending`/`approved` → `revoked` (alasan `freight_surge`). Bila plan `locked`: alokasi kota terdampak `released`; kit & outbox kota terdampak `superseded`; stok kembali tersedia.
- Buat plan versi baru (`supersedes_plan_id`): salin artefak kota/SKU tidak terdampak; hitung ulang harga (dan skor kota) area terdampak; siapkan artefak baru.
- Rekomendasi deterministik di payload Gerbang 1: `price_adjust` bila margin brand dapat dipulihkan ke target dengan margin reseller ≥15% dan kenaikan SRP ≤15%; selain itu `delay_city`. Alternatif lain (mis. micro-fulfillment) hanya ditampilkan sebagai evaluasi.
- Buat Gerbang 1 `pending` untuk plan versi baru; setelah approved, alur normal berlanjut ke Gerbang 2 dan 3 versi baru.

### 8.9 Sell-through (`lib/sellthrough/service.ts`)
- Seed penjualan sintetis minggu 1–2 deterministik setelah eksekusi; `rate = terjual / teralokasi`.
- Rekomendasi aturan: ≥70% restok; 40–69% pantau; <40% lambat/perlu promosi. Tidak memakai LLM.

---

## 9. Service untuk AI Engineering & UI

| Kebutuhan lapisan agen/UI | Service backend |
|---|---|
| Katalog, stok, dokumen | `catalog.getBrand/getCities/getProducts/getResellers` |
| Audit kesiapan (stateless) | `readiness.audit(productId, cityId)` |
| Tarif logistik mock | `adapters.logistics.getActiveRates()` |
| Hitung landed cost (stateless) | `pricing.compute(...)` |
| Skor kota (stateless) | `market.scoreCities(...)` |
| Skor reseller & alokasi preview | `resellers.score(...)`, `allocation.preview(...)` / `prepareResellerAllocation(planId)` |
| Menyiapkan rencana + Gerbang 1 | `plans.preparePlan(...)` |
| Membuat gerbang berikutnya | `approvals.createGate(planId, gate, payload)` |
| Keputusan manusia | `approvals.approveGate(gateId, actor, comment)` / `rejectGate(...)` |
| Eksekusi setelah Gerbang 3 | `execution.executePlan(planId, actor)` |
| Skenario ongkir | `scenario.applyFreightSurge(...)` |
| Rekap sell-through | `sellthrough.summary(planId)` |
| Detail rencana untuk UI | `plans.getPlanDetail(planId)` |

Skema aktor (`actor`) diteruskan ke service; service memvalidasi peran terhadap tabel `users`, bukan klaim klien.

---

## 10. Alur Utama & Penanganan Error

### 10.1 Siklus Rencana → Tiga Gerbang → Eksekusi
1. `preparePlan({ brandId, createdBy, goal })`: hitung kesiapan, harga, skor kota; simpan `launch_plans` v1 + artefak; buat Gerbang 1 `pending` + `snapshot_hash`.
2. Setelah Gerbang 1 `approved`, AI Engineering menjalankan lokalisasi (miliknya) lalu `createGate(planId, 2, payload)`; backend memvalidasi urutan, menghitung hash berantai, menyimpan Gerbang 2 `pending`.
3. Setelah Gerbang 2 `approved`, AI Engineering memanggil `prepareResellerAllocation(planId)` (menyimpan skor reseller, `reseller_terms`, alokasi preview) lalu `createGate(planId, 3, payload)` dengan payload memuat `reseller_terms`; backend menyimpan Gerbang 3 `pending`.
4. Setelah Gerbang 3 `approved`, AI Engineering memanggil `executePlan(planId, actor)`.
5. `applyFreightSurge({ planId?, cityId?, increasePct? })` dapat dipanggil selama plan belum `superseded`; hasilnya plan versi baru dengan Gerbang 1 `pending`.

### 10.2 Error & Rollback
- Semua error memakai envelope `{error:{code,message,details?}}`.
- Validasi input di route handler → `VALIDATION_ERROR`; service mengembalikan error domain dengan kode 409 yang spesifik.
- Transaksi approval+audit dan eksekusi stok wajib rollback penuh bila gagal; tidak ada perubahan parsial.
- Detail internal/stack hanya di-log server untuk 500, tidak pernah di respons.
- Diagram alur: [`activity.drawio`](../diagrams/activity.drawio), [`sequence.drawio`](../diagrams/sequence.drawio), [`dfd.drawio`](../diagrams/dfd.drawio), spesifikasi per use case di `docs/use-case-specification.md`.

---

## 11. Keamanan & Akses Data

- Sesi Supabase Auth dibaca di server; cookie httpOnly; peran dari `users`; guard `requireUser`/`requireRole` per route handler.
- RLS deny-all untuk anon di semua tabel domain; tidak ada policy anon; akses domain hanya via service role server.
- Validasi input/output Zod di batas HTTP dan payload tool; tidak ada data pengguna dipercaya mentah.
- Secret hanya di env server; `.env.local` tidak di-commit; `.env.example` hanya placeholder.
- File PDF kit disimpan di bucket privat `kits`; unduhan melalui route handler yang memeriksa sesi.
- `DEMO_MODE`/data sintetis: tidak ada PII nyata; kontak `@example.test`; label mock pada output adaptor.
- Prinsip: komponen visual dan lapisan agen tidak boleh mengakses DB langsung atau menyimpan logika harga/approval.

---

## 12. Deployment & Operasi Demo

- Dua project Supabase bila memungkinkan: dev/test dan produksi; Vercel terhubung ke repositori GitHub.
- DB produksi dimigrasi + seed sekali; RLS deny-all; bucket Storage `kits` privat.
- Env Vercel backend: Supabase URL/anon/service role, `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_APP_URL`, `DEMO_MODE=true`, `DEMO_PASSWORD` (seed).
- Route PDF/orchestrator memakai runtime Node.js; koneksi `postgres.js` singleton dengan `prepare:false` untuk pooler.
- Karena DB demo dipakai bersama pengunjung, reset demo (`POST /api/demo/reset`, owner/admin) wajib didokumentasikan dan diuji; lapisan AI Engineering sebaiknya membatasi satu run aktif.
- Aplikasi live dan sehat sampai 19 Januari 2027.

---

## 13. Keputusan Arsitektur (ADR)

| ID | Keputusan | Alasan | Konsekuensi |
|---|---|---|---|
| **ADR-01** | HTTP memakai Next.js Route Handlers di `app/api/**`; logika di `lib/**` | Satu framework untuk web + API, route tipis mudah dites | Tidak memakai NestJS; disiplin pemisahan route/service wajib dijaga |
| **ADR-02** | Akses data via Supabase Postgres + `postgres.js` (`sql.begin`), migrasi SQL bernomor | Transaksi approval+audit dan reservasi stok butuh kontrol SQL; menghindari RPC SQL | Tidak memakai ORM penuh; query & migrasi ditulis/ditinjau manual |
| **ADR-03** | Supabase Auth (`@supabase/ssr`) + tabel `users` untuk peran | Auth terkelola, cookie httpOnly, peran lokal untuk RBAC | 3 akun demo dibuat lewat Admin API saat seed; sesi dicek tiap handler |
| **ADR-04** | RLS deny-all untuk anon di semua tabel domain | Anon key tidak bisa membaca/menulis tabel domain; data hanya lewat server | Semua akses domain wajib server/service role; tidak ada client DB langsung |
| **ADR-05** | Uang integer rupiah, persen bps, fungsi murni | Menghindari floating-point; hasil deterministik & dapat diuji | Semua operasi pembulatan eksplisit; unit test wajib |
| **ADR-06** | Approval imutabel per snapshot + SHA-256 berantai | Perubahan data apa pun membuat approval lama tidak sah; audit kuat | Perubahan kondisi harus membuat plan versi baru; hash canonicalisation harus stabil |
| **ADR-07** | Versi rencana di `launch_plans` (`version`, `supersedes_plan_id`) | Replan bersih, audit trail utuh | Artefak lama tidak diubah; query harus memilih versi terbaru |
| **ADR-08** | Semua adaptor eksternal mock berlabel `source: synthetic` | Demo tidak bergantung layanan pihak ketiga; batasan lomba | Tidak ada integrasi logistik/email/pasar nyata pada MVP |
| **ADR-09** | PDF memakai `@react-pdf/renderer` di server (runtime Node.js), bucket privat `kits` | File tidak ikut bundle; unduhan terautentikasi; cukup untuk serverless | Route PDF wajib runtime Node.js; kegagalan ditandai `failed` dapat diulang |
| **ADR-10** | Status disimpan sebagai `text + CHECK`, bukan enum PostgreSQL | Mudah dievolusi saat kontrak berubah | Validasi daftar nilai ada di CHECK + Zod/service |
| **ADR-11** | `reseller_terms` entitas tersendiri per `(plan, reseller)` | Skema komisi/konsinyasi adalah bagian yang disetujui Gerbang 3 dan perlu terstruktur | Menambah artefak+payload Gerbang 3; ikut hash snapshot |
| **ADR-12** | Rekomendasi freight surge deterministik (`price_adjust`/`delay_city`) | Dapat diuji, tidak bergantung LLM; alternatif hanya evaluasi | Aturan batas margin reseller ≥15% & kenaikan SRP ≤15% harus diuji |
| **ADR-13** | Seed/reset idempoten dengan UUID tetap untuk data seed | Kontrak test stabil dan demo dapat diulang | Seed/reset harus menjaga referensi UUID tetap |

---

## 14. Strategi Pengujian & Coverage

- **Unit (Vitest, tanpa DB):** pricing, readiness, skor kota/reseller, alokasi, snapshot hash, guard state machine, aturan rekomendasi surge, rekomendasi sell-through.
- **Integration (`RUN_DB_TESTS=1`, env-gated):** seed → `preparePlan` → `createGate`/approve berurutan → `prepareResellerAllocation` → `executePlan` → verifikasi stok/PDF/outbox/sell-through/audit → eksekusi ulang idempoten → pelanggaran urutan/peran → `applyFreightSurge` setelah locked → reset. Jalankan di Supabase dev atau reset setelah selesai.
- **Smoke (`scripts/smoke-backend.ts`):** memanggil service/HTTP untuk siklus penuh tanpa LLM dan endpoint baca/scenario/reset terhadap lokal/live.
- **Coverage:** minimal **70%** kode backend (di luar file generated, data seed statis, konfigurasi build); semua modul murni wajib tercakup.
- **E2E UI & agen:** di luar backend (tanggung jawab frontend/AI Engineering).

---

## 15. Risiko & Asumsi

- Kredensial Supabase belum tersedia → WP1 tertunda; mesin murni + unit test bisa berjalan tanpa DB.
- Ketidakcocokan kontrak dengan AI Engineering → kunci `docs/contracts.md` dan `architecture-essentials.md`; perubahan lewat planner.
- AI Engineering mengubah data tanpa service → guard terlewati; mitigasi RLS + akses DB hanya backend.
- State demo berubah oleh pengunjung → reset demo owner/admin + seed idempoten.
- Race condition stok/eksekusi ganda → transaksi + `FOR UPDATE` + cek ulang + unique constraint + idempotensi.
- PDF gagal di serverless → runtime Node.js; status `failed` dapat diulang; template ringkas cadangan.
- Waktu mepet → ikuti urutan WP; potong P1/P2; code freeze 5 Jan 10.00 WIB.

---

## 16. Rujukan

- `README.md` — visi produk, fitur, workflow, struktur repo, tim.
- `docs/backend-plan.md` — rencana backend lengkap, WP, risiko.
- `docs/contracts.md` — kontrak data/API detail (bertahap; saat ini memuat `reseller_terms`).
- `docs/use-case-specification.md` — 29 spesifikasi use case backend.
- `docs/diagrams/cdm.drawio`, `pdm.drawio`, `erd.drawio`, `cdm-ai-engineering.drawio` — model data.
- `docs/diagrams/usecase.drawio`, `activity.drawio`, `dfd.drawio`, `sequence.drawio` — perilaku dan alur.
- `docs/diagrams/images/` — PNG hasil ekspor seluruh diagram.
