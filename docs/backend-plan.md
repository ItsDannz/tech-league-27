# Rencana Pembangunan Backend — Lintasara Nasional

**Tanggal:** 31 Desember 2026  
**Pemilik:** A (Tech Lead — Backend)  
**Target:** backend lengkap dan ter-deploy paling lambat Senin, 4 Januari 2027; _code freeze_ Selasa, 5 Januari 2027 pukul 10.00 WIB.  
**Rujukan:** `README.md` (§12, §13), `docs/contracts.md` (menyusul).

> **Batas lingkup:** dokumen ini **hanya backend**. AI Engineering — orkestrator agen, integrasi LLM, prompt, _tool registry_, _fallback_ LLM, penyusunan timeline agen, dan endpoint pemicu run/approve — dikerjakan bertiga (A, B, C) dan **tidak termasuk** di sini. Backend hanya menyediakan service, data, dan penegakan aturan yang dipanggil oleh lapisan AI Engineering dan UI.

---

## 1. Batas Lingkup

### Di dalam backend (dokumen ini)
- Fondasi Next.js, konfigurasi, keamanan, Auth + RBAC, koneksi database.
- Skema database, migrasi, seed sintetis, reset demo.
- Mesin deterministik: kesiapan produk, logistik mock, harga _landed_ & margin, skor kota, skor reseller, alokasi stok, _sell-through_.
- Layanan rencana: `preparePlan`, penyimpanan artefak per rencana, detail rencana.
- Layanan persetujuan: pembuatan gerbang, hash snapshot berantai, approve/reject/revoke, penegakan urutan & guard eksekusi, audit log.
- Layanan eksekusi: kunci rencana, reservasi stok transaksional, kit PDF, outbox mock, seed _sell-through_.
- Skenario kenaikan ongkir: versi tarif baru, replan deterministik, pencabutan persetujuan, versi rencana baru.
- Endpoint backend untuk UI (baca data, simulator, artefak, skenario, reset) dan kontrak service untuk AI Engineering.
- Unit test, integration test, smoke test backend, deploy Vercel + Supabase.

### Di luar backend (milik AI Engineering)
- Orkestrator agen, pemanggilan LLM (Vercel AI SDK/Gemini), prompt, _tool registry_ & skema tool, _fallback_ LLM.
- `localize_offer` (draf lokalisasi berbahasa oleh LLM) — backend hanya menyimpan payload yang diserahkan ke gerbang.
- Tabel & logika `agent_runs`, `agent_steps`, timeline agen, narasi agen.
- Endpoint pemicu `mulai run`, `approve/reject` yang menjalankan fase agen berikutnya, dan analisis _sell-through_ berbasis agen.
- UI, proposal, poster, video, dan materi lomba lainnya.

Backend tidak bergantung pada AI Engineering. Sebaliknya, AI Engineering memanggil service backend dan wajib melewati penegakan gerbang di backend.

---

## 2. Sasaran & Definisi Selesai

Backend selesai jika seluruh kebutuhan domain dapat dipakai lewat service/API tanpa UI dan tanpa LLM:

1. Login 3 peran demo (`owner`, `admin`, `viewer`) dengan RBAC ditegakkan di backend.
2. `npm run db:seed` / `npm run db:reset` idempoten: 1 brand, 3 SKU, 1 kota asal + 3 kota tujuan, 12 reseller, tarif, aturan, dan 3 akun demo.
3. Semua angka uang, margin, skor, dan alokasi dihitung deterministik (integer rupiah, persen basis points) dan tercakup unit test.
4. `preparePlan` menyimpan artefak rencana versi 1 (kesiapan, harga, skor kota) dan membuat **Gerbang 1 pending** dengan snapshot hash.
5. Urutan tiga gerbang ditegakkan di service: tidak ada pembuatan Gerbang 2/3 di luar urutan, tidak ada eksekusi tanpa tiga persetujuan sah pada snapshot yang sama; pelanggaran → error 409.
6. `executePlan` setelah Gerbang 3 disetujui: mengunci rencana, mereservasi stok secara transaksional (stok tidak pernah minus), membuat kit PDF di Storage, mengisi outbox mock, mencatat audit, dan men-seed _sell-through_ sintetis; idempoten bila dipanggil ulang.
7. `applyFreightSurge` (default Makassar +35%): membuat versi tarif baru, menghitung ulang harga, mencabut persetujuan lama, merilis sumber daya terdampak, membuat versi rencana baru + Gerbang 1 pending, dan mencatat audit.
8. Read API untuk UI dan `scripts/smoke-backend.ts` lulus terhadap service/HTTP; aplikasi ter-deploy di Vercel + Supabase dan aktif sampai 19 Januari 2027.

