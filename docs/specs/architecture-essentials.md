# Architecture Essentials — Backend (Wajib Dibaca Executor)

> **Fase aktif:** Backend WP0–WP6. Fokus: fondasi backend, mesin deterministik, rencana & tiga gerbang, eksekusi transaksional, skenario ongkir, read API, test/smoke/coverage, deploy Vercel + Supabase.
> **Lingkup:** backend saja. AI Engineering (orkestrator, LLM, `agent_runs`, `agent_steps`, `localizations`, endpoint pemicu agen) dan frontend berada di luar kepemilikan backend dan hanya ditandai batasnya.
> **Dokumen kanonik:** `docs/specs/architecture.md` dan `docs/specs/prd.md`. Jika dokumen ini berbeda, ikuti dokumen kanonik dan laporkan ke planner.

---

## 1. Stack & Perintah Utama

- **Stack target:** Next.js App Router (route handler di `app/api/**`), TypeScript, Supabase Postgres via `postgres` (postgres.js), Supabase Auth (`@supabase/ssr`), Supabase Storage bucket privat `kits`, Zod, `@react-pdf/renderer`, Vitest, Playwright (E2E di luar backend), deploy Vercel + Supabase.
- **Versi dependency belum dikunci** sampai scaffold WP1; jangan mengarang versi. `package.json` saat ini kosong.
- **Data & angka:** uang = `integer` rupiah; persen = `integer` bps; skor input `integer 0..100`; skor terhitung `numeric(5,2)`; status `text + CHECK`.

```bash
npm run dev
npm run build && npm run start
npm run db:migrate
npm run db:seed          # idempoten; 1 brand, 3 SKU, 4 kota, 12 reseller, 3 akun demo
npm run db:reset         # truncate + seed baseline
npm test                 # unit Vitest
npm run test:e2e         # E2E (frontend/QA, di luar backend)
# integration: RUN_DB_TESTS=1; smoke: scripts/smoke-backend.ts
```

