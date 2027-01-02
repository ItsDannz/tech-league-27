# Product Requirements Document (PRD) — Lintasara Nasional (Backend)

> **Status:** pra-implementasi. **Fase aktif:** Backend WP0–WP6 (target deploy 4 Januari 2027; _code freeze_ 5 Januari 2027 pukul 10.00 WIB; aplikasi live s.d. 19 Januari 2027).
> **Lingkup dokumen:** backend saja. Lapisan AI Engineering (orkestrator agen, LLM, prompt/tool registry, `agent_runs`, `agent_steps`, `localizations`, timeline agen) dan UI/frontend berada di luar kepemilikan backend dan hanya ditandai batasnya di sini.
> **Rujukan:** `README.md` (§1–§20), `docs/backend-plan.md`, `docs/contracts.md`, `docs/use-case-specification.md`, `docs/diagrams/*`.

---

## 1. Ringkasan Eksekutif & Konteks Proyek

### 1.1 Latar Belakang Masalah

Brand lokal dengan 10–30 SKU sudah kuat di kota asal, tetapi belum mampu berekspansi nasional karena lima pekerjaan saling terkait:

1. Kesiapan produk tidak jelas — izin edar, label, sertifikasi, klaim, masa simpan.
2. Ekonomi pengiriman antarpulau tidak terhitung — ongkir, asuransi, _lead time_, _fulfillment_.
3. Penawaran belum sesuai pasar lokal — ukuran, bundling, harga, bahasa, promosi.
4. Komunitas reseller lokal sulit ditemukan, dinilai, dan diaktifkan.
5. Stok dan kas berisiko — alokasi awal salah menyebabkan stok mati atau kehabisan.

Marketplace, konsultan ekspansi, ERP, dan LLM generik tidak menyediakan kombinasi perencanaan kota, kalkulasi ekonomi deterministik, dan eksekusi berizin dengan jejak audit.

### 1.2 Tujuan Produk (Backend)

Menyediakan layanan backend yang dapat dipakai oleh UI dan lapisan AI Engineering **tanpa ketergantungan pada LLM**, meliputi:

1. Autentikasi 3 peran demo (`owner`, `admin`, `viewer`) dengan RBAC ditegakkan di backend.
2. Skema database, migrasi, seed sintetis, dan reset demo yang idempoten.
3. Mesin deterministik: kesiapan produk, logistik mock, harga _landed_ & margin, skor kota, skor reseller, alokasi stok, _sell-through_.
4. Layanan rencana: `preparePlan`, penyimpanan artefak per rencana, detail rencana.
5. Layanan persetujuan: tiga gerbang, `snapshot_hash` SHA-256 berantai, approve/reject/revoke, guard urutan & eksekusi, audit log.
6. Eksekusi transaksional: kunci rencana, reservasi stok, kit PDF, outbox mock, seed _sell-through_ sintetis; idempoten.
7. Skenario kenaikan ongkir: versi tarif baru, replan deterministik, pencabutan persetujuan, versi rencana baru.
8. Read API untuk UI, smoke test backend, dan deployment Vercel + Supabase.

### 1.3 Batas MVP

1 brand sintetis, 3 SKU, 1 kota asal + 3 kota tujuan, 12 calon reseller, tarif logistik mock, 3 gerbang persetujuan, seluruh data 100% sintetis, seluruh adaptor eksternal berlabel mock/synthetic.

### 1.4 Prinsip Produk yang Tidak Boleh Dilanggar

- **LLM tidak menghitung uang.** Harga, margin, skor, alokasi, dan rekomendasi dihitung mesin deterministik backend.
- **Persetujuan ditegakkan di backend/service**, bukan hanya disembunyikan di UI.
- **Semua perubahan kondisi membatalkan persetujuan terkait** melalui versi rencana baru dan pencabutan approval.
- **Data 100% sintetis**, tanpa PII nyata; semua adaptor mock diberi label.
- **Uang integer rupiah, persen basis points (bps)**; tidak ada floating-point untuk uang.

---

## 2. Pengguna & Peran