---

## 3. Keputusan Arsitektur yang Diusulkan

| Area | Keputusan | Alasan |
|---|---|---|
| HTTP | **Next.js Route Handlers** di `app/api/**`; logika bisnis di `lib/**` | Route handler tipis (auth → Zod → service → response), mudah dites dan dipakai B/AI Engineering |
| Akses data | **Supabase Postgres via `postgres` (postgres.js)** dengan `DATABASE_URL`; transaksi `sql.begin` | Approval + audit dan eksekusi stok butuh transaksi; menghindari banyak RPC SQL |
| Auth | **Supabase Auth** (`@supabase/ssr`, cookie httpOnly) + tabel `users` untuk peran | Tiga akun demo di-seed lewat Admin API; sesi dicek di tiap route handler |
| Keamanan DB | RLS _deny-all_ untuk anon di semua tabel domain; akses domain hanya dari server | Anon key tidak dapat membaca/menulis tabel domain |
| Uang & persen | Rupiah **integer**, persen **basis points (bps)**, pembulatan eksplisit, fungsi murni | Tidak ada floating-point untuk uang; hasil dapat diuji |
| Persetujuan | `approvals` imutabel per snapshot; `snapshot_hash` SHA-256 berantai (Gerbang 2 memuat hash Gerbang 1, Gerbang 3 memuat hash Gerbang 2) | Perubahan data apa pun membuat persetujuan lama tidak sah |
| Versi rencana | Tabel `launch_plans` dengan `version`; replan membuat versi baru dan menandai versi lama `superseded` | Replan bersih, dapat diaudit, riwayat utuh |
| Artefak rencana | Disimpan per `plan_id` dan tidak diubah setelah gerbang terkait dibuat | Snapshot yang disetujui dapat diverifikasi ulang |
| Eksternal | Semua adaptor mock: logistik, outbox, pasar, penjualan; label `source: "synthetic"` | Batasan guidebook |
| PDF | `@react-pdf/renderer` di server (runtime Node.js), unggah ke bucket privat Supabase Storage `kits`, unduh lewat route handler | File tidak ikut bundle; unduhan terautentikasi |
| Migration | File SQL bernomor di `db/schema/` + tabel `schema_migrations`; dijalankan script `db:migrate` | Migrasi milik backend; AI Engineering mengajukan perubahan lewat backend |
| ID | UUID tetap untuk data seed; UUID acak untuk plan/approval/step/artefak | Kontrak stabil untuk B dan test |

**Env backend:** `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`, `DATABASE_URL` (pooler runtime, `prepare:false`), `DIRECT_URL` (sesi/direct untuk migrasi & seed), `NEXT_PUBLIC_APP_URL`, `DEMO_MODE`, `DEMO_PASSWORD` (hanya seed). Env LLM milik AI Engineering.

---

## 4. Peta Modul & File

```text
db/
  schema/0001_init.sql          # tabel, index, constraint, RLS deny-all
  seed/data.ts                  # dataset sintetis kanonik (UUID tetap)
  seed/seed.ts                  # migrate + seed idempoten (npm run db:seed)
  seed/reset.ts                 # truncate + seed ulang (npm run db:reset)
lib/
  db/client.ts                  # singleton postgres.js
  auth/session.ts               # baca sesi Supabase + muat peran
  auth/guard.ts                 # requireUser / requireRole
  http/response.ts              # amplop sukses/gagal + mapping error
  validation/schemas.ts         # skema Zod request/response
  catalog/service.ts            # brand, kota, produk + dokumen, reseller (baca)
  pricing/engine.ts             # murni: landed cost, margin, simulasi
  pricing/service.ts            # persist pricing_scenarios + simulator
  readiness/rules.ts            # murni: audit kesiapan per SKU x kota
  readiness/service.ts
  market/scoring.ts             # murni: skor kota
  resellers/scoring.ts          # murni: skor reseller
  allocation/engine.ts          # murni: alokasi stok + kebutuhan kas
  approvals/snapshot.ts         # canonical JSON + hash berantai
  approvals/service.ts          # buat gerbang, approve/reject/revoke, guard
  plans/service.ts              # preparePlan, prepareResellerAllocation, detail rencana
  execution/service.ts          # kunci rencana, reservasi stok, orkestrasi artefak
  scenario/freight-surge.ts     # versi tarif, replan, pencabutan persetujuan
  adapters/logistics.ts         # tarif mock + versi tarif
  adapters/outbox.ts            # tulis outbox mock
  adapters/storage.ts           # unggah/unduh PDF Supabase Storage
  kits/render.tsx               # template PDF kit peluncuran kota
  kits/service.ts
  sellthrough/service.ts        # seed sintetis, rekap, rekomendasi aturan
app/api/...                     # route handler backend (lihat §8)
scripts/smoke-backend.ts        # uji alur backend via service + HTTP
tests/unit/**                   # Vitest, tanpa DB
tests/integration/**           # skenario backend terhadap DB (env-gated)
```

