# Spesifikasi Frontend & Design System — AI Expansion Agent (P0)

> **Rujukan wajib:** `README.md`, `docs/contracts.md`, `docs/use-case-specification.md`, `docs/specs/agents.md`.
> **Batas kepemilikan:** Frontend hanya menulis di `app/(auth)/**`, `app/(dashboard)/**`, `app/layout.tsx`, `app/page.tsx`, `app/globals.css`, `components/**`, `frontend/**`, dan `docs/frontend-spec.md`. **Dilarang mengubah `app/api/**`, `lib/**`, `db/**` tanpa diskusi tim.**

---

## 1. Design System (Light Mode Tunggal — Minimalism & Swiss Style)

- **Target layar:** Desktop responsif hingga `1280px` (sidebar tetap `248px` + konten utama fleksibel).
- **Tema:** 1 tema *light mode* bersih, kontras teks ≥ 4,5:1, tanpa animasi kompleks/GSAP, komponen default `shadcn/ui` (Radix UI) + `lucide-react` + `recharts`.
- **Tipografi (`next/font/google`):**
  - UI & heading: **Fira Sans** (`--font-fira-sans`)
  - Data numerik, rupiah, `bps`, SKU, `snapshot_hash`, payload agen: **Fira Code** (`--font-fira-code`, `tabular-nums`)
- **Token Warna Semantik (`app/globals.css`):**
  - Primary `#1E40AF` (`#FFFFFF` di atasnya), Surface Background `#F8FAFC`, Card `#FFFFFF`, Muted `#E9EEF6`, Border `#D8E2F0`, Foreground `#0F172A`, Muted Foreground `#475569`.
  - Status selalu dipasangkan **ikon + teks** (bukan warna saja):
    - Berhasil (`valid`, `approved`, `locked`, `meets_target`, `restok`, `sent_mock`): Emerald (`#047857` / `#ECFDF5`)
    - Peringatan/Menunggu (`pending`, `awaiting_approval`, `preview`, `pantau`, label `Data Sintetis`): Amber (`#B45309` / `#FFFBEB`)
    - Gagal/Diblokir/Dicabut (`rejected`, `revoked`, `expired`, `missing`, `blocked`, `failed`, `promosi`): Red (`#B91C1C` / `#FEF2F2`)
    - Netral (`draft`, `superseded`, `released`, `calon`, `queued`): Slate (`#475569` / `#F1F5F9`)

---

## 2. Prinsip Arsitektur & RBAC UI

1. **Nol logika bisnis/harga di UI:** Seluruh angka harga, margin (`bps`), skor, alokasi, dan rekomendasi diambil dari API backend (`docs/contracts.md`). UI hanya memformat angka (`Rp 37.700`, `20,15%`) dan menampilkan data.
2. **Nol impor langsung `db/seed/*`:** Semua akses data melewati `frontend/api-client.ts` ke `/api/**` (dan `frontend/agent-adapter.ts` untuk fitur AI Engineering yang belum terpasang di `app/api/agent/**`).
3. **Label Data Sintetis:** Badge `Data Sintetis` tampil permanen di App Shell serta pada kartu tarif logistik, outbox, sell-through, dan draf adapter agen.
4. **Matriks RBAC di UI (selaras `docs/contracts.md` §4):**
   - `owner`: akses baca penuh + simulasi harga + Reset Demo + Skenario Freight Surge Makassar +35% + aksi keputusan gerbang (**Setujui / Ubah / Tolak**).
   - `admin`: akses baca penuh + simulasi harga + Reset Demo + Skenario Freight Surge; tombol keputusan gerbang dinonaktifkan dengan keterangan *"Hanya peran Owner yang dapat memutuskan gerbang"*.
   - `viewer`: akses baca penuh + simulasi harga + unduh PDF; tombol Reset Demo, Freight Surge, dan keputusan gerbang dinonaktifkan dengan keterangan peran.