| Peran | Deskripsi | Hak Akses Backend |
|---|---|---|
| **Owner** (`owner`) | Pemilik brand / pengambil keputusan komersial. | Semua akses baca; **satu-satunya** yang boleh approve/reject/revoke gerbang; boleh menerapkan skenario ongkir dan reset demo. |
| **Admin Ekspansi** (`admin`) | Operator ekspansi harian. | Akses baca; boleh menerapkan skenario ongkir dan reset demo; **tidak boleh** approve/reject gerbang. |
| **Viewer** (`viewer`) | Pengamat/pendamping demo. | Hanya baca data, laporan, artefak, audit log, outbox, dan unduh kit. |
| **AI Agent / Orkestrator** (aktor sistem, di luar backend) | Pemanggil service backend untuk perencanaan, tool deterministik, pembuatan gerbang, eksekusi. | Hanya lewat service backend yang disepakati; tidak boleh melewati guard approval; tidak diberi kredensial DB langsung. |
| **Scheduler/Seed** (sistem internal) | Seed/reset demo. | Dijalankan lewat script admin/seed dengan service role, bukan sesi pengguna. |

> **Aturan RBAC:** aktor divalidasi terhadap tabel `users` di backend, bukan terhadap klaim klien. Resource yang tidak ada → `404 NOT_FOUND`; tidak berwenang → `403 FORBIDDEN`; belum login → `401 UNAUTHENTICATED`.

---

## 3. Ruang Lingkup

### 3.1 Di Dalam Backend (Wajib)

- Fondasi Next.js App Router, konfigurasi, keamanan, Auth + RBAC, koneksi database.
- Skema database (`db/schema/0001_init.sql`), migrasi bernomor + `schema_migrations`, RLS deny-all, seed sintetis, reset demo.
- Mesin deterministik: pricing, readiness rules, skor kota, skor reseller, alokasi stok, snapshot hash, aturan sell-through, rekomendasi freight surge.
- Layanan rencana, persetujuan, eksekusi, skenario, artefak (kit PDF, outbox mock), audit log, read API.
- Kontrak service untuk AI Engineering dan endpoint HTTP untuk UI.
- Unit test, integration test (env-gated), smoke test backend, deploy Vercel + Supabase, reset demo.

### 3.2 Di Luar Backend (Jangan Dikerjakan di Fase Ini)

- **AI Engineering:** orkestrator agen, panggilan LLM (Vercel AI SDK/Gemini/OpenAI/OpenRouter), prompt, tool registry & skema tool, fallback LLM, `localize_offer`, tabel `agent_runs`/`agent_steps`/`localizations`, timeline agen, endpoint pemicu `mulai run`/`approve-reject` yang menjalankan fase agen berikutnya, analisis sell-through berbasis agen.
- **Frontend/UI:** halaman auth, dashboard, products, pricing, resellers, approvals, monitoring, komponen visual, proposal/poster/video.
- Integrasi nyata logistik, marketplace, pembayaran, perizinan, email/WhatsApp; ekspansi 34 provinsi; aplikasi mobile native.

### 3.3 Non-Goals Proyek

Microservice/CQRS/event sourcing/GraphQL/Kubernetes, multi-brand/multi-tenant pada MVP, konsinyasi/pembayaran nyata, data pelanggan nyata, akuntansi pajak, optimasi rute pengiriman nyata.

---

## 4. Daftar Fitur & Prioritas (MoSCoW)

### 4.1 Fitur P0 — Tidak Boleh Dipotong