Komponen visual dan lapisan agen tidak mengakses DB langsung; semuanya lewat service backend.

---

## 5. Model Data

Semua tabel di schema `public`, RLS aktif tanpa policy anon. Tabel milik AI Engineering (`agent_runs`, `agent_steps`, `localizations`, dsb.) **tidak** dibuat di sini; bila perlu, mereka mengajukan migrasi yang merujuk `launch_plans(id)`.

### Master & seed (statis)
- `users` — id (FK `auth.users`), email, nama, peran `owner|admin|viewer`.
- `brands` — nama brand, kota asal, target margin brand (bps), rentang margin reseller (bps), catatan.
- `cities` — nama, provinsi, pulau, `is_origin`, faktor pasar 0–100 (permintaan, kompetisi, kekuatan kanal, kepadatan mitra, keterjangkauan logistik), catatan.
- `products` — brand_id, SKU, nama, kategori, `hpp`, `packaging_cost`, berat gram, masa simpan hari, stok, teks klaim.
- `product_documents` — product_id, jenis (`bpom`, `halal`, `label`, `uji_kedaluwarsa`, `bukti_klaim`), status (`valid|expired|missing|pending`), nomor mock, berlaku sampai, catatan.
- `city_requirements` — aturan kesiapan per kota (mis. kewajiban halal untuk mitra retail kota tertentu), merujuk `knowledge_sources`.
- `logistics_rates` — asal, tujuan, versi, tarif/kg, minimum charge, asuransi (bps), handling, lead time, `active`, label mock. Kenaikan ongkir = baris versi baru + nonaktifkan lama.
- `resellers` — nama sintetis, kota, tipe, kapasitas unit/bln, rekam jejak 0–100, ketersediaan gudang, termin pembayaran (hari), responsivitas 0–100, kontak mock (`@example.test`), status.
- `knowledge_sources` — aturan/checklist sintetis + catatan sumber dan versi.

### Rencana, persetujuan, audit
- `launch_plans` — brand_id, `version`, `supersedes_plan_id`, status (`draft|awaiting_approval|locked|superseded|rejected`), urutan kota (jsonb), rekomendasi skenario (jsonb), `created_by`, `locked_at`, `superseded_at`, alasan.
- `approvals` — plan_id, gerbang 1–3, status (`pending|approved|rejected|revoked|superseded`), `snapshot_hash`, payload jsonb (yang disetujui), diputuskan_oleh, waktu, komentar, alasan pencabutan. Constraint: satu approval non-terminal per (plan_id, gate); satu baris per (plan_id, gate, versi kejadian).
- `reseller_terms` — plan_id, reseller_id, skema (`komisi|konsinyasi`), `komisi_bps`, catatan, status (`draft|approved|superseded`); unik per (plan_id, reseller_id); bagian dari snapshot yang disetujui pada Gerbang 3.
- `audit_logs` — aktor, plan_id, entity, entity_id, aksi, before/after jsonb, bukti, waktu.

### Hasil perhitungan per rencana (imutabel per versi)
- `readiness_audits` — plan_id, product_id, city_id, lolos, temuan jsonb, ringkasan.
- `pricing_scenarios` — plan_id, product_id, city_id, rincian biaya integer (hpp, kemasan, ongkir, asuransi, handling, fulfillment), `landed_cost`, `reseller_price`, `srp`, margin brand/reseller (bps), `meets_target`, asumsi tarif.
- `city_scores` — plan_id, city_id, total, faktor jsonb.
- `reseller_scores` — plan_id, reseller_id, total, faktor jsonb, peringkat, rekomendasi (bool), alasan.
- `stock_allocations` — plan_id, reseller_id, city_id, product_id, qty, status (`preview|reserved|released`), biaya landed, waktu.
- `launch_kits` — plan_id, city_id, versi, path storage, checksum, status (`generated|failed|superseded`).
- `outbox_messages` — plan_id, reseller_id, kanal, penerima mock, subjek, isi, status (`queued|sent_mock|superseded`), waktu.
- `sell_through` — plan_id, reseller_id, city_id, product_id, periode, unit teralokasi, unit terjual (sintetis).