5. **Penanganan Error Kontrak (`docs/contracts.md` §3):**
   - `401 UNAUTHENTICATED` → arahkan ke `/login`.
   - `403 FORBIDDEN` → tampilkan banner `role="alert"` hak akses tidak mencukupi.
   - `409` (`GATE_OUT_OF_ORDER`, `APPROVAL_NOT_PENDING`, `SNAPSHOT_MISMATCH`, `GATE_NOT_APPROVED`, `PLAN_NOT_EXECUTABLE`, `INSUFFICIENT_STOCK`, `SCENARIO_NOT_APPLICABLE`) → tampilkan ringkasan konflik yang bisa dibaca pengguna dan tombol muat ulang data rencana.
   - `400/422 VALIDATION_ERROR`, `404 NOT_FOUND`, `500 INTERNAL_ERROR` → pesan aman tanpa stack trace + aksi coba lagi.

---

## 3. Batas Adapter Sementara AI Engineering (`frontend/agent-adapter.ts`)

Karena `app/api/agent/**` dan `app/api/approvals/**` belum tersedia (workstream AI Engineering), frontend menyiapkan kontrak adapter di `frontend/agent-adapter.ts` dengan label jelas **`Adapter Sementara (AI Engineering)`**:

| Kapabilitas | Sumber Sementara | Target Endpoint Saat AI Engineering Siap |
|---|---|---|
| **Agent Activity Timeline** (`agent_runs`, `agent_steps`) | Fixture deterministik selaras 11 tool `README.md` §12 + disinkronkan dengan status plan & gerbang aktual dari `GET /api/plans/:id` | `GET /api/agent/runs?plan_id=` & `GET /api/agent/runs/:id/steps` |
| **Draf Lokalisasi & Penanda Klaim** (`localizations`) | Fixture draf per kota tujuan (Surabaya, Medan, Makassar) untuk 3 SKU + penanda otomatis klaim tanpa bukti | `GET /api/agent/localizations?plan_id=` |
| **Keputusan Gerbang (Setujui / Ubah / Tolak)** | Simulasi state lokal di sesi browser (tetap menghormati RBAC `owner`, urutan gerbang 1→2→3, & menampilkan `snapshot_hash` asli dari backend) sambil menampilkan indikator bahwa persistensi menunggu `app/api/agent/**` | `POST /api/agent/approvals/:gateId/decide` (atau endpoint mutasi gerbang yang disepakati) |

---

## 4. Peta Halaman P0

1. **`/login`** (`app/(auth)/login/`): Form email + password ke `POST /api/auth/login`, pilihan cepat 3 akun demo (`owner`/`admin`/`viewer` mengisi email + fokus password), ringkasan error aksesibel.
2. **`/dashboard`** (`app/(dashboard)/dashboard/`): Ringkasan brand, urutan prioritas 3 kota, margin brand vs reseller, ringkasan 3 gerbang, grafik Recharts *sell-through* (`GET /api/sell-through`), reseller pasif & rekomendasi `restok`/`pantau`/`promosi`, tombol **Uji Kenaikan Ongkir Makassar +35%** (`POST /api/scenarios/freight-surge`).
3. **`/products`** (`app/(dashboard)/products/`): Katalog 3 SKU (`GET /api/products`), matriks 5 dokumen (`bpom`, `halal`, `label`, `uji_kedaluwarsa`, `bukti_klaim`), hasil audit kesiapan per SKU × kota (`readiness_audits`) beserta alasan & temuan.
4. **`/pricing`** (`app/(dashboard)/pricing/`): Simulator harga *landed* interaktif (`POST /api/pricing/simulate`), grafik Recharts margin brand vs reseller per kota + target `20%` / `15–20%`, draf lokalisasi + penanda klaim tanpa bukti.
5. **`/resellers`** (`app/(dashboard)/resellers/`): Peringkat 12 reseller (`GET /api/resellers` + `reseller_scores`), shortlist & alasan, skema komisi/konsinyasi (`reseller_terms`), alokasi stok & kebutuhan kas (`stock_allocations`), unduh **Kit Peluncuran PDF** (`GET /api/kits/:id/download`), status **Outbox Mock** (`GET /api/outbox`).
6. **`/approvals`** (`app/(dashboard)/approvals/`): 3 gerbang berurutan (`GET /api/plans/:id/approvals`), bukti pendukung & `snapshot_hash`, aksi **Setujui/Ubah/Tolak** + catatan (RBAC `owner`), indikator `revoked`/`superseded`, **Agent Activity Timeline** (`AgentStep`), dan **Audit Log** (`GET /api/audit-logs`).