| ID | Fitur Backend | Deskripsi | WP |
|---|---|---|---|
| **F-BE-01** | Auth & RBAC | Login/logout/me Supabase Auth, sesi cookie httpOnly, 3 peran demo, guard role per endpoint. | WP1 |
| **F-BE-02** | Skema & migrasi | 21 tabel domain, index, constraint, RLS deny-all, `schema_migrations`. | WP1 |
| **F-BE-03** | Seed & reset | Dataset sintetis kanonik + UUID tetap; seed idempoten; reset truncate + seed ulang. | WP1 |
| **F-BE-04** | Read API katalog | Brand, kota, produk+dokumen, reseller, profil user, health. | WP1–WP2 |
| **F-BE-05** | Mesin & simulator harga | Landed cost, harga reseller, SRP, margin bps, `meets_target`; endpoint simulasi stateless. | WP2 |
| **F-BE-06** | Aturan kesiapan | Checklist dokumen/izin/label/halal/klaim/masa simpan; SKU blocked diblokir dari katalog kota. | WP2 |
| **F-BE-07** | Skor kota & reseller | Skor deterministik berbobot; ambang rekomendasi 60, maks. 2 reseller/kota. | WP2 |
| **F-BE-08** | Alokasi stok & kas | Preview alokasi integer dibatasi pool, kapasitas, minimum 12/pasangan; kebutuhan kas. | WP2 |
| **F-BE-09** | Rencana & artefak | `preparePlan`, `prepareResellerAllocation`, `getPlanDetail`, artefak per `plan_id`, versi rencana. | WP3 |
| **F-BE-10** | Tiga gerbang & audit | `createGate`, approve/reject/revoke, urutan 1→2→3, hash berantai, guard, audit log. | WP3 |
| **F-BE-11** | Eksekusi transaksional | Lock plan, reservasi stok, seed sell-through, outbox mock, kit PDF, audit; idempoten. | WP4 |
| **F-BE-12** | Skenario ongkir | `applyFreightSurge`: versi tarif, replan, revoke approval, rilis sumber daya, rekomendasi. | WP4 |
| **F-BE-13** | Read API pendukung | Daftar/detail rencana, approvals, audit log, outbox, sell-through, unduh kit PDF. | WP3–WP4 |
| **F-BE-14** | Adaptor mock | Logistik, outbox, pasar/penjualan; label `synthetic`/mock; tanpa layanan eksternal nyata. | WP2–WP4 |
| **F-BE-15** | Test & smoke | Unit test mesin murni, integration test skenario penuh, smoke service+HTTP, coverage ≥ 70%. | WP2–WP5 |
| **F-BE-16** | Deploy & operasi demo | Vercel + Supabase, env produksi, migrasi+seed live, reset demo, live s.d. 19 Jan 2027. | WP5 |

### 4.2 Fitur P1 — Boleh Disederhanakan

- PDF kit multi-halaman → cukup 1 halaman ringkas per kota.
- Opsi resolusi surge selain rekomendasi utama.
- Seed sell-through 2 periode → cukup 1 bila waktu mepet.
- Endpoint granular terpisah → cukup detail rencana terpadu.

### 4.3 Fitur P2 — Ditunda

Multi-rencana bersamaan, ekspor audit, simulator skenario lain, micro-fulfillment nyata, kolaborasi komentar approval, notifikasi eksternal nyata.

---

## 5. User Stories & Acceptance Criteria (Backend)

Setiap AC wajib dapat diverifikasi lewat unit test, integration test (`RUN_DB_TESTS=1`), smoke test, HTTP, atau inspeksi file. Rincian alur per use case ada di `docs/use-case-specification.md` (UC-02..UC-30).

### US-BE-01 — Autentikasi & RBAC
> Sebagai pengguna demo, saya ingin login dengan peran yang benar agar akses data dan aksi mengikuti kewenangan.

- **AC-BE-01a:** Login 3 akun seed (`owner`, `admin`, `viewer`) berhasil, sesi tersimpan di cookie httpOnly, `GET /api/auth/me` mengembalikan profil + peran.
- **AC-BE-01b:** Tanpa sesi, semua endpoint selain `POST /api/auth/login` dan `GET /api/health` mengembalikan `401 UNAUTHENTICATED`.
- **AC-BE-01c:** Viewer mencoba aksi mutasi/approve → `403 FORBIDDEN`; Admin mencoba approve/reject → `403 FORBIDDEN`; hanya Owner berhasil.
- **AC-BE-01d:** `POST /api/auth/logout` menghapus sesi dan request berikutnya `401`.

### US-BE-02 — Seed & Reset Demo
> Sebagai operator demo, saya ingin data baseline dapat diulang agar demo selalu konsisten.

- **AC-BE-02a:** `npm run db:seed` idempoten: hasil berisi 1 brand, 3 SKU, 4 kota (1 asal + 3 tujuan), 12 reseller, tarif, aturan, 3 akun demo; dijalankan dua kali tidak menggandakan data.
- **AC-BE-02b:** `npm run db:reset` mengembalikan baseline penuh, dapat dipanggil ulang dengan hasil sama.
- **AC-BE-02c:** UUID data seed tetap dan stabil untuk kontrak test.
- **AC-BE-02d:** Endpoint `POST /api/demo/reset` sukses untuk owner/admin dan `403` untuk viewer.

### US-BE-03 — Keamanan Database & Akses Server
> Sebagai pemilik sistem, saya ingin data domain tidak dapat diakses langsung oleh anon.

