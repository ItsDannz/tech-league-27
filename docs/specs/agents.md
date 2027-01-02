# Kontrak Kerja Antar-Agent (`agents.md`)

Dokumen ini mengatur pembagian peran, batas kepemilikan file, protokol handoff, aturan perubahan kontrak, dan _Definition of Done_ untuk **fase backend** proyek **Lintasara Nasional (AI Expansion Agent)**.

> **Lingkup aktif:** backend saja (WP0–WP6). Frontend/UI berada di luar scope fase ini dan hanya ditandai kepemilikannya untuk fase berikutnya. **AI Engineering** (orkestrator agen, LLM, prompt/tool registry, `agent_runs`, `agent_steps`, `localizations`, timeline agen, endpoint pemicu agen) tetap ditandai sebagai **workstream tim terpisah** yang memanggil service backend.
> **Rujukan:** `docs/specs/prd.md`, `docs/specs/architecture.md`, `docs/specs/architecture-essentials.md`, `docs/backend-plan.md`, `docs/contracts.md`, `README.md`.

---

## 1. Peran & Tanggung Jawab Agent

| Agent | Peran Utama | Skill OpenCode yang Relevan | Tanggung Jawab Spesifik |
|---|---|---|---|
| **`orchestrator`** | Pengatur alur kerja | — | Menentukan urutan eksekusi (`planner` → `researcher` bila perlu → `backend` → `validator`), memantau kegagalan, memicu perbaikan bila `validator` memberi `FAIL`, menjaga lingkup WP aktif. |
| **`planner`** | Arsitek & pemilik spesifikasi | `ponytail`, `oss-research` | Memelihara `docs/specs/**`, `docs/contracts.md`, diagram/keputusan kontrak; menerjemahkan kebutuhan menjadi task/AC; **tidak menulis kode aplikasi**. |
| **`researcher`** | Periset eksternal | `oss-research` | Memverifikasi versi library/API/fitur platform sebelum scaffold atau saat keputusan teknis baru; mencatat sumber & tanggal; tidak menulis kode aplikasi. |
| **`backend`** | Eksekutor backend (satu-satunya penulis kode backend) | `ponytail`, `antislop-code`; `web-security-review` saat audit keamanan; `jest-supertest-e2e` hanya sebagai referensi pola pengujian API | Mengerjakan scaffold, skema/migrasi/seed, auth/RBAC, service & route handler, mesin deterministik, tiga gerbang, eksekusi, skenario ongkir, test unit/integration, smoke, README/env, deploy. |
| **`validator`** | Gatekeeper kualitas | `web-security-review`, `ponytail-review` | Menjalankan build/test/integration/smoke/coverage, memverifikasi seluruh AC P0 `prd.md`, memeriksa kontrak/RBAC/invariant, melaporkan `PASS`/`FAIL` + bukti. Tidak mengubah kode. |
| **`qa`** | Auditor kualitas non-blocking (opsional) | `ponytail-review`, `ponytail-audit` | Audit keterbacaan, keamanan, performa, celah test setelah `validator` PASS; tidak memblokir WP; boleh dilewati bila waktu mepet. |
| **`frontend`** | Pemilik UI (di luar scope fase ini) | `nextjs-pages` tidak dipakai (stack App Router); `ponytail`, `antislop` | Ditandai sebagai pemilik masa depan `app/(auth)/**`, `app/(dashboard)/**`, `components/**`; **tidak boleh menulis** pada fase backend ini. |
| **AI Engineering** | Workstream tim terpisah (bukan agent backend) | — | Pemilik `lib/agent/**`, `app/api/agent/**`, `agent_runs`, `agent_steps`, `localizations`, LLM prompt/tool; memanggil service backend; tidak menulis tabel domain langsung. |

> **Catatan:** tidak ada `.workflow/*` pada proyek ini. Seluruh handoff dilakukan lewat commit/PR, dokumen di `docs/specs/` & `docs/contracts.md`, dan laporan di percakapan/review.

---

## 2. Matriks Kepemilikan File & Direktori