**Aturan penting:** artefak per `plan_id` tidak diubah setelah gerbang terkait dibuat; perubahan kondisi membuat `plan_id` baru. Stok tersedia = `products.stock − Σ stock_allocations(status='reserved')`. Semua perubahan status memakai transaksi.

---

## 6. Mesin Deterministik

### 6.1 Harga & margin (`lib/pricing/engine.ts`)
- Semua nilai rupiah integer; persen bps (2000 = 20%).
- `ongkir_unit = max(minimum_charge, tarif_per_kg × berat_kg)` (dibulatkan per komponen).
- `asuransi = round((hpp + kemasan) × insurance_bps / 10000)`.
- `landed_cost = hpp + kemasan + ongkir_unit + asuransi + handling + fulfillment`.
- **Margin brand** = `(reseller_price − landed_cost) / reseller_price`; **margin reseller** = `(srp − reseller_price) / srp`.
- Harga usulan: `reseller_price = roundUp(landed_cost / (1 − target_brand), 100)`, lalu `srp = roundUp(reseller_price / (1 − target_reseller), 500)` dengan target reseller di dalam rentang 15–20% (mis. 17,5%). Margin aktual dihitung ulang dari nilai bulat final; `meets_target` = margin brand ≥ target brand **dan** margin reseller ∈ [1500, 2000] bps.
- Simulator `POST /api/pricing/simulate` memakai fungsi yang sama dengan override harga/ongkir. Seed wajib memenuhi: basis 3 kota margin brand ≥ 20%, dan ongkir Makassar +35% menjadikan minimal satu SKU Makassar `< 20%` (dijaga oleh test).

### 6.2 Audit kesiapan (`lib/readiness/rules.ts`)
- Checklist per SKU: izin edar valid, label lengkap, halal bila disyaratkan kota, bukti klaim, sisa masa simpan (≥ 60% atau ≥ 180 hari), dokumen tidak kedaluwarsa.
- Hasil: `lolos` atau temuan blocked/warning. **SKU blocked tidak masuk Katalog Ekspansi kota tersebut**, tidak dihitung/ditawarkan di pricing kota itu, dan tampil di ringkasan sebagai diblokir + alasan.
- Aturan tidak dapat ditimpa oleh pemanggil/LLM.

### 6.3 Skor kota (`lib/market/scoring.ts`)
- Total 0–100: permintaan 30%, kompetisi (terbalik) 20%, kekuatan kanal 20%, kepadatan mitra 15%, keterjangkauan logistik 15%. Output: total, rincian faktor, alasan singkat. Urutan kota mengikuti total.

### 6.4 Skor reseller (`lib/resellers/scoring.ts`)
- Bobot: kapasitas 25%, kecocokan tipe/kanal 20%, rekam jejak 20%, gudang 15%, termin pembayaran 10%, responsivitas 10%.
- Ambang rekomendasi 60; maksimal 2 reseller per kota; bila kurang, sisanya ditandai “cadangan”.

### 6.5 Alokasi stok (`lib/allocation/engine.ts`)
- Pool ekspansi per SKU = `stok − safety_stock` (safety 20% stok atau minimal 30 unit).
- Bobot kota = skor kota × kapasitas reseller terpilih; alokasi integer metode sisa terbesar, minimum 12 unit per pasangan reseller–SKU bila memungkinkan, dibatasi kapasitas reseller dan pool.
- Total alokasi per SKU tidak pernah melebihi pool. Kebutuhan kas = `Σ(qty × landed_cost per kota)`. Hanya preview sampai eksekusi setelah Gerbang 3.

### 6.6 Sell-through (`lib/sellthrough/service.ts`)
- Seed penjualan sintetis minggu 1–2 secara deterministik setelah eksekusi; `rate = terjual / teralokasi`.
- Rekomendasi aturan: `≥70%` restok, `40–69%` pantau, `<40%` lambat/perlu promosi. Tidak memakai LLM.

---

## 7. Layanan Inti Backend

### 7.1 Siklus rencana & gerbang (deterministik)
Backend **tidak** menjalankan fase agen; backend menyediakan fungsi yang dipanggil lapisan AI Engineering/UI:

1. `preparePlan({ brandId, createdBy, goal? })` — menghitung kesiapan, harga, skor kota; menyimpan plan v1 + artefak; membuat **Gerbang 1 pending** dengan snapshot hash.
2. Setelah Gerbang 1 `approved`, AI Engineering menjalankan lokalisasi (miliknya), lalu memanggil `createGate(planId, 2, payload)` — backend memvalidasi urutan, menghitung hash berantai, menyimpan **Gerbang 2 pending**.
3. Setelah Gerbang 2 `approved`, AI Engineering memanggil `prepareResellerAllocation(planId)` (menyimpan skor reseller, alokasi preview, dan `reseller_terms`) lalu `createGate(planId, 3, payload)` dengan payload yang memuat `reseller_terms` — **Gerbang 3 pending**.
4. Setelah Gerbang 3 `approved`, AI Engineering memanggil `executePlan(planId, actor)`.
5. `applyFreightSurge({ planId?, cityId?, increasePct? })` dapat dipanggil kapan pun rencana belum `superseded`; hasilnya rencana versi baru dengan **Gerbang 1 pending**.

### 7.2 Penegakan tiga gerbang
- Urutan: Gerbang 2 hanya boleh dibuat bila Gerbang 1 `approved` pada plan yang sama; Gerbang 3 setelah Gerbang 2. Pelanggaran → `409 GATE_OUT_OF_ORDER`.
- Hanya `owner` yang boleh approve/reject. Approve memverifikasi status `pending` dan `snapshot_hash` masih cocok; approve ganda → `409 APPROVAL_NOT_PENDING`; hash tidak cocok → `409 SNAPSHOT_MISMATCH`.
- `assertPlanExecutable(planId)` memeriksa: plan tidak `superseded`, ketiga approval `approved` pada plan yang sama, dan hash berantai cocok dengan data plan.
- Service eksekusi memanggil guard ini **di dalam transaksi** sebelum mengubah apa pun. Tidak ada jalan pintas lewat service/API lain.
- Setiap keputusan/penolakan/pencabutan menulis `audit_logs`.

### 7.3 Eksekusi (`executePlan`)
- Transaksi: kunci baris plan (`FOR UPDATE`) → verifikasi guard → set `locked` → sisipkan `stock_allocations` `reserved` setelah cek ketersediaan ulang → seed `sell_through` sintetis → tulis `outbox_messages` mock → audit.
- Kit PDF dibuat setelah commit (atau dalam alur yang sama) secara idempoten per (plan_id, city_id) dengan constraint unik; kegagalan PDF menandai `launch_kits.status = 'failed'` dan dapat diulang tanpa menggandakan stok/outbox.
- Memanggil `executePlan` dua kali pada plan yang sudah `locked` mengembalikan hasil yang sama tanpa duplikasi.
- Respons error bila stok tidak cukup: `409 INSUFFICIENT_STOCK` (tidak ada perubahan parsial).

### 7.4 Skenario kenaikan ongkir & replan (`applyFreightSurge`)
- Validasi: kota tujuan, persen 1–100; default Makassar +35%.
- Buat versi tarif baru di `logistics_rates`, nonaktifkan versi lama, catat audit.
- Plan target menjadi `superseded`; seluruh approval `pending/approved` menjadi `revoked` (alasan `freight_surge`). Bila plan sudah `locked`: alokasi kota terdampak menjadi `released`; kit & outbox kota terdampak menjadi `superseded`; stok kembali tersedia.
- Buat plan versi baru: salin artefak kota/SKU tidak terdampak; hitung ulang harga (dan skor kota) terdampak; siapkan artefak baru.
- Rekomendasi deterministik di payload Gerbang 1: `price_adjust` bila margin brand dapat dipulihkan ke target dengan margin reseller ≥ 15% dan kenaikan SRP ≤ 15%; selain itu `delay_city` (keluarkan kota dari gelombang 1). Alternatif lain (mis. micro-fulfillment) ditampilkan sebagai evaluasi, bukan aksi otomatis.
- Buat **Gerbang 1 pending** untuk plan versi baru. Setelah disetujui, alur normal berlanjut ke Gerbang 2 dan 3 versi baru.