- **AC-BE-03a:** RLS deny-all aktif di semua tabel domain; anon key tidak dapat membaca/menulis tabel domain.
- **AC-BE-03b:** Komponen visual/lapisan agen tidak memakai kredensial DB langsung; semua akses lewat service backend.
- **AC-BE-03c:** Stack trace, `passwordHash`, token, dan service role key tidak pernah muncul di respons error publik.

### US-BE-04 — Katalog & Audit Kesiapan
> Sebagai pemilik/agen, saya ingin melihat kesiapan tiap SKU di tiap kota agar produk yang belum layak tidak ditawarkan.

- **AC-BE-04a:** `readiness.audit(productId, cityId)` mengembalikan `lolos` + temuan blocked/warning + alasan; memeriksa izin edar, label, halal bila disyaratkan kota, bukti klaim, sisa masa simpan (≥60% atau ≥180 hari), dan dokumen kedaluwarsa.
- **AC-BE-04b:** SKU blocked tidak masuk katalog ekspansi kota tersebut, tidak dihitung/ditawarkan harga kota itu, dan muncul di ringkasan sebagai diblokir + alasan.
- **AC-BE-04c:** Aturan kesiapan tidak dapat ditimpa oleh pemanggil/LLM.
- **AC-BE-04d:** `GET /api/brand`, `/api/cities`, `/api/products`, `/api/resellers` mengembalikan data seed sesuai peran sesi.

### US-BE-05 — Pricing Deterministik & Simulator
> Sebagai owner/admin, saya ingin menghitung harga landed dan margin secara konsisten agar keputusan komersial dapat diuji.

- **AC-BE-05a:** Semua komponen uang integer rupiah dan persen bps; fungsi pricing murni tanpa floating-point uang.
- **AC-BE-05b:** Rumus: `ongkir_unit = max(minimum_charge, round(tarif_per_kg × berat_kg))`, `asuransi = round((hpp + kemasan) × insurance_bps / 10000)`, `landed = hpp + kemasan + ongkir_unit + asuransi + handling + fulfillment`, `margin_brand = (reseller_price − landed) / reseller_price`, `margin_reseller = (srp − reseller_price) / srp`.
- **AC-BE-05c:** `reseller_price = roundUp(landed / (1 − target_brand), 100)`, `srp = roundUp(reseller_price / (1 − target_reseller), 500)`, target reseller dalam rentang 15–20% (mis. 17,5%); `meets_target` = margin brand ≥ target brand **dan** margin reseller ∈ [1500, 2000] bps.
- **AC-BE-05d:** `POST /api/pricing/simulate` menerima override harga/ongkir, memakai fungsi yang sama, mengembalikan hasil tanpa menyimpan data.
- **AC-BE-05e:** Seed memenuhi margin basis 3 kota ≥ 20%; kenaikan ongkir Makassar +35% membuat minimal satu SKU Makassar < 20% (dibuktikan test khusus).

### US-BE-06 — Skor Kota & Reseller
> Sebagai agen/owner, saya ingin skor kota dan reseller deterministik agar urutan prioritas dan shortlist dapat dijelaskan.

- **AC-BE-06a:** Skor kota 0–100 = permintaan 30% + kompetisi terbalik 20% + kekuatan kanal 20% + kepadatan mitra 15% + keterjangkauan logistik 15%; output total, rincian faktor, alasan; urutan kota mengikuti total.
- **AC-BE-06b:** Skor reseller = kapasitas 25% + kecocokan tipe/kanal 20% + rekam jejak 20% + gudang 15% + termin pembayaran 10% + responsivitas 10%.
- **AC-BE-06c:** Ambang rekomendasi reseller 60; maksimal 2 reseller per kota; sisanya ditandai cadangan; alasan tersimpan.

### US-BE-07 — Alokasi Stok & Kebutuhan Kas
> Sebagai agen/owner, saya ingin preview alokasi stok yang tidak melebihi pool agar risiko stok mati/kehabisan terkendali.

- **AC-BE-07a:** Pool per SKU = `stok − safety_stock` dengan safety 20% stok atau minimal 30 unit.
- **AC-BE-07b:** Bobot kota = skor kota × kapasitas reseller terpilih; alokasi integer metode sisa terbesar, minimum 12 unit per pasangan reseller–SKU bila memungkinkan, dibatasi kapasitas reseller dan pool.
- **AC-BE-07c:** Total alokasi per SKU ≤ pool; kebutuhan kas = `Σ(qty × landed_cost per kota)`.
- **AC-BE-07d:** Alokasi berstatus `preview` sampai eksekusi setelah Gerbang 3; reservasi stok tidak terjadi lebih awal.