**Env backend:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY` (server saja), `DATABASE_URL` (pooler, `prepare:false`), `DIRECT_URL` (migrasi/seed), `NEXT_PUBLIC_APP_URL`, `DEMO_MODE`, `DEMO_PASSWORD` (seed saja). Env LLM milik AI Engineering.

---

## 2. Batas Kepemilikan

| Agent | Milik (write) | Larangan |
|---|---|---|
| **planner** | `docs/specs/**`, `docs/contracts.md`, dokumen desain/kontrak | Menulis kode aplikasi. |
| **backend** | `app/api/**` (kecuali `app/api/agent/**`), `lib/**` (kecuali `lib/agent/**`), `db/**`, `scripts/smoke-backend.ts`, `tests/unit/**`, `tests/integration/**` | Mengubah `docs/specs/**`, `components/**`, `app/(auth|dashboard)/**`, `.opencode/**`. |
| **AI Engineering** (workstream tim terpisah) | `lib/agent/**`, `app/api/agent/**`, tabel `agent_runs`/`agent_steps`/`localizations` (migrasi diajukan lewat backend/planner) | Menulis langsung ke tabel domain; melewati service/guard backend; memegang kredensial DB. |
| **frontend** (di luar scope fase ini) | `app/(auth)/**`, `app/(dashboard)/**`, `components/**`, `tests/e2e/**` | Mengubah backend/db/docs/specs. |
| **validator** | `.workflow` tidak dipakai; laporan review di chat/PR | Menulis kode aplikasi; hanya verifikasi & lapor PASS/FAIL. |
| **researcher** | catatan riset eksternal (chat/dokumen terpisah bila diminta) | Menulis kode aplikasi. |

**Aturan kontrak:** path (`/api`), method, nama field JSON, envelope, kode error, enum, RBAC, dan invariant di dokumen ini **tidak boleh diubah sepihak**. Perubahan kontrak harus lewat planner dan diperbarui di `architecture.md` + `architecture-essentials.md` (+ `prd.md` bila AC berubah).

---

## 3. Kontrak API Final (Backend)

Envelope sukses: `{ "data": ... }` · envelope error: `{ "error": { "code", "message", "details"? } }`.
Semua endpoint selain `GET /api/health` dan `POST /api/auth/login` butuh sesi cookie httpOnly. Aktor/peran divalidasi dari tabel `users`, bukan klaim klien.

| Method | Path | Akses | Error utama |
|---|---|---|---|
| `POST` | `/api/auth/login` | publik | `400`, `401` |
| `POST` | `/api/auth/logout` | sesi | `401` |
| `GET` | `/api/auth/me` | sesi | `401` |
| `GET` | `/api/health` | publik | `500` |
| `GET` | `/api/brand` | sesi | `401` |
| `GET` | `/api/cities` | sesi | `401` |
| `GET` | `/api/products` | sesi | `401` |
| `GET` | `/api/resellers` | sesi | `401` |
| `POST` | `/api/pricing/simulate` | sesi | `400`, `401` |
| `GET` | `/api/plans` | sesi | `401` |
| `GET` | `/api/plans/:id` | sesi | `401`, `404` |
| `GET` | `/api/plans/:id/approvals` | sesi | `401`, `404` |
| `GET` | `/api/kits/:id/download` | sesi | `401`, `404` |
| `GET` | `/api/outbox?plan_id=` | sesi | `400`, `401` |
| `GET` | `/api/audit-logs?plan_id=` | sesi | `400`, `401` |
| `GET` | `/api/sell-through?plan_id=` | sesi | `400`, `401`, `404` |
| `POST` | `/api/scenarios/freight-surge` | owner/admin | `400`, `401`, `403`, `409` |
| `POST` | `/api/demo/reset` | owner/admin | `401`, `403` |

**RBAC:** `owner` = semua baca + approve/reject/revoke gerbang + skenario + reset; `admin` = baca + skenario + reset; `viewer` = baca saja. Approve/reject **hanya owner**.

**Kode error:** `VALIDATION_ERROR` (400/422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `GATE_OUT_OF_ORDER` / `APPROVAL_NOT_PENDING` / `SNAPSHOT_MISMATCH` / `GATE_NOT_APPROVED` / `PLAN_NOT_EXECUTABLE` / `INSUFFICIENT_STOCK` / `SCENARIO_NOT_APPLICABLE` (409), `INTERNAL_ERROR` (500). `500` tidak membocorkan stack/secret.

**Enum status:** `users.peran` `owner|admin|viewer`; `product_documents.jenis_dokumen` `bpom|halal|label|uji_kedaluwarsa|bukti_klaim`; `product_documents.status` `valid|expired|missing|pending`; `launch_plans.status` `draft|awaiting_approval|locked|superseded|rejected`; `approvals.status` `pending|approved|rejected|revoked|superseded`; `stock_allocations.status` `preview|reserved|released`; `launch_kits.status` `generated|failed|superseded`; `outbox_messages.status` `queued|sent_mock|superseded`; `reseller_terms.skema` `komisi|konsinyasi`, `reseller_terms.status` `draft|approved|superseded`.

---

## 4. Model Data & Invariant Wajib

- **21 tabel domain backend** (`users`, `brands`, `cities`, `products`, `product_documents`, `knowledge_sources`, `city_requirements`, `logistics_rates`, `resellers`, `launch_plans`, `approvals`, `audit_logs`, `reseller_terms`, `readiness_audits`, `pricing_scenarios`, `city_scores`, `reseller_scores`, `stock_allocations`, `launch_kits`, `outbox_messages`, `sell_through`) + tabel AI Engineering di luar backend.
- **RLS deny-all** untuk anon di semua tabel domain; akses domain hanya via server/service role. Komponen visual/lapisan agen tidak memegang kredensial DB.
- **Stok:** `stok tersedia = products.stok − Σ stock_allocations.qty(status='reserved')`; stok tidak pernah minus; total reservasi ≤ pool; transaksi `sql.begin` + `FOR UPDATE`.
- **Uang & persen:** semua uang `integer` rupiah; persen `integer` bps; fungsi pricing/readiness/scoring/allocation murni & deterministik.
- **Approval:** `snapshot_hash` SHA-256 berantai (G2 memuat G1, G3 memuat G2); approval imutabel per snapshot; perubahan kondisi → plan versi baru (`supersedes_plan_id`), plan lama `superseded`.
- **Gerbang:** urutan 1→2→3; `createGate` G2 hanya jika G1 approved pada plan sama, G3 setelah G2 (`409 GATE_OUT_OF_ORDER`); approve hanya owner, cek status `pending` & hash (`409 APPROVAL_NOT_PENDING` / `409 SNAPSHOT_MISMATCH`).
- **Eksekusi:** `assertPlanExecutable` di dalam transaksi sebelum perubahan apa pun: plan tidak superseded, 3 gerbang approved di plan sama, hash cocok. `executePlan` idempoten; panggilan ulang mengembalikan hasil sama tanpa duplikasi; stok kurang → `409 INSUFFICIENT_STOCK` tanpa perubahan parsial.
- **Artefak rencana:** `readiness_audits`, `pricing_scenarios`, `city_scores`, `reseller_scores`, `reseller_terms`, `stock_allocations`, `launch_kits`, `outbox_messages`, `sell_through` terikat `plan_id`; `reseller_terms` unik per `(plan_id, reseller_id)`; `sell_through` unik per `(plan_id, reseller_id, city_id, product_id, periode)`.
- **Mock:** semua adaptor eksternal (logistik, outbox, pasar, penjualan) mock berlabel `synthetic`; kontak `@example.test`.
- **LLM tidak menghitung uang/skor/alokasi** dan tidak boleh menimpa aturan kesiapan.

---

## 5. Rumus & Aturan Deterministik Kunci

- **Pricing:** `ongkir_unit = max(minimum_charge, tarif_per_kg × berat_kg)`; `asuransi = round((hpp + kemasan) × insurance_bps / 10000)`; `landed = hpp + kemasan + ongkir_unit + asuransi + handling + fulfillment`; `reseller_price = roundUp(landed / (1 − target_brand), 100)`; `srp = roundUp(reseller_price / (1 − target_reseller), 500)` (target reseller 15–20%, mis. 17,5%); `margin_brand = (reseller_price − landed)/reseller_price`; `margin_reseller = (srp − reseller_price)/srp`; `meets_target = brand ≥ target_brand && reseller ∈ [1500, 2000] bps`. Seed: basis 3 kota ≥ 20%, surge Makassar +35% membuat min. 1 SKU < 20%.
- **Readiness:** izin edar valid, label lengkap, halal bila disyaratkan kota, bukti klaim, sisa masa simpan ≥60% atau ≥180 hari, dokumen tidak kedaluwarsa. Blocked → tidak masuk katalog/pricing kota.
- **Skor kota:** permintaan 30%, kompetisi terbalik 20%, kekuatan kanal 20%, kepadatan mitra 15%, keterjangkauan logistik 15%; total 0–100 + rincian + alasan.
- **Skor reseller:** kapasitas 25%, tipe/kanal 20%, rekam jejak 20%, gudang 15%, termin 10%, responsivitas 10%; rekomendasi ≥60, maks 2/kota, sisanya cadangan.
- **Alokasi:** pool = stok − safety (20% stok atau min 30); bobot kota = skor kota × kapasitas reseller; integer metode sisa terbesar; min 12/pasangan reseller–SKU bila memungkinkan; dibatasi kapasitas & pool; kebutuhan kas = Σ(qty × landed_cost); hanya preview sampai eksekusi.
- **Freight surge:** default Makassar +35%, persen 1–100; tarif versi baru + nonaktifkan lama; plan superseded; approvals pending/approved → revoked (`freight_surge`); jika locked → alokasi kota terdampak `released`, kit/outbox `superseded`, stok kembali; salin artefak tidak terdampak + hitung ulang area terdampak; plan baru + G1 pending; rekomendasi `price_adjust` bila margin brand pulih dengan margin reseller ≥15% & kenaikan SRP ≤15%, selain itu `delay_city`.
- **Sell-through:** seed minggu 1–2 deterministik setelah eksekusi; `rate = terjual / teralokasi`; ≥70% restok, 40–69% pantau, <40% lambat/promosi.

---

## 6. Definition of Done (Backend)

- [ ] Skema + RLS deny-all + migrasi + seed + reset idempoten (`db:reset` dua kali sukses); 3 akun demo login sesuai peran.
- [ ] Semua endpoint §3 mengembalikan envelope & kode error sesuai; RBAC ditegakkan (viewer/admin tidak bisa approve; non-owner `403`; tanpa sesi `401`).
- [ ] Mesin deterministik lengkap + unit test (pricing, readiness, skor kota/reseller, alokasi, snapshot hash, guard, rekomendasi surge/sell-through); angka seed memenuhi narasi margin/surge.
- [ ] Tiga gerbang + hash berantai + guard + audit log; pelanggaran urutan/peran/hash → 409/403/401 yang tepat.
- [ ] `executePlan` transaksional, idempoten, stok tidak minus, kit PDF tersimpan di bucket privat & dapat diunduh, outbox mock + sell_through sintetis tersimpan.
- [ ] `applyFreightSurge` (default Makassar +35%) mencabut approval lama, merilis sumber daya terdampak, membuat plan versi baru + Gerbang 1 pending + rekomendasi.
- [ ] Integration test (`RUN_DB_TESTS=1`) alur penuh lulus; smoke backend (`scripts/smoke-backend.ts`) lulus lokal/live; coverage backend ≥ 70%.
- [ ] Error tidak membocorkan stack/secret; `.env.example` placeholder; tidak ada secret di repo.
- [ ] Deploy Vercel + Supabase live; health check + reset demo bekerja; aplikasi sehat s.d. 19 Januari 2027.
- [ ] Dokumen terkait (`README.md`, `docs/contracts.md`, `docs/specs/*`) tidak bertentangan dengan implementasi; pelanggaran kontrak dilaporkan ke planner.

**Validator:** verifikasi AC P0 `docs/specs/prd.md` §5, jalankan build/test/integration/smoke/coverage, cek kontrak & RBAC, lalu tulis `PASS`/`FAIL` beserta bukti.