| Path / Direktori | Pemilik Tunggal (Write) | Akses Baca | Aturan Ketat |
|---|---|---|---|
| `docs/specs/**` | `planner` | Semua agent | Executor/`validator` dilarang mengubah spesifikasi; perubahan kontrak lewat planner. |
| `docs/contracts.md` | `planner` | Semua agent | Kontrak detail data/API; saat ini memuat `reseller_terms`, dilengkapi bertahap. |
| `docs/diagrams/**`, `docs/diagrams/images/**` | `planner` | Semua agent | Diagram drawio + PNG; perubahan desain lewat planner/kesepakatan. |
| `docs/backend-plan.md`, `docs/use-case-specification.md`, `docs/demo-script.md` | `planner` | Semua agent | Rujukan produk/backend; tidak diedit executor. |
| `app/api/**` (kecuali `app/api/agent/**`) | `backend` | `frontend`, `validator` | Route handler tipis: auth → Zod → service → response. |
| `app/api/agent/**` | **AI Engineering** (tim terpisah) | `backend`, `validator` | Endpoint pemicu agen; wajib memanggil service backend dan melewati guard. |
| `lib/**` (kecuali `lib/agent/**`) | `backend` | Semua agent | Semua logika bisnis, mesin deterministik, service, adaptor, kit, auth, DB client. |
| `lib/agent/**` | **AI Engineering** (tim terpisah) | `backend`, `validator` | Orkestrator, prompt, tool registry, fallback LLM. |
| `db/schema/**`, `db/seed/**` | `backend` | Semua agent | Migrasi bernomor + seed/reset idempoten; tabel AI Engineering diajukan lewat backend/planner. |
| `scripts/smoke-backend.ts`, `scripts/**` (backend) | `backend` | `validator` | Smoke backend + helper migrasi/seed. |
| `tests/unit/**`, `tests/integration/**` | `backend` | `validator` | Unit Vitest tanpa DB; integration env-gated `RUN_DB_TESTS=1`. |
| `tests/e2e/**` | `frontend` (fase berikutnya) | Semua agent | E2E Playwright; di luar scope backend saat ini. |
| `components/**`, `app/(auth)/**`, `app/(dashboard)/**`, `app/layout.tsx`, `app/page.tsx` | `frontend` (di luar scope fase ini) | Semua agent | Tidak disentuh backend pada fase ini. |
| `README.md`, `.env.example`, `.gitignore`, `package.json` (root) | `backend` | Semua agent | `backend` memperbarui dokumentasi/env/scripted commands; jangan menaruh secret. |
| `.opencode/**` | User/pemilik repo | Semua agent | Tidak diubah agent tanpa instruksi eksplisit. |
| `docs/decisions/**` | `planner` | Semua agent | Catatan keputusan teknis tambahan bila ada. |

**Aturan umum:** satu file hanya boleh diubah pemiliknya. Jika perubahan backend membutuhkan perubahan kontrak/spesifikasi, backend mengajukan ke planner dan menunggu pembaruan `docs/specs/` sebelum melanjutkan bagian yang bergantung pada kontrak baru.

---

## 3. Protokol Handoff (Tanpa `.workflow`)

1. **Instruksi tugas:** user/orchestrator memberikan task ID (mis. `T-03`) dan WP aktif sesuai `docs/specs/prd.md` §6.
2. **Riset (bila perlu):** `researcher` melaporkan versi/sumber/rekomendasi di percakapan atau dokumen terpisah; `planner` mencatat keputusan di dokumen spesifikasi.
3. **Perencanaan:** `planner` memastikan AC & kontrak terkait sudah ada di `prd.md`/`architecture.md`/`architecture-essentials.md`.
4. **Eksekusi backend:** `backend` mengerjakan hanya task aktif, menjalankan test yang relevan, dan melaporkan:
   - **Status:** `COMPLETED` / `BLOCKED`
   - **Ringkasan perubahan**
   - **Daftar file**
   - **Bukti verifikasi** (perintah + output aktual)
   - **Catatan/deviasi** (bila ada)
5. **Review:** `validator` memverifikasi AC, kontrak, RBAC, dan menjalankan verifikasi; menulis `STATUS: PASS` atau `STATUS: FAIL` + tabel bukti + temuan.
6. **Perbaikan:** bila `FAIL`, backend memperbaiki dan mengulang; maksimal 2 putaran sebelum eskalasi ke user/orchestrator.
7. **QA (opsional):** `qa` menjalankan audit non-blocking setelah PASS bila waktu tersedia.
8. **Commit:** dilakukan hanya setelah PASS (atau sesuai instruksi user) pada branch fitur yang disepakati; **jangan commit langsung ke `main`**.

---

## 4. Aturan Ketat Kontrak API, Data & Lingkup

1. **Dilarang mengubah kontrak secara sepihak.** Path `/api`, method, nama field JSON, bentuk envelope `{data}`/`{error:{code,message,details?}}`, kode error, enum status, RBAC, dan invariant di `architecture-essentials.md` adalah kontrak tetap antara backend, frontend, dan AI Engineering.
2. **Perubahan kontrak melalui planner:** planner memperbarui `architecture.md` + `architecture-essentials.md` (+ `prd.md`/`contracts.md`/diagram bila perlu) sebelum backend mengubah implementasi.
3. **Scope discipline:** kerjakan hanya task/WP aktif. Jangan menambah endpoint, tabel, dependensi, atau fitur di luar AC task tanpa persetujuan user/planner.
4. **Larangan copy-paste mentah:** referensi open-source hanya inspirasi pola; tulis ulang sesuai konvensi proyek.
5. **Keamanan:** jangan pernah menaruh secret di repo/commit/README; `.env.local` di-ignore; `.env.example` hanya placeholder; error publik tidak memuat stack/secret.
6. **Data & angka:** uang integer rupiah, persen bps; tidak ada floating-point untuk uang; mesin deterministik wajib unit test; LLM tidak menghitung angka domain.
7. **AI Engineering boundary:** backend tidak bergantung pada AI Engineering; AI Engineering memanggil service backend di `architecture.md` §9 dan wajib melewati guard. Tabel AI (`agent_runs`, `agent_steps`, `localizations`) tidak dibuat backend kecuali diminta lewat task terpisah.