### US-BE-08 — Rencana & Gerbang 1
> Sebagai agen/owner, saya ingin rencana awal tersimpan lengkap dengan Gerbang 1 pending agar dapat ditinjau.

- **AC-BE-08a:** `preparePlan({ brandId, createdBy, goal })` menghitung kesiapan, harga, skor kota; menyimpan `launch_plans` v1 + artefak (`readiness_audits`, `pricing_scenarios`, `city_scores`).
- **AC-BE-08b:** `preparePlan` membuat `approvals` Gerbang 1 `pending` dengan `snapshot_hash`; kegagalan transaksi tidak menyisakan gerbang/artefak setengah jadi.
- **AC-BE-08c:** `prepareResellerAllocation(planId)` menyimpan skor reseller, `reseller_terms`, dan preview alokasi; dipanggil setelah Gerbang 2 approved.

### US-BE-09 — Penegakan Tiga Gerbang, Snapshot Hash & Audit
> Sebagai owner, saya ingin persetujuan tidak dapat dilewati atau dipalsukan agar keputusan dapat diaudit.

- **AC-BE-09a:** Urutan ditegakkan: `createGate` Gerbang 2 hanya setelah Gerbang 1 `approved` pada plan sama; Gerbang 3 setelah Gerbang 2; pelanggaran → `409 GATE_OUT_OF_ORDER`.
- **AC-BE-09b:** Hanya `owner` yang boleh approve/reject; approve memverifikasi status `pending` dan kecocokan `snapshot_hash`; approve ganda → `409 APPROVAL_NOT_PENDING`; hash tidak cocok → `409 SNAPSHOT_MISMATCH`.
- **AC-BE-09c:** `snapshot_hash` SHA-256 berantai: Gerbang 2 memuat hash Gerbang 1, Gerbang 3 memuat hash Gerbang 2; perubahan data membuat approval lama tidak sah.
- **AC-BE-09d:** `assertPlanExecutable(planId)` memeriksa plan tidak `superseded`, ketiga approval `approved` pada plan yang sama, dan hash berantai cocok dengan data plan; dipanggil di dalam transaksi sebelum eksekusi mengubah data.
- **AC-BE-09e:** Setiap keputusan/penolakan/pencabutan menulis `audit_logs` (aktor, plan, entitas, aksi, before/after, bukti, waktu).
- **AC-BE-09f:** `GET /api/plans`, `/api/plans/:id`, `/api/plans/:id/approvals`, `/api/audit-logs?plan_id=` tersedia untuk sesi.

### US-BE-10 — Eksekusi Transaksional, Kit PDF, Outbox, Sell-through
> Sebagai owner/agen, saya ingin eksekusi setelah Gerbang 3 aman, idempoten, dan tidak pernah membuat stok minus.

- **AC-BE-10a:** `executePlan(planId, actor)` dalam transaksi: lock baris plan (`FOR UPDATE`) → verifikasi guard → set `locked` → cek ketersediaan stok → reservasi `stock_allocations` `reserved` → seed `sell_through` sintetis → tulis `outbox_messages` mock → commit + audit.
- **AC-BE-10b:** Stok tidak pernah minus; jika stok kurang → `409 INSUFFICIENT_STOCK` tanpa perubahan parsial (rollback).
- **AC-BE-10c:** Memanggil `executePlan` dua kali pada plan `locked` mengembalikan hasil sama tanpa duplikasi stok/outbox/sell-through.
- **AC-BE-10d:** Kit PDF dibuat per kota dengan `@react-pdf/renderer` (runtime Node.js), diunggah ke bucket privat `kits`; unik per `(plan_id, city_id)`/versi; kegagalan menandai `launch_kits.status = failed` dan dapat diulang tanpa menggandakan stok/outbox.
- **AC-BE-10e:** `GET /api/kits/:id/download` mengunduh PDF untuk sesi valid; `GET /api/outbox?plan_id=` dan `GET /api/sell-through?plan_id=` mengembalikan data mock/sintetis.
- **AC-BE-10f:** Sell-through menghitung `rate = unit_terjual / unit_teralokasi`; rekomendasi aturan ≥70% restok, 40–69% pantau, <40% lambat/perlu promosi; tanpa LLM.