### 7.5 Service yang disediakan untuk AI Engineering
| Kebutuhan lapisan agen | Service backend |
|---|---|
| Katalog, stok, dokumen | `catalog.getBrand/getCities/getProducts/getResellers` |
| Audit kesiapan (stateless untuk tool) | `readiness.audit(productId, cityId)` |
| Tarif logistik mock | `adapters.logistics.getActiveRates()` |
| Hitung landed cost (stateless untuk tool) | `pricing.compute(...)` |
| Skor kota (stateless untuk tool) | `market.scoreCities(...)` |
| Skor reseller & alokasi preview | `resellers.score(...)`, `allocation.preview(...)` atau `prepareResellerAllocation(planId)` |
| Menyiapkan rencana + Gerbang 1 | `plans.preparePlan(...)` |
| Membuat gerbang berikutnya | `approvals.createGate(planId, gate, payload)` |
| Keputusan manusia | `approvals.approveGate(gateId, actor, comment)` / `rejectGate(...)` |
| Eksekusi setelah Gerbang 3 | `execution.executePlan(planId, actor)` |
| Skenario ongkir | `scenario.applyFreightSurge(...)` |
| Rekap sell-through | `sellthrough.summary(planId)` |
| Detail rencana untuk UI | `plans.getPlanDetail(planId)` |

Skema aktor (`actor`) diteruskan ke service; service memvalidasi peran terhadap tabel `users`, bukan terhadap klaim klien.

---

## 8. Kontrak API Backend (ringkasan)

Amplop sukses: `{ "data": ... }`. Amplop error: `{ "error": { "code", "message", "details"? } }`. Semua endpoint selain `GET /api/health` dan login butuh sesi.

| Method & Path | Akses | Fungsi |
|---|---|---|
| `POST /api/auth/login` | publik | Login email/password Supabase, set cookie sesi |
| `POST /api/auth/logout` | sesi | Hapus sesi |
| `GET /api/auth/me` | sesi | Profil + peran |
| `GET /api/health` | publik | Cek aplikasi + koneksi DB |
| `GET /api/brand` | sesi | Profil brand + target margin |
| `GET /api/cities` | sesi | Kota asal/tujuan + faktor pasar |
| `GET /api/products` | sesi | Katalog + dokumen |
| `GET /api/resellers` | sesi | Daftar calon reseller |
| `POST /api/pricing/simulate` | sesi | Simulator harga stateless (override harga/ongkir) |
| `GET /api/plans` | sesi | Daftar rencana/versi (ringkas) |
| `GET /api/plans/:id` | sesi | Detail rencana terpadu: status, artefak (kesiapan, harga, skor kota, skor reseller, `reseller_terms`, alokasi, kit, sell-through) |
| `GET /api/plans/:id/approvals` | sesi | Daftar gerbang + payload + status |
| `GET /api/kits/:id/download` | sesi | Unduh kit PDF |
| `GET /api/outbox?plan_id=` | sesi | Daftar pesan outbox mock |
| `GET /api/audit-logs?plan_id=` | sesi | Audit trail |
| `GET /api/sell-through?plan_id=` | sesi | Rekap sell-through + rekomendasi aturan |
| `POST /api/scenarios/freight-surge` | owner/admin | Terapkan skenario ongkir; mengembalikan plan versi baru + Gerbang 1 |
| `POST /api/demo/reset` | owner/admin | Reset seluruh data ke baseline seed |

**Endpoint mutasi yang memicu orkestrasi agen** (`mulai run`, `approve/reject` yang melanjutkan fase, timeline agen, analisis sell-through agen) berada di lapisan AI Engineering; endpoint tersebut wajib memanggil service backend di §7.5. Kontrak rinci tiap request/response, contoh payload, dan enum ditulis di `docs/contracts.md` (bagian Backend dan bagian AI Engineering dipisah).