---

## 5. Skill & Konvensi Kode

- Gunakan skill proyek yang tersedia di `.opencode/skills/`: `ponytail` (perubahan minimum yang lengkap), `antislop-code` (kebersihan komentar), `web-security-review` (sebelum rilis/audit), `oss-research` (verifikasi versi/library).
- Skill `nestjs-prisma`/`nextjs-pages` dari referensi tidak menjadi acuan stack proyek ini (stack backend: Next.js App Router + Supabase + `postgres.js` + Zod + Vitest).
- Komentar hanya untuk "mengapa" yang tidak terlihat dari kode; tidak ada komentar dekoratif/restating obvious.
- Format pesan commit yang disarankan:
  - `feat(backend): add pricing engine and simulator endpoint`
  - `feat(db): add schema, RLS deny-all, idempotent seed/reset`
  - `test(backend): add gate guard and execution integration tests`
  - `docs(specs): add backend PRD and architecture`
- Jangan commit: `.env`/secret, `node_modules/`, hasil build (`.next/`, `dist/`), file generated/coverage, uploads/temp.

---

## 6. Checklist Definition of Done (DoD) per Agent

### 6.1 Backend (`backend`) — per task & WP
- [ ] Implementasi sesuai task/AC dan hanya menyentuh file milik backend (plus `README.md`/`.env.example` bila relevan).
- [ ] Input divalidasi Zod di batas route/service; envelope response/error konsisten; RBAC diterapkan.
- [ ] Logika domain ada di `lib/**` (bukan di route handler/komponen); angka memakai integer rupiah/bps.
- [ ] Transaksi untuk approval+audit dan reservasi stok; `FOR UPDATE`; constraint unik; idempoten bila relevan.
- [ ] RLS deny-all & akses server-only dipertahankan; tidak ada secret di repo.
- [ ] Test unit/integration ditambah/diperbarui; bila menyentuh alur penuh, perbarui `scripts/smoke-backend.ts`.
- [ ] `npm test` hijau; integration (`RUN_DB_TESTS=1`) lulus untuk area yang disentuh; coverage tetap ≥ 70% (di luar generated/seed data statis).
- [ ] `README.md`/`.env.example`/dokumen terkait diperbarui bila perilaku/env/endpoint berubah (tanpa mengubah `docs/specs/**` sepihak).
- [ ] Laporan handoff (§3) lengkap dengan bukti perintah + output.

### 6.2 Validator (`validator`)
- [ ] Semua AC P0 `docs/specs/prd.md` §5 yang tercakup task diverifikasi dengan bukti.
- [ ] Kontrak API/envelope/error/enum/RBAC sesuai `architecture-essentials.md`.
- [ ] Cek keamanan: RLS deny-all, tidak ada secret, error tidak membocorkan stack/secret, guard tidak bisa dilewati.
- [ ] Jalankan build, unit, integration/smoke, coverage; catat hasil aktual.
- [ ] Tulis `STATUS: PASS` atau `STATUS: FAIL` + tabel verifikasi + temuan; maksimal 2 putaran perbaikan.

### 6.3 Planner (`planner`)
- [ ] Tidak menulis kode aplikasi; hanya dokumen spesifikasi/kontrak/diagram.
- [ ] Setiap perubahan kontrak memperbarui `architecture.md` + `architecture-essentials.md` dan dokumen turunan (`prd.md`, `contracts.md`, diagram/PNG) secara konsisten.
- [ ] Nama entitas/endpoint/enum/error konsisten dengan `docs/diagrams/*` dan `docs/backend-plan.md`.

### 6.4 Orchestrator / QA
- [ ] Orchestrator menjaga urutan WP, memecah task sesuai `prd.md` §6, dan tidak memulai WP baru sebelum gate verifikasi WP sebelumnya.
- [ ] QA (opsional) melaporkan temuan non-blocking dalam format ringkas (temuan, dampak, saran); tidak mengubah kode.

---

## 7. Batas Fase & Hal yang Ditandai

- **AI Engineering (ditandai, di luar kepemilikan backend):** `lib/agent/**`, `app/api/agent/**`, `agent_runs`, `agent_steps`, `localizations`, `localize_offer`, prompt/LLM/fallback, timeline agen, endpoint pemicu run/approve. Backend hanya menyediakan service, data, dan guard; perubahan yang memengaruhi backend wajib lewat planner.
- **Frontend (di luar scope fase backend):** seluruh halaman/komponen UI; mengonsumsi endpoint backend tanpa mengubah kontrak.
- **Fase berikutnya:** setelah backend WP5–WP6 stabil, dokumen ini dapat diperluas untuk agent `frontend` dan workstream AI Engineering tanpa mengubah kontrak backend yang sudah terkunci.