### US-BE-11 — Skenario Kenaikan Ongkir & Replan
> Sebagai owner/admin, saya ingin perubahan ongkir memicu hitung ulang, pencabutan persetujuan, dan rencana versi baru.

- **AC-BE-11a:** `applyFreightSurge({ planId?, cityId?, increasePct? })` default Makassar +35%; validasi kota tujuan dan persen 1–100; input tidak valid → `VALIDATION_ERROR`; skenario tidak berlaku → `409 SCENARIO_NOT_APPLICABLE`.
- **AC-BE-11b:** Membuat `logistics_rates` versi baru dan menonaktifkan versi lama; menandai plan target `superseded`; seluruh approval `pending`/`approved` menjadi `revoked` alasan `freight_surge`.
- **AC-BE-11c:** Bila plan sudah `locked`: alokasi kota terdampak menjadi `released`, kit & outbox kota terdampak `superseded`, stok kembali tersedia.
- **AC-BE-11d:** Membuat plan versi baru (`supersedes_plan_id`), menyalin artefak kota/SKU tidak terdampak, menghitung ulang area terdampak (harga + skor kota), membuat Gerbang 1 `pending`, dan audit log.
- **AC-BE-11e:** Rekomendasi deterministik di payload Gerbang 1: `price_adjust` bila margin brand dapat dipulihkan ke target dengan margin reseller ≥15% dan kenaikan SRP ≤15%; selain itu `delay_city`; alternatif lain (mis. micro-fulfillment) hanya ditampilkan sebagai evaluasi.

### US-BE-12 — Operasi Demo & Pengujian Backend
> Sebagai tim, saya ingin backend teruji, dapat di-deploy, dan tetap sehat selama masa penilaian.

- **AC-BE-12a:** Unit test (Vitest, tanpa DB) mencakup pricing, readiness, skor kota/reseller, alokasi, snapshot hash, guard state machine, aturan rekomendasi surge, rekomendasi sell-through.
- **AC-BE-12b:** Integration test (`RUN_DB_TESTS=1`) mencakup alur penuh seed → `preparePlan` → `createGate`/approve berurutan → `prepareResellerAllocation` → `executePlan` → verifikasi stok/PDF/outbox/sell-through/audit → eksekusi ulang idempoten → pelanggaran urutan/peran → `applyFreightSurge` setelah locked → reset.
- **AC-BE-12c:** `scripts/smoke-backend.ts` lulus terhadap service/HTTP lokal dan live; cakupan kode backend ≥ 70% (tidak termasuk file generated/seed data statis).
- **AC-BE-12d:** Aplikasi ter-deploy di Vercel + Supabase dan aktif sampai 19 Januari 2027; `GET /api/health` memeriksa aplikasi + koneksi DB.

---

## 6. Pecahan Tugas WP0–WP6

> Setiap tugas adalah unit kerja yang dapat diselesaikan dan diverifikasi sendiri. Tugas dengan dependensi tidak dimulai sebelum prasyaratnya lulus.

### WP0 — Kontrak & Data (31 Des malam / 1 Jan pagi)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-01** | Kunci kontrak & dataset seed | `docs/contracts.md` lengkap; UUID & angka seed tetap; daftar error/enum final | Kontrak disetujui; dataset memenuhi aturan margin basis & surge Makassar | — |

### WP1 — Fondasi (1 Jan pagi)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-02** | Scaffold Next.js + env + keamanan dasar | `package.json` terkunci, `.env.example`, `lib/db/client.ts`, `lib/http/response.ts`, helper auth/guard, Zod, health | `npm run build` lulus; health check OK; tidak ada secret di repo | T-01 |
| **T-03** | Skema DB, RLS, seed, reset | `db/schema/0001_init.sql`, `db/seed/data.ts`, `seed.ts`, `reset.ts`, script migrate/seed/reset | `npm run db:reset` dua kali sukses; anon tidak dapat baca tabel domain | T-02 |
| **T-04** | Auth 3 peran + RBAC | Route auth login/logout/me, `lib/auth/session.ts`, `guard.ts`, 3 akun demo | Login/logout/me ketiga peran lulus; endpoint non-publik tolak tanpa sesi | T-03 |