**Kode error utama:** `VALIDATION_ERROR` (400/422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `GATE_OUT_OF_ORDER` (409), `APPROVAL_NOT_PENDING` (409), `SNAPSHOT_MISMATCH` (409), `GATE_NOT_APPROVED` (409), `PLAN_NOT_EXECUTABLE` (409), `INSUFFICIENT_STOCK` (409), `SCENARIO_NOT_APPLICABLE` (409), `INTERNAL_ERROR` (500).

---

## 9. Rencana Kerja per Hari

> Efektif mulai 1 Januari 2027 (sekarang 31 Desember pukul 23.46 WIB). AI Engineering berjalan paralel dan memakai service backend; kontrak service dikunci lebih dulu.

### WP0 — 31 Des malam / 1 Jan pagi: kontrak & data
- Kunci keputusan §14; terima kredensial Supabase.
- Tulis `docs/contracts.md`: daftar service backend + tipe input/output, endpoint backend, enum, contoh payload, pembagian dengan AI Engineering.
- Kunci dataset seed sintetis (angka + nama; UUID tetap).
- **Acceptance:** B dan AI Engineering punya kontrak; A punya akses DB.

### WP1 — 1 Jan pagi: fondasi
- Scaffold Next.js + deps; `.env.example`; `lib/db`, auth, amplop response, error mapping.
- Migrasi `0001_init.sql`; RLS deny-all; seed + reset idempoten (3 akun Auth demo); health check.
- **Acceptance:** `npm run db:reset` sukses dua kali berturut-turut; login ketiga peran; endpoint health/brand/cities/products/resellers mengembalikan data seed; anon tidak bisa membaca tabel.

### WP2 — 1 Jan siang–sore: mesin deterministik + unit test
- Pricing engine, readiness rules, skor kota, skor reseller, alokasi, snapshot hash; unit test lengkap.
- `POST /api/pricing/simulate`; service katalog/read.
- **Acceptance:** `npm test` hijau; seed memenuhi margin basis ≥ 20% dan surge Makassar +35% menurunkan margin di bawah target; total alokasi ≤ pool.

### WP3 — 2 Jan: rencana, gerbang, audit
- `plans.preparePlan`, `plans.prepareResellerAllocation`, `plans.getPlanDetail`; artefak per plan tersimpan.
- `approvals`: `createGate`, `approveGate`, `rejectGate`, `revokeGates`, guard eksekusi; audit log; RBAC.
- Endpoint `GET /api/plans`, `GET /api/plans/:id`, `GET /api/plans/:id/approvals`, `GET /api/audit-logs`.
- **Acceptance:** integration test service: prepare plan → Gate 1 pending; buat Gate 2 sebelum approve → 409; approve oleh viewer/admin → 403; approve ganda → 409; hash mismatch → 409; urutan 1→2→3 valid. Service siap dipakai AI Engineering sejak pagi.

### WP4 — 3 Jan: eksekusi, artefak, skenario
- `execution.executePlan`: transaksi kunci + reservasi stok + seed sell-through + outbox; kit PDF ke Storage; idempoten.
- `scenario.applyFreightSurge`: versi tarif baru, replan, revoke, rilis alokasi/kit/outbox terdampak, plan v2 + Gate 1 baru + rekomendasi.
- Endpoint kit download, outbox, sell-through, scenario, demo reset.
- **Acceptance:** integration test alur penuh 3 gerbang → `locked`; eksekusi ulang tidak menggandakan data; stok tidak minus; PDF dapat diunduh; surge setelah eksekusi mencabut approval lama dan membuat plan v2; reset mengembalikan baseline.

### WP5 — 4 Jan: hardening, smoke, deploy
- Perbaikan kontrak/error handling; `scripts/smoke-backend.ts` (service + HTTP); dukungan integrasi untuk AI Engineering dan B (pairing, perbaikan ketidakcocokan kontrak paling lambat hari ini).
- Deploy Vercel + Supabase produksi; migrasi + seed; env; uji live; perbarui README (env, getting started, demo credentials, status, bagian backend).
- **Acceptance:** URL publik hidup; smoke backend lulus di live; reset demo bekerja; waktu respons wajar.

### WP6 — 5–6 Jan: freeze & dukungan
- 5 Jan sebelum 10.00: hanya perbaikan bug kritis; verifikasi env produksi, migrasi, dan seed live.
- 6 Jan: temani QA B/C, jaga live app tetap sehat hingga 19 Januari 2027.

---

## 10. Strategi Pengujian

- **Unit (Vitest, tanpa DB):** pricing (komponen, pembulatan, margin, override, batas), readiness (blokir/izin/klaim/kedaluwarsa/syarat kota), skor kota, skor reseller, alokasi (kapasitas, pool, jumlah), snapshot hash & determinisme, guard state machine, aturan rekomendasi surge, rekomendasi sell-through.
- **Integration (env-gated `RUN_DB_TESTS=1`):** seed → `preparePlan` → `createGate`/`approveGate` berurutan (dengan payload dummy untuk Gerbang 2) → `prepareResellerAllocation` → `executePlan` → verifikasi stok/PDF/outbox/sell-through/audit → eksekusi ulang idempoten → pelanggaran urutan & peran → `applyFreightSurge` setelah locked → approval revoked, alokasi/kit/outbox terdampak dilepas → rencana v2 → approve ulang → eksekusi → reset. Jalankan di project Supabase dev, atau reset setelah selesai.
- **Smoke backend:** `scripts/smoke-backend.ts` memanggil service backend untuk siklus penuh (tanpa LLM) dan endpoint HTTP baca/scenario/reset terhadap URL lokal/live.
- **E2E UI & alur agen** menjadi ranah AI Engineering dan B/C; backend memastikan service stabil dan guard tidak bisa dilewati.

---

## 11. Deployment & Operasi Demo

- Dua project Supabase bila memungkinkan (dev/test dan produksi); Vercel terhubung ke repo.
- Env Vercel backend: Supabase URL/anon/service role, `DATABASE_URL`, `DIRECT_URL`, `NEXT_PUBLIC_APP_URL`, `DEMO_MODE=true`, `DEMO_PASSWORD` (seed). Env LLM dikelola AI Engineering.
- DB produksi dimigrasi + seed sekali; RLS deny-all; bucket Storage `kits` privat.
- Karena DB demo dipakai bersama pengunjung, sediakan reset demo (owner/admin) dan dokumentasikan di README; lapisan AI Engineering sebaiknya membatasi satu run aktif.
- Route PDF/orchestrator memakai runtime Node.js; koneksi `postgres.js` singleton dengan `prepare:false` untuk pooler.

---

## 12. Prioritas Potong Scope

- **P0 (tidak boleh dipotong):** auth/RBAC, seed/reset, pricing deterministik, readiness + blokir SKU, skor kota, skor reseller, alokasi, tiga gerbang + hash + guard, eksekusi transaksional + kit PDF + outbox, skenario surge + pencabutan approval, audit log, read API, deploy.
- **P1 (boleh disederhanakan):** PDF multi-halaman (cukup 1 halaman ringkas per kota), opsi resolusi surge selain rekomendasi utama, seed sell-through 2 periode (cukup 1), endpoint granular (cukup detail rencana terpadu).
- **P2 (tunda):** multi-rencana bersamaan, ekspor audit, simulator skenario lain, micro-fulfillment nyata.

---

## 13. Risiko Backend & Mitigasi

| Risiko | Dampak | Mitigasi |
|---|---|---|
| Kredensial Supabase belum ada | WP1 tertunda | Kejar di WP0; mesin murni + unit test bisa jalan tanpa DB; siapkan 1 project dev dulu |
| Ketidakcocokan kontrak dengan AI Engineering | Integrasi lambat | `docs/contracts.md` dikunci WP0; service tersedia sejak WP3 pagi; perubahan signature setelah 2 Jan harus dikoordinasikan |
| AI Engineering mengubah data tanpa lewat service | Guard terlewati | Tabel domain hanya diakses service; RLS + tidak memberi kredensial DB ke komponen lain; review migrasi |
| State demo berubah oleh pengunjung lain | Juri melihat state aneh | Reset demo (owner/admin), seed idempoten, dokumentasi reset di README |
| Race condition stok / eksekusi ganda | Stok minus / data ganda | Transaksi + `FOR UPDATE` + cek ketersediaan ulang + unique constraint artefak + idempotensi |
| PDF gagal di serverless | Kit tidak tersedia | Runtime Node.js; error ditandai `failed` dan bisa diulang; template ringkas sebagai cadangan |
| Data seed tidak memenuhi narasi margin/surge | Demo tidak sesuai | Test properti khusus pada seed (margin basis & setelah surge) |
| Waktu mepet / lingkup melebar | Tidak selesai | Ikuti urutan WP; potong P1/P2; code freeze 5 Jan 10.00 |

---

## 14. Prasyarat & Keputusan yang Perlu Dikonfirmasi

1. **Supabase:** kirim `NEXT_PUBLIC_SUPABASE_URL`, anon key, service role key, `DATABASE_URL` (pooler), `DIRECT_URL` (sesi/direct); idealnya project dev + prod.
2. **Akses data:** setuju memakai `postgres.js` + Supabase Auth (menambah `DATABASE_URL`, `DIRECT_URL`) dan RLS deny-all, bukan supabase-js/RPC saja.
3. **Batas backend ↔ AI Engineering:** backend memiliki data, mesin deterministik, state rencana/gerbang, penegakan approval, eksekusi, artefak, skenario, audit; AI Engineering memiliki orkestrator, LLM, prompt/tool, lokalisasi, fallback, timeline, serta endpoint pemicu run/approve yang memanggil service backend di §7.5. Setuju?
4. **RBAC:** hanya `owner` yang boleh approve/reject (ditegakkan backend); `admin` boleh memicu skenario & reset; `viewer` hanya baca.
5. **Aturan skenario:** rekomendasi deterministik `price_adjust` bila batas terpenuhi, selain itu `delay_city`, dengan alternatif ditampilkan di Gerbang 1; pilihan manual oleh pemilik ditunda ke P1.
6. **Data seed:** A mengusulkan angka & struktur sintetis; C memvalidasi nama/klaim/realisme paling lambat 1 Jan pagi tanpa mengubah struktur yang memengaruhi test.