### WP2 — Mesin Deterministik & Unit Test (1 Jan siang–sore)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-05** | Pricing engine | `lib/pricing/engine.ts` murni (fungsi harga/landed/margin bps) | Unit test formula, pembulatan, override, batas; seed margin basis & surge test lulus | T-01 |
| **T-06** | Readiness rules | `lib/readiness/rules.ts` murni | Unit test izin/label/halal/klaim/kedaluwarsa/masa simpan; kasus blocked | T-01 |
| **T-07** | Skor kota & reseller | `lib/market/scoring.ts`, `lib/resellers/scoring.ts` | Unit test bobot, ambang 60, maks 2/kota, tie-break deterministik | T-01 |
| **T-08** | Alokasi, snapshot hash, aturan recom | `lib/allocation/engine.ts`, `lib/approvals/snapshot.ts`, aturan sell-through/surge | Unit test pool/safety/min 12/sisa terbesar; hash deterministik; aturan rekomendasi | T-05–T-07 |
| **T-09** | Service katalog + simulator + unit suite | `lib/catalog/service.ts`, `lib/pricing/service.ts`, `POST /api/pricing/simulate`, endpoint baca katalog | Semua endpoint baca mengembalikan seed; unit test hijau | T-04–T-08 |

### WP3 — Rencana, Tiga Gerbang & Audit (2 Jan)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-10** | Plans & artefacts | `lib/plans/service.ts` (`preparePlan`, `prepareResellerAllocation`, `getPlanDetail`) + artefak DB | Integration test `preparePlan` → plan v1 + artefak + Gerbang 1 pending + hash | T-09 |
| **T-11** | Approvals, guard, audit, read API | `lib/approvals/service.ts`, `snapshot.ts` guard; endpoint plans/approvals/audit-logs | Integration test urutan 1→2→3, 409 salah urutan/approve ganda/hash mismatch, 403 peran, audit tercatat | T-10 |

### WP4 — Eksekusi, Artefak & Skenario (3 Jan)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-12** | Eksekusi transaksional + kit + outbox + sell-through | `lib/execution/service.ts`, `lib/kits/render.tsx`, `lib/kits/service.ts`, `lib/adapters/*`, `lib/sellthrough/service.ts` | Integration test full flow 3 gerbang → locked; ulang eksekusi idempoten; stok tidak minus; PDF terunduh | T-11 |
| **T-13** | Freight surge & replan | `lib/scenario/freight-surge.ts`, adapter tarif logistik | Integration test surge setelah locked: plan lama superseded, approvals revoked, resources dilepas, plan v2 + Gerbang 1 baru | T-12 |
| **T-14** | Endpoint kit/outbox/sell-through/reset/scenario | `GET /api/kits/:id/download`, `/api/outbox`, `/api/sell-through`, `POST /api/scenarios/freight-surge`, `/api/demo/reset` | Semua endpoint RBAC & envelope sesuai; reset baseline berhasil | T-12–T-13 |

### WP5 — Hardening, Smoke & Deploy (4 Jan)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-15** | Integration suite, smoke, coverage ≥70% | `tests/integration/**`, `scripts/smoke-backend.ts`, laporan coverage | Smoke lulus; coverage ≥70%; seluruh skenario wajib §8 lulus | T-01–T-14 |
| **T-16** | Deploy Vercel + Supabase | Project dev/prod, env terpasang, migrasi+seed live, URL publik | URL live hidup; smoke terhadap live lulus; reset demo bekerja; bucket privat | T-15 |

### WP6 — Freeze & Dukungan (5–6 Jan)

| ID | Tugas | Output | Acceptance | Dependensi |
|---|---|---|---|---|
| **T-17** | Freeze, verifikasi live, dukungan demo | Verifikasi env/migrasi/seed live, bug kritis saja, pendampingan QA | Code freeze 5 Jan 10.00 WIB; live sehat s.d. 19 Jan 2027 | T-16 |

---

## 7. Non-Functional Requirements

| Aspek | Requirement |
|---|---|
| **Keamanan** | Sesi dicek tiap route handler; RBAC di service/backend; RLS deny-all untuk anon; input divalidasi Zod; error tidak membocorkan stack/secret; `.env` tidak di-commit. |
| **Integritas data** | Transaksi untuk approval+audit dan reservasi stok; `FOR UPDATE`; constraint unik artefak; stok tidak pernah minus; seed/reset idempoten. |
| **Determinisme** | Semua angka uang/margin/skor/alokasi/hash dihitung fungsi murni deterministik; input sama → output sama. |
| **Idempotensi** | `executePlan` ulang tidak menduplikasi stok/outbox/sell-through/audit; generate kit ulang tidak menggandakan data; seed/reset idempoten. |
| **Performa** | Respons API wajar untuk demo; PDF dirender server runtime Node.js; pooler DB `prepare:false`. |
| **Observability** | `audit_logs` untuk keputusan/eksekusi/skema; `GET /api/health` cek app+DB; error 500 dicatat server. |
| **Kompatibilitas** | Next.js App Router; runtime Node.js untuk route PDF/orchestrator; Supabase Auth/Storage/Postgres. |
| **Data** | 100% sintetis; kontak mock `@example.test`; adaptor mock label `synthetic`. |
| **Dokumentasi** | `docs/specs/*`, `docs/contracts.md`, diagram drawio + PNG, README diperbarui saat status berubah. |

---

## 8. Strategi Pengujian & Metrik Keberhasilan

### 8.1 Lapisan Pengujian

- **Unit (Vitest, tanpa DB):** pricing, readiness, skor kota/reseller, alokasi, snapshot hash, guard state machine, aturan rekomendasi surge, rekomendasi sell-through.
- **Integration (env-gated `RUN_DB_TESTS=1`):** seed → `preparePlan` → `createGate`/approve berurutan (payload dummy Gerbang 2) → `prepareResellerAllocation` → `executePlan` → cek stok/PDF/outbox/sell-through/audit → eksekusi ulang idempoten → pelanggaran urutan/peran → `applyFreightSurge` setelah locked → reset.
- **Smoke backend:** `scripts/smoke-backend.ts` siklus penuh tanpa LLM + endpoint HTTP baca/scenario/reset ke lokal/live.
- **E2E UI & agen:** di luar backend (tanggung jawab frontend/AI Engineering).

### 8.2 Target Coverage

- Minimal **70%** untuk kode backend (di luar file generated, data seed statis, dan konfigurasi build).
- Seluruh modul murni (`lib/pricing`, `readiness`, `market`, `resellers`, `allocation`, `approvals/snapshot`, aturan sell-through/surge) wajib tercakup unit test.
- Setiap AC P0 di §5 wajib punya bukti test/smoke/inspeksi.

### 8.3 Metrik Keberhasilan

1. Semua AC P0 (§5) lulus dan diverifikasi validator.
2. `npm test` hijau; integration/smoke lulus; coverage ≥70%.
3. `npm run db:reset` sukses dua kali berturut-turut dan mengembalikan baseline.
4. Alur penuh 3 gerbang → `locked` lulus; eksekusi ulang tidak menggandakan data; stok tidak pernah minus.
5. Surge setelah eksekusi mencabut approval lama, merilis sumber daya, membuat plan v2 + Gerbang 1 pending.
6. URL live Vercel + Supabase hidup dan lulus smoke sampai 19 Januari 2027.

---

## 9. Risiko, Asumsi & Keputusan Terbuka

| Risiko/Asumsi | Dampak | Mitigasi |
|---|---|---|
| Kredensial Supabase belum tersedia | WP1 tertunda | Kejar di WP0; mesin murni + unit test jalan tanpa DB; siapkan project dev dulu. |
| Ketidakcocokan kontrak dengan AI Engineering/UI | Integrasi lambat | `docs/contracts.md` + `docs/specs/architecture-essentials.md` dikunci; perubahan lewat planner. |
| AI Engineering mengubah data tanpa service | Guard terlewati | RLS deny-all; tidak memberi kredensial DB ke komponen lain; review migrasi. |
| State demo berubah oleh pengunjung | Juri melihat state aneh | Reset demo owner/admin, seed idempoten, dokumentasi reset. |
| Race condition stok / eksekusi ganda | Stok minus/data ganda | Transaksi + `FOR UPDATE` + cek ulang + unique constraint + idempotensi. |
| PDF gagal di serverless | Kit tidak tersedia | Runtime Node.js; status `failed` dapat diulang; template ringkas cadangan. |
| Data seed tidak memenuhi narasi margin/surge | Demo tidak sesuai | Test properti khusus margin basis & surge. |
| Waktu mepet / lingkup melebar | Tidak selesai | Ikuti WP; potong P1/P2; freeze 5 Jan 10.00 WIB. |

**Keputusan yang perlu dikonfirmasi pemilik proyek:** kredensial Supabase dev/prod, akses data `postgres.js` + RLS deny-all, batas backend↔AI Engineering, RBAC (hanya owner approve; admin/owner skenario & reset), aturan rekomendasi surge, dataset seed final.
