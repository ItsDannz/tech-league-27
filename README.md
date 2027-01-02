# Tech League 27 — AI Expansion Agent

**Agen AI untuk perencanaan dan eksekusi ekspansi pasar brand lokal.**

[![Status](https://img.shields.io/badge/status-pre--implementation-orange)](#status-pengembangan)
[![Competition](https://img.shields.io/badge/Tech%20League-2026%2F27-blue)](https://gdgocipb.com)
[![License](https://img.shields.io/badge/license-MIT-green)](LICENSE)

Repositori ini adalah dokumentasi hidup dan basis kode untuk aplikasi web B2B yang membantu pemilik brand lokal merencanakan serta mengeksekusi ekspansi ke kota-kota baru: memeriksa kesiapan produk, menghitung harga _landed_ dan margin, melokalkan penawaran, menilai reseller lokal, mengalokasikan stok, serta memantau _sell-through_.

> **Kode proyek internal:** Lintasara Nasional.  
> **Nama produk publik:** belum dikunci. “Lintasara” tidak digunakan sebagai nama publik karena kemiripan dengan merek yang sudah ada; nama final akan diumumkan setelah pengecekan merek dan domain.  
> **Status:** pra-implementasi. Seluruh fitur berstatus _Rencana_ sampai kode dan _deployment_ tersedia.

---

## Daftar Isi

1. [Project Header](#1-project-header)
2. [Key Features](#2-key-features)
3. [Tech Stack](#3-tech-stack)
4. [System Prerequisites](#4-system-prerequisites)
5. [Environment Variables](#5-environment-variables)
6. [Getting Started](#6-getting-started)
7. [Usage Example](#7-usage-example)
8. [Demo Credentials](#8-demo-credentials)
9. [License & Acknowledgments](#9-license--acknowledgments)
10. [Product Context & Problem](#10-product-context--problem)
11. [Solution & Target User](#11-solution--target-user)
12. [Agent Workflow & Human-in-the-Loop](#12-agent-workflow--human-in-the-loop)
13. [System Architecture & Data Model](#13-system-architecture--data-model)
14. [Repository Structure](#14-repository-structure)
15. [Team & Division of Work](#15-team--division-of-work)
16. [Development Timeline & Milestones](#16-development-timeline--milestones)
17. [Guidebook Deliverables Checklist](#17-guidebook-deliverables-checklist)
18. [Scope, Risks & Guardrails](#18-scope-risks--guardrails)
19. [Roadmap](#19-roadmap)
20. [Contributors](#20-contributors)

---

## Status Pengembangan

| Tahap | Status |
|---|---|
| README dan spesifikasi awal | Selesai |
| _Scaffold_ Next.js + Supabase | Belum |
| Skema database dan data seed sintetis | Belum |
| Mesin harga _landed_ deterministik | Belum |
| Orkestrator agen dan _tool calling_ | Belum |
| Tiga gerbang persetujuan | Belum |
| Halaman reseller, stok, dan _sell-through_ | Belum |
| _Deployment_ publik | Belum |
| Proposal, poster, video, surat orisinalitas | Belum |

---

## 1. Project Header

| Item | Keterangan |
|---|---|
| **Nama proyek** | Tech League 27 — AI Expansion Agent |
| **Kode proyek internal** | Lintasara Nasional |
| **Kompetisi** | Tech League 2026/27 — Cabang Software Development |
| **Penyelenggara** | GDGoC IPB University |
| **Tema** | _Agentic Era: Human-AI Collaboration in the Digital Economy_ |
| **Bentuk produk** | Aplikasi web B2B (SaaS) untuk pemilik brand lokal dan admin ekspansi |
| **Status** | Pra-implementasi; README ini menjadi spesifikasi hidup |
| **Repositori** | <https://github.com/ItsDannz/tech-league-27> |
| **Live app** | _Menyusul setelah deployment_ |
| **Video demonstrasi** | _Menyusul setelah produksi video_ |
| **Lisensi** | MIT — lihat [LICENSE](LICENSE) |
| **Kontributor repositori** | [@ItsDannz](https://github.com/ItsDannz), [@ajizaenulm](https://github.com/ajizaenulm) |

### Ringkasan eksekutif

Brand lokal sering sudah kuat di kota asal, tetapi belum mampu berekspansi ke kota lain karena lima pekerjaan saling terkait: kesiapan izin dan label, harga _landed_ antarpulau, lokalisasi penawaran, rekrutmen reseller/mitra lokal, serta alokasi stok dan kas. Aplikasi ini menghadirkan agen AI yang merencanakan ekspansi bertahap, menghitung dampak ekonominya secara deterministik, meminta persetujuan manusia pada keputusan komersial, lalu mengeksekusi paket peluncuran kota dan memantau hasilnya.

**Batas MVP:** 1 brand sintetis, 3 SKU, 1 kota asal + 3 kota tujuan, 12 calon reseller, 3 gerbang persetujuan, dan seluruh data eksternal di-/_mock_/ dengan label jelas.

---

## 2. Key Features

> Semua fitur di bawah berstatus **Rencana** sampai implementasi diverifikasi.

| # | Fitur | Deskripsi | Prioritas |
|---|---|---|---|
| 1 | **Rollout Dashboard** | Ringkasan brand, prioritas kota, margin per kota, status persetujuan, peringatan risiko, dan _sell-through_ | P0 |
| 2 | **Product & Readiness** | Katalog SKU, dokumen, izin, label, sertifikasi, dan audit kesiapan ekspansi | P0 |
| 3 | **Pricing & Localization** | Simulator harga _landed_, skenario margin, perbandingan kirim langsung vs _micro-fulfillment_, draf lokalisasi | P0 |
| 4 | **Reseller & Stock** | Skor 12 calon reseller, skema komisi/konsinyasi, alokasi stok awal, kit peluncuran PDF, _onboarding_ | P0 |
| 5 | **Approval Center & Agent Timeline** | Tiga gerbang persetujuan, bukti pendukung, _trace_ langkah agen, audit log, dan _re-plan_ saat kondisi berubah | P0 |
| 6 | **Sell-through Monitoring** | Penjualan per kota/SKU, reseller pasif, pemicu restok, dan rekomendasi penyesuaian | P0 |
| 7 | **Peta interaktif Indonesia** | Visualisasi kota tujuan dan urutan peluncuran | P1 |
| 8 | **Perbandingan skenario lanjutan** | Lebih dari dua skenario harga/stok dalam satu tampilan | P1 |

### Fitur yang tidak dikerjakan pada MVP

- Integrasi API logistik, _marketplace_, pembayaran, atau perizinan yang nyata.
- Pengiriman stok fisik dan transaksi konsinyasi nyata.
- Ekspansi ke 34 provinsi sekaligus.
- Aplikasi mobile native.
- Pembuatan perjanjian hukum otomatis.

### Rincian fitur inti

#### 2.1 Rollout Dashboard

- Menampilkan kota asal dan tiga kota tujuan.
- Menunjukkan skor prioritas kota, margin brand, margin reseller, dan status “Layak / Di bawah target / Ditunda”.
- Menampilkan ringkasan tiga gerbang persetujuan.
- Menampilkan peringatan jika ongkir berubah atau reseller tidak aktif.

#### 2.2 Product & Readiness

- Menampilkan 3 SKU beserta HPP, stok, masa simpan, komposisi, dan dokumen.
- Memeriksa checklist izin edar, label, sertifikasi, dan klaim produk.
- Memberi status “Siap”, “Perlu perbaikan”, atau “Belum layak diluncurkan”.
- Menyediakan alasan dan bukti untuk setiap temuan.

#### 2.3 Pricing & Localization

- Menghitung harga jual per kota berdasarkan HPP, kemasan, ongkir, asuransi, _fee marketplace_, dan margin reseller.
- Membandingkan skenario harga dan target margin.
- Menyediakan simulasi kenaikan ongkir.
- Menyusun draf konten lokalisasi dan menandai klaim tanpa bukti.

#### 2.4 Reseller & Stock

- Menilai 12 pendaftar reseller berdasarkan pengalaman, wilayah, kanal, dan kemampuan pembayaran.
- Menghasilkan daftar pendek dengan alasan yang dapat dijelaskan.
- Menyusun skema komisi/konsinyasi dan alokasi stok awal.
- Menghasilkan kit peluncuran kota dan mengirim _onboarding_ melalui adapter _mock_.

#### 2.5 Approval Center & Agent Timeline

- Menampilkan tiga gerbang persetujuan: harga/margin, klaim/izin, dan reseller/alokasi stok.
- Mendukung aksi **Setujui**, **Ubah**, dan **Tolak** disertai catatan.
- Menampilkan urutan langkah agen, _tool_ yang dipanggil, input/output ringkas, dan sumber data.
- Menyimpan audit log setiap keputusan.

---

## 3. Tech Stack

| Lapisan | Teknologi | Lisensi | Catatan |
|---|---|---|---|
| Bahasa | TypeScript | Apache-2.0 | Satu bahasa untuk frontend dan backend |
| Framework | Next.js (App Router), React | MIT | _Monolith modular_ dalam satu repositori |
| Styling | Tailwind CSS | MIT | Token warna dan spacing |
| Komponen UI | shadcn/ui, Radix UI, Lucide Icons | MIT / ISC | Komponen dasar yang dapat disesuaikan |
| Grafik | Recharts | MIT | Margin, _sell-through_ |
| Autentikasi & database | Supabase (Postgres, Auth, Storage) | Layanan; klien MIT | Data demo dan akun demo |
| Validasi | Zod | MIT | Validasi input dan output _tool_ |
| Agen | Vercel AI SDK + penyedia LLM (Gemini/OpenAI/OpenRouter) | Apache-2.0 | _Tool calling_ terstruktur; orkestrator disimpan di database |
| Peta | Leaflet + OpenStreetMap _(opsional, P1)_ atau SVG statis | BSD-2 / atribusi OSM | Tidak menjadi dependensi inti |
| Dokumen | `@react-pdf/renderer` | MIT | Kit peluncuran dan ringkasan |
| Pengujian | Vitest + Playwright | MIT / Apache-2.0 | Unit test mesin harga; E2E alur utama |
| Deployment | Vercel + Supabase | Gratis | URL publik untuk juri |

**Prinsip teknis:**

- **LLM tidak menghitung uang.** Harga, margin, alokasi stok, dan skor dihitung oleh mesin deterministik.
- **Persetujuan ditegakkan di lapisan layanan/backend**, bukan hanya dengan menyembunyikan tombol di UI.
- **Semua adaptor eksternal memiliki mode _mock_**, sehingga demo tidak bergantung pada layanan pihak ketiga.
- Versi final dependensi akan dikunci di `package.json` setelah _scaffold_.

---

## 4. System Prerequisites

### Untuk menjalankan secara lokal (setelah _scaffold_ tersedia)

- Node.js 20 LTS atau lebih baru
- npm 10+ (atau _package manager_ yang disepakati tim)
- Git
- Akun Supabase dan proyek Supabase (URL + kunci API)
- Kunci API penyedia LLM (Gemini, OpenAI, atau OpenRouter)
- Browser desktop modern (Chrome/Edge)
- Akun Vercel untuk _deployment_

### Untuk menilai hasil lomba

- Tidak perlu instalasi.
- Buka URL _live app_ yang akan dicantumkan di README final.
- Gunakan akun demo yang tersedia pada bagian [Demo Credentials](#8-demo-credentials).

---

## 5. Environment Variables

Nama variabel direncanakan sebagai berikut. Berkas `.env.example` akan ditambahkan setelah _scaffold_. **Jangan pernah meng-_commit_ `.env.local` atau kunci rahasia.**

| Variabel | Wajib | Lingkup | Keterangan |
|---|---|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | Ya | Klien | URL proyek Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Ya | Klien | Kunci anonim Supabase |
| `SUPABASE_SERVICE_ROLE_KEY` | Ya | Server | Kunci layanan; hanya untuk seed/admin server |
| `LLM_PROVIDER` | Ya | Server | `google`, `openai`, atau `openrouter` |
| `LLM_MODEL` | Ya | Server | Model yang mendukung _tool calling_ |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Kondisional | Server | Jika memakai Gemini |
| `OPENAI_API_KEY` | Kondisional | Server | Jika memakai OpenAI |
| `OPENROUTER_API_KEY` | Kondisional | Server | Jika memakai OpenRouter |
| `NEXT_PUBLIC_APP_URL` | Ya | Klien | URL aplikasi untuk tautan dan PDF |
| `DEMO_MODE` | Tidak | Server | `true` untuk membatasi aksi eksternal ke _mock_/outbox |

**Aturan:** kunci LLM dan `SUPABASE_SERVICE_ROLE_KEY` hanya boleh dipakai di server. Data demo tidak boleh memuat data pribadi nyata.

---

## 6. Getting Started

> **Status saat ini:** repositori baru berisi README dan LICENSE; aplikasi belum di-_scaffold_. Langkah berikut adalah target yang akan diaktifkan setelah kode tersedia.

```bash
git clone https://github.com/ItsDannz/tech-league-27.git
cd tech-league-27
npm install
cp .env.example .env.local
# isi environment variables
npm run db:seed
npm run dev
```

Buka `http://localhost:3000`.

### Perintah yang direncanakan

| Perintah | Fungsi |
|---|---|
| `npm run dev` | Menjalankan aplikasi pengembangan |
| `npm run build` | Membangun aplikasi produksi |
| `npm run start` | Menjalankan hasil build |
| `npm run db:seed` | Mengisi data sintetis: 1 brand, 3 SKU, 4 kota, 12 reseller |
| `npm run db:reset` | Mengembalikan data demo ke kondisi awal |
| `npm test` | Unit test mesin harga dan aturan kesiapan |
| `npm run test:e2e` | Uji alur utama: agen → persetujuan → kit |

### Deployment

1. Hubungkan repositori ke Vercel.
2. Tambahkan _environment variables_ pada pengaturan proyek.
3. Jalankan migrasi dan seed database Supabase.
4. Pastikan URL publik dapat diakses tanpa login atau dengan akun demo.
5. Perbarui bagian **Live app** di README final.

---

## 7. Usage Example

### Skenario demo

1. Masuk sebagai pemilik brand.
2. Pilih brand dan instruksikan: _“Bawa tiga SKU ke Surabaya, Medan, dan Makassar. Target margin brand minimal 20%, margin reseller 15–20%. Cek izin dan label, hitung harga landed, nilai 12 calon reseller, dan alokasikan stok awal. Jangan kirim stok atau menerbitkan penawaran sebelum saya setujui.”_
3. Agen menampilkan rencana dan memanggil _tool_: katalog, audit kesiapan, tarif logistik, harga _landed_, skor kota.
4. Pemilik meninjau hasil audit dan simulator harga.
5. **Gerbang 1:** pemilik menyetujui harga dan margin per kota.
6. **Gerbang 2:** pemilik memverifikasi klaim/izin dan draf lokalisasi.
7. **Gerbang 3:** pemilik menyetujui shortlist reseller, skema komisi, dan alokasi stok.
8. Agen membuat kit peluncuran kota dan mengirim _onboarding_ melalui adapter _mock_.
9. Skenario perubahan: tarif ke Makassar naik 35% → agen menghitung ulang → margin turun di bawah target → agen mengusulkan penundaan, _micro-fulfillment_, atau perubahan harga → pemilik menyetujui ulang.
10. Dashboard menampilkan _sell-through_ dan rekomendasi restok.

**Hasil yang diharapkan:** rencana ekspansi yang dapat diaudit, harga dan margin yang terlindungi, reseller yang tersaring, serta keputusan yang disetujui manusia.

---

## 8. Demo Credentials

> Akan diisi setelah _seed_ dan _deployment_. Jangan menulis kata sandi nyata di README publik.

| Peran | Email | Kata sandi | Status |
|---|---|---|---|
| Pemilik brand | `demo-owner@example.test` | _Menyusul_ | Belum aktif |
| Admin ekspansi | `demo-admin@example.test` | _Menyusul_ | Belum aktif |
| Viewer | `demo-viewer@example.test` | _Menyusul_ | Belum aktif |

**Data demo:** seluruh nama brand, SKU, kota, reseller, angka biaya, dan tarif adalah sintetis. Setiap data _mock_ diberi label pada antarmuka.

---

## 9. License & Acknowledgments

Proyek ini menggunakan **MIT License**; lihat [LICENSE](LICENSE).

**Pustaka dan layanan pihak ketiga** yang direncanakan akan dicantumkan beserta lisensinya pada proposal dan _pitch deck_ final. Ringkasan:

- Next.js, React, Tailwind CSS, shadcn/ui, Radix UI, Recharts, `@react-pdf/renderer`, Zod, Lucide Icons — lisensi terbuka (MIT/ISC/Apache-2.0).
- Supabase dan Vercel — layanan pihak ketiga dengan ketentuan masing-masing.
- Leaflet dan OpenStreetMap — BSD-2/atribusi OSM; hanya jika peta interaktif dipakai.
- Model bahasa dari penyedia yang dipilih — mengikuti ketentuan penyedia.

**Referensi pola dan inspirasi:**

- *Guidebook Software Development Competition Tech League 2026/27*, GDGoC IPB University.
- Studi kasus **Oriflakes** (SWAG Business Case Competition 2026, UGM) — pola produk lokal, komunitas reseller, dan ekspansi lintas batas.
- **Injection 2.0 Business Case Competition 2025** (FEB Universitas Brawijaya) — pola manajemen risiko dan ketahanan bisnis digital.
- **#YourEverydayCompanion** (Tim ITB, BCC IPB Business Festival 2026) — pola pembayaran digital terintegrasi dan retensi pengguna.

Tidak ada kode, aset, atau data pihak ketiga yang disalin tanpa atribusi. Seluruh data demo dibuat sintetis.

---

## 10. Product Context & Problem

### Masalah

Brand lokal dengan 10–30 SKU sering sudah memiliki produk yang diterima di kota asal, tetapi belum mampu melakukan ekspansi nasional karena:

1. **Kesiapan produk tidak jelas** — izin edar, label, sertifikasi, klaim, dan masa simpan.
2. **Ekonomi pengiriman antarpulau tidak terhitung** — ongkir, asuransi, kerusakan, _lead time_, dan biaya _fulfillment_ kota tujuan.
3. **Penawaran belum sesuai pasar lokal** — ukuran, bundling, harga, bahasa, dan momen promosi.
4. **Komunitas reseller tidak tersedia** — sulit menemukan, menilai, dan mengaktifkan mitra lokal.
5. **Stok dan kas berisiko** — alokasi awal salah menyebabkan stok mati atau kehabisan.

### Mengapa solusi eksisting belum cukup

- **Marketplace** menyediakan _listing_ dan pengiriman, tetapi tidak memilih kota berdasarkan margin, memverifikasi izin/label, merekrut komunitas reseller, atau mengalokasikan stok.
- **Konsultan ekspor/ekspansi** mahal dan tidak mengeksekusi pemantauan harian.
- **ERP** mencatat transaksi, tetapi tidak merencanakan urutan kota dan dampak ekonominya.
- **ChatGPT generik** tidak memiliki data katalog, mesin harga, daftar reseller, gerbang persetujuan, dan jejak audit.

**Peluang:** agen yang menggabungkan perencanaan ekspansi, kalkulasi ekonomi deterministik, dan eksekusi berizin.

---

## 11. Solution & Target User

### Pengguna utama

**Pemilik brand lokal makanan ringan/kopi** dengan 10–30 SKU, omzet Rp500 juta–Rp3 miliar per bulan, sudah memiliki komunitas reseller kecil di kota asal, dan ingin hadir di 3–5 kota lain.

**Bukan pengguna utama:** perusahaan multinasional dengan tim ekspor sendiri, marketplace, atau konsumen akhir.

### Nilai yang ditawarkan

- **Akses pasar baru** dengan risiko yang terukur.
- **Margin terlindungi** melalui harga _landed_ dan skenario yang dapat diuji.
- **Stok dan kas lebih efisien** melalui alokasi bertahap dan pemantauan _sell-through_.
- **Komunitas reseller aktif** melalui penyaringan, paket _onboarding_, dan pemantauan.
- **Keputusan yang dapat diaudit** melalui tiga gerbang persetujuan dan _Agent Activity Timeline_.

### Model bisnis yang akan divalidasi

- Langganan per brand per paket kota.
- Paket peluncuran kota.
- _Success fee_ atas GMV inkremental kota baru.
- Bagi hasil dengan mitra lokal (koperasi/reseller hub).

---

## 12. Agent Workflow & Human-in-the-Loop

### Instruksi tingkat tinggi

> “Bawa tiga SKU ke Surabaya, Medan, dan Makassar. Target margin brand minimal 20%, margin reseller 15–20%. Cek izin dan label, hitung harga _landed_ per kota, rekrut reseller lokal, dan alokasikan stok awal. Jangan kirim stok atau menerbitkan penawaran sebelum saya setujui.”

### Dekomposisi

1. Ambil katalog, stok, HPP, dan dokumen produk.
2. Audit kesiapan produk: izin edar, label, halal/sertifikasi, masa simpan, klaim.
3. Ambil tarif logistik antarpulau dan biaya _fulfillment_; hitung harga _landed_ per kota.
4. Nilai daya tarik tiap kota: permintaan, kompetitor, kanal, dan calon mitra.
5. Susun urutan kota dan skema harga; tandai kota yang marginnya di bawah target.
6. Nilai 12 calon reseller/mitra lokal; buat daftar pendek dan kit _onboarding_.
7. Susun alokasi stok awal dan kebutuhan kas.
8. Tampilkan **Gerbang 1: harga dan margin**.
9. Tampilkan **Gerbang 2: izin, label, dan klaim**.
10. Tampilkan **Gerbang 3: reseller, komisi, dan alokasi stok**.
11. Setelah disetujui: buat kit peluncuran kota, kirim kit, terbitkan penawaran ke kanal _mock_.
12. Pantau _sell-through_; jika ongkir naik atau reseller tidak aktif, hitung ulang dan minta persetujuan.

### Daftar _tool_

| Tool | Jenis | Fungsi |
|---|---|---|
| `query_catalog_stock` | Kueri DB | Katalog, HPP, stok, masa simpan, dokumen |
| `audit_kesiapan_produk` | Rule engine + LLM | Cek izin, label, klaim, dokumen |
| `get_logistics_rates` | API/_mock_ | Tarif antarpulau, asuransi, _lead time_ |
| `compute_landed_cost` | Deterministik | Harga per kota, margin brand, margin reseller |
| `score_market_city` | DB + aturan | Potensi kota: permintaan, kompetitor, kanal, mitra |
| `localize_offer` | LLM | Bahasa, bundling, harga, materi promosi lokal |
| `score_reseller_partners` | DB + aturan | Peringkat calon reseller/koperasi/toko oleh-oleh |
| `allocate_stock` | Deterministik | Alokasi stok awal per kota dan kebutuhan kas |
| `generate_city_launch_kit` | Generate file | PDF paket peluncuran + kit reseller |
| `send_partner_onboarding` | Webhook/email _mock_ | Kirim kit setelah persetujuan |
| `track_sell_through` | DB | Penjualan per kota/SKU, reseller pasif, restok |

### Tiga gerbang persetujuan

| Gerbang | Yang disetujui | Konsekuensi jika belum disetujui |
|---|---|---|
| **Gerbang 1** | Harga jual, asumsi biaya, target margin per kota | Publikasi harga/kit tertahan |
| **Gerbang 2** | Klaim label, izin, sertifikasi, draf lokalisasi | Konten tidak boleh diterbitkan |
| **Gerbang 3** | Reseller terpilih, komisi/konsinyasi, alokasi stok dan kas | _Onboarding_ dan alokasi stok tidak berjalan |

**Perubahan setelah persetujuan membatalkan persetujuan terkait.** Contoh: kenaikan ongkir Makassar 35% menurunkan margin di bawah target → agen menghitung ulang dan mengusulkan penundaan, _micro-fulfillment_, atau perubahan harga → pemilik menyetujui ulang.

---

## 13. System Architecture & Data Model

### Arsitektur logis

```text
Browser (Next.js App Router)
        │
        ▼
Next.js API / Server Actions
  ├── Agent Orchestrator (state machine + Vercel AI SDK)
  ├── Readiness Rules Engine
  ├── Pricing Engine (deterministik)
  ├── Approval Service (3 gates, audit)
  ├── Document Service (PDF kit)
  └── Mock Adapters (logistik, pasar, marketplace, notifikasi)
        │
        ▼
Supabase Postgres + Auth + Storage
```

### Alur satu _run_ agen

1. Pengguna memberi tujuan; sistem membuat `agent_run`.
2. Planner menyusun dekomposisi dan memilih _tool_; setiap langkah dicatat di `agent_steps`.
3. _Tool_ baca (katalog, tarif, aturan, DB) dijalankan; hasil menjadi konteks langkah berikutnya.
4. Agen menyiapkan keputusan dan menunggu **Gerbang 1**.
5. Setelah disetujui, agen melanjutkan ke **Gerbang 2** dan **Gerbang 3**.
6. Aksi eksternal (_mock_) hanya berjalan setelah record `approvals` berstatus `approved`.
7. Audit log mencatat aktor, waktu, perubahan, dan bukti.

### Entitas data utama

Entitas backend mengikuti `docs/backend-plan.md` §5 dan CDM `docs/diagrams/cdm.drawio`; model fisik (kolom, tipe, PK/FK, constraint) ada di `docs/diagrams/pdm.drawio`. Diagram lain (use case, activity, DFD, sequence) ada di `docs/diagrams/`, ERD ada di `docs/diagrams/erd.drawio`, dan PNG hasil ekspor seluruh halaman tersedia di `docs/diagrams/images/`.

| Entitas | Fungsi |
|---|---|
| `users` | Akun demo, peran, dan kontrol akses |
| `brands` | Profil brand, kota asal, target margin ekspansi |
| `products` | SKU, HPP, stok, masa simpan, komposisi |
| `product_documents` | Izin, label, sertifikat, bukti klaim |
| `cities` | Kota asal/tujuan, faktor pasar, skor dasar |
| `city_requirements` | Aturan kesiapan per kota yang merujuk `knowledge_sources` |
| `logistics_rates` | Tarif, asuransi, _lead time_, versi, dan status aktif |
| `resellers` | Calon reseller/mitra lokal: kapasitas, rekam jejak, status |
| `reseller_terms` | Skema komisi/konsinyasi per reseller yang disetujui pada Gerbang 3 |
| `knowledge_sources` | Checklist izin, aturan, dan sumber pengetahuan |
| `launch_plans` | Versi rencana, status, urutan kota, rekomendasi, _supersedes_ |
| `approvals` | Tiga gerbang persetujuan, `snapshot_hash`, payload, keputusan |
| `audit_logs` | Jejak audit aktor, aksi, nilai sebelum/sesudah, bukti |
| `readiness_audits` | Hasil audit kesiapan per rencana, SKU, dan kota |
| `pricing_scenarios` | Harga _landed_, margin, asumsi tarif per rencana/SKU/kota |
| `city_scores` | Skor prioritas kota per rencana |
| `reseller_scores` | Skor dan peringkat reseller per rencana |
| `stock_allocations` | Alokasi stok dan kebutuhan kas per rencana/reseller/SKU |
| `launch_kits` | Kit peluncuran kota (PDF) dan statusnya |
| `outbox_messages` | Email/notifikasi/_webhook_ _mock_ |
| `sell_through` | Penjualan sintetis dan rekap per rencana/reseller/kota/SKU |

Tabel milik AI Engineering (`agent_runs`, `agent_steps`, `localizations`) berada di luar CDM backend dan didokumentasikan di `docs/diagrams/cdm-ai-engineering.drawio`.

### Non-functional requirements

- URL publik dapat diakses tanpa login atau dengan akun demo.
- Seed/reset data satu klik; _idempotent_.
- Satu _run_ agen selesai <30 detik; jika LLM gagal, tersedia rencana deterministik.
- Persetujuan ditegakkan di _backend_; tidak bisa dilewati lewat pemanggilan API langsung.
- Data 100% sintetis; tidak ada PII nyata; semua _mock_ diberi label.
- Kompatibel dengan Chrome/Edge desktop; responsif sampai 1280 px.

---

## 14. Repository Structure

> Struktur target setelah _scaffold_. Saat ini repositori hanya berisi README dan LICENSE.

```text
tech-league-27/
├── app/
│   ├── (auth)/
│   │   └── login/
│   ├── (dashboard)/
│   │   ├── dashboard/
│   │   ├── products/
│   │   ├── pricing/
│   │   ├── resellers/
│   │   └── approvals/
│   ├── api/
│   │   ├── agent/
│   │   ├── approvals/
│   │   ├── pricing/
│   │   └── resellers/
│   ├── layout.tsx
│   └── page.tsx
├── components/
│   ├── ui/                 # komponen dasar shadcn/ui
│   ├── dashboard/
│   ├── products/
│   ├── pricing/
│   ├── resellers/
│   ├── approvals/
│   └── shared/             # StatusBadge, DataTable, AgentStep, dll.
├── lib/
│   ├── agent/              # orkestrator, tool registry, prompt
│   ├── pricing/            # mesin landed cost deterministik
│   ├── readiness/          # aturan audit kesiapan
│   ├── approvals/          # penegakan gerbang dan audit
│   ├── adapters/           # mock logistik, pasar, marketplace, notifikasi
│   └── validation/         # skema Zod
├── db/
│   ├── schema/
│   └── seed/
├── docs/
│   ├── contracts.md        # kontrak halaman, data, API
│   ├── decisions/          # catatan keputusan teknis
│   └── demo-script.md
├── public/
├── tests/
│   ├── unit/
│   └── e2e/
├── README.md
├── LICENSE
└── package.json
```

**Aturan struktur:** kode fitur tidak boleh mengimpor data seed secara langsung; semua akses data melalui lapisan layanan. Komponen visual tidak mengandung logika harga atau aturan bisnis.

---

## 15. Team & Division of Work

### Struktur 3 orang: frontend dan UI/UX digabung

Frontend dan UI/UX berada di bawah tanggung jawab **B** agar tidak ada penantian _mockup_ dan _handoff_ desain. **C** beralih ke peran **Product, Content & QA Lead** yang memastikan masalah, alur, konten, dan kualitas—bukan menjadi penghalang coding.

| Kode | Peran | GitHub | Tanggung jawab utama |
|---|---|---|---|
| **A** | Tech Lead — Backend | [@ItsDannz](https://github.com/ItsDannz) | Skema DB, autentikasi, mesin harga deterministik, penegakan _approval_, adapter _mock_, audit, deployment, pengujian backend |
| **B** | **Frontend & UI/UX Engineer** | [@ajizaenulm](https://github.com/ajizaenulm) | Desain antarmuka + implementasi frontend: _design tokens_, komponen, dashboard, simulator, reseller, approval center, _agent timeline_, _error state_, integrasi API, operator demo |
| **C** | **Product, Content & QA Lead** | _TBD_ | Validasi pengguna, alur & skenario demo, _copywriting_, proposal bagian B–C/F–G, poster (konten), video, orisinalitas, QA fungsional/visual; membantu frontend bila memiliki kemampuan coding | 
| **A, B, C** | Agent Engineering | orkestrator agen, _tool registry_ | 

**Kontributor repositori:** commit awal dan pemeliharaan repositori dilakukan dengan akun **[ItsDannz](https://github.com/ItsDannz)** bersama kontributor **[ajizaenulm](https://github.com/ajizaenulm)** (Anggota B). Anggota C akan ditambahkan sebagai kontributor setelah nama dan akun GitHub-nya dikonfirmasi.

### Pembagian kerja frontend–UI/UX (B) dan pengawasan produk/QA (C)

- **B memegang keputusan visual dan implementasinya.** B tidak perlu menunggu _mockup_ _high-fidelity_; cukup membuat _design token_ dan komponen dasar, lalu langsung membangun halaman dari kontrak data A.
- **C tidak menjadi penghalang.** C bekerja paralel pada validasi, _copy_, skenario demo, QA _checklist_, proposal, poster, dan video. C memberikan _design review_ setelah halaman fungsional terbentuk, bukan sebelum B mulai.
- **A membantu integrasi frontend** setelah backend/agen stabil—misalnya menghubungkan _endpoint_, memperbaiki _state_ yang macet, atau membereskan _bug_ integrasi.
- **Jika C mampu coding,** C mengambil 1–2 halaman sederhana (misalnya _Monitoring_ atau halaman statis) untuk mengurangi beban B.
- **Pembatasan beban B:** satu tema saja, tanpa animasi kompleks, peta statis/SVG lebih dulu, dan komponen default shadcn/ui; tidak ada _pixel-perfect_ sebelum alur data benar.

### RACI artefak lomba

| Artefak | _Responsible_ | _Accountable_ | _Consulted_ | _Informed_ |
|---|---|---|---|---|
| UI/UX & frontend | B | B | C, A | Semua |
| Proposal Teknis | C | C | A, B | Semua |
| Poster Karya | B (visual), C (konten & QR) | C | A | Semua |
| Surat Orisinalitas | C | Ketua tim | A, B | Semua |
| Repositori + README | A | A | B, C | Semua |
| Aplikasi Berjalan | A, B | A | C | Semua |
| Video Demonstrasi | C (produksi), B (operator) | C | A | Semua |
| QA akhir | C | C | A, B | Semua |
| Pitch Deck Final | C | C | A, B | Semua |

### Prinsip kolaborasi

- **Kontrak lebih dulu, desain menyusul.** A dan B bekerja dari kontrak halaman, data, API, dan status UI; B tidak menunggu _mockup_ *high-fidelity* C karena UI/UX sudah menyatu di B.
- **Frontend memakai komponen default** (shadcn/ui) dan data _fixture_/_API mock_ hingga backend siap.
- **C tidak menjadi penghalang:** C menyiapkan validasi, _copy_, QA _checklist_, poster, video, dan proposal; _design review_ dilakukan setelah struktur fungsional terbentuk.
- **A membantu integrasi frontend** setelah backend stabil; jangan biarkan B menjadi satu-satunya orang yang bisa menyentuh UI.
- **Stand-up 15 menit** setiap pagi; **QA bersama 30 menit** setiap sore.
- Semua perubahan skema/API diumumkan ke B dan memperbarui _fixture_ pada hari yang sama.
- **Code freeze** pada 5 Januari pukul 10.00 WIB; setelah itu hanya perbaikan bug kritis.

---

## 16. Development Timeline & Milestones

| Tanggal | Fokus | Output utama |
|---|---|---|
| **Kam, 31 Des 2026** | Kunci _scope_, data, peran, kontrak | **A:** repo, skema awal, kontrak API. **B:** _design token_, _app shell_, komponen dasar. **C:** validasi, data 3 kota/3 SKU/12 reseller, _copy_, skenario demo |
| **Jum, 1 Jan 2027** | Fondasi data & mesin harga | **A:** skema + seed, audit kesiapan, mesin _landed cost_. **B:** halaman Products & Pricing. **C:** draf proposal B–C, QA _checklist_ |
| **Sab, 2 Jan 2027** | Agen membaca & merencanakan | **A:** orkestrator, 6 _tool_ awal, _fallback_. **B:** Dashboard + _Agent Timeline_. **C:** proposal, poster draf, QA alur |
| **Min, 3 Jan 2027** | Persetujuan & eksekusi | **A:** 3 gerbang, audit, skor reseller, alokasi stok. **B:** Reseller & Approval Center, PDF kit. **C:** QA alur, poster, _copy_ |
| **Sen, 4 Jan 2027** | Stabilisasi & deploy | **A:** _sell-through_, skenario kenaikan ongkir, deploy. **B:** Monitoring, _polish_, E2E. **C:** QA menyeluruh, proposal final; **cek pendaftaran sebelum 23.59 WIB** |
| **Sel, 5 Jan 2027** | _Freeze_ & produksi artefak | **A:** _freeze_ 10.00, seed/demo, bug kritis. **B:** operator demo, tangkapan layar. **C:** video 3 menit satu _take_, poster, orisinalitas, README final |
| **Rab, 6 Jan 2027** | QA akhir & submit | **A:** cek live app & API. **B:** cek UI akhir. **C:** cek nama file, QR, unggah semua artefak sebelum **18.00 WIB** (batas resmi 23.59 WIB) |

**Checkpoint:**

- 31 Des pukul 20.00 — _scope_ dan data terkunci.
- 3 Jan pukul 20.00 — alur tiga gerbang harus berjalan; jika belum, potong fitur P1.
- 4 Jan pukul 23.59 — batas akhir pendaftaran jika tim belum terdaftar.
- 5 Jan pukul 10.00 — _code freeze_.
- 6 Jan pukul 18.00 — target unggah; batas resmi pukul 23.59 WIB.

---

## 17. Guidebook Deliverables Checklist

| Output | Ketentuan | Status | PIC |
|---|---|---|---|
| **Proposal Teknis** | PDF, maks. 10 MB, 10 halaman isi, format sesuai _guidebook_, 3–6 tangkapan layar, nama file `SoftDev_Nama Tim_Nama Ketua Tim_Proposal` | Belum | C |
| **Poster Karya** | JPG/PNG, 1080 × 1350 px, 4:5, maks. 5 MB, ada QR ke preview | Belum | C |
| **Surat Orisinalitas** | PDF, maks. 2 MB, template resmi, deklarasi AI & sumber | Belum | C & ketua |
| **Repositori Kode** | GitHub publik; README 9 bagian | Sebagian (README awal) | A |
| **Aplikasi Berjalan** | URL publik, dapat diakses tanpa login/akun demo, aktif hingga 19 Jan 2027 | Belum | A & B |
| **Video Demonstrasi** | 90 detik–3 menit, min. 720p, satu _take_, YouTube Unlisted/Google Drive, aktif hingga 19 Jan 2027 | Belum | C |
| **Pitch Deck Final** | PDF, maks. 20 MB, maks. 15 slide, library + lisensi, deklarasi AI; unggah 16 Jan 2027 | Belum | C |

**Catatan penamaan:** ganti `Nama Tim` dan `Nama Ketua Tim` dengan nama resmi sebelum unggah. Jangan memakai “Lintasara” sebagai nama produk publik.

---

## 18. Scope, Risks & Guardrails

### Batas MVP

| Termasuk | Tidak termasuk |
|---|---|
| 1 brand, 3 SKU, 1 kota asal + 3 kota tujuan | 34 provinsi atau multi-brand |
| 12 reseller sintetis | Konsinyasi/pembayaran nyata |
| Tarif logistik _mock_ | API logistik/kurir nyata |
| Tiga gerbang persetujuan | Persetujuan otomatis tanpa manusia |
| PDF kit dan outbox _mock_ | Pengiriman email/WhatsApp nyata |
| Data 100% sintetis | Data pelanggan/brand nyata |

### Risiko utama

| Risiko | Mitigasi |
|---|---|
| Terlihat seperti “konsultan + kalkulator” | Tonjolkan tiga gerbang, _tool calling_, adaptasi saat ongkir berubah, dan eksekusi kit/onboarding |
| Data tarif/izin terasa _mock_ | Labeli sebagai data demo; tampilkan sumber, tanggal berlaku, dan asumsi |
| _Scope_ terlalu lebar | Potong fitur P1 lebih dulu; jangan potong mesin harga, tiga gerbang, dan _trace_ agen |
| LLM gagal/timeout saat demo | Sediakan rencana deterministik dan pesan error yang jelas |
| Nama produk bermasalah | Gunakan judul netral di repo; kunci nama publik setelah clearance merek |

### Aturan potong _scope_ jika tertinggal

- Peta interaktif → tabel kota.
- Lokalisasi → satu draf Bahasa Indonesia.
- PDF kit → satu halaman ringkas.
- Skor kota → aturan sederhana.
- Reseller 12 → 8.
- **Jangan potong:** tiga gerbang persetujuan, kalkulasi margin, _tool calling_, _audit trail_, video 90–180 detik.

---

## 19. Roadmap

### Setelah lomba

1. **Pilot 3 brand lokal** di Bandung/Jawa Barat; ukur waktu penyiapan ekspansi, margin, dan reseller aktif.
2. **Integrasi logistik dan marketplace** melalui API resmi; rate card nyata dan pelacakan pengiriman.
3. **Basis pengetahuan izin/label** per kategori produk dan pembaruan regulasi.
4. **Komunitas mitra lokal**: koperasi, toko oleh-oleh, reseller hub; skema komisi dan konsinyasi.
5. **Ekspansi kategori**: fesyen, kerajinan, kopi, makanan ringan.
6. **Versi lintas batas**: menggunakan mesin harga _landed_, lokalisasi, dan kesiapan ekspor yang sama.

### Indikator keberhasilan pilot

- Waktu menyusun rencana ekspansi kota (hari → jam).
- Selisih harga/margin aktual vs rencana.
- Jumlah reseller aktif per kota.
- _Sell-through_ dan perputaran stok kota baru.
- Waktu tanggap terhadap kenaikan ongkir atau reseller pasif.

---

## 20. Contributors

- **[ItsDannz](https://github.com/ItsDannz)** — maintainer repositori, Tech Lead / Backend & Agent Engineer (A).
- **[ajizaenulm](https://github.com/ajizaenulm)** — Frontend & UI/UX Engineer & Agent Engineer (B).
- **Anggota C** — Product, Content & QA Lead; GitHub: _TBD_.

Kontribusi mengikuti alur: buat _branch_ fitur → _commit_ dengan pesan jelas → _pull request_ → tinjau oleh minimal satu anggota lain → _merge_ ke `main`.

---

**Dokumen ini adalah spesifikasi hidup.** Perbarui bagian yang berubah setelah implementasi, _deployment_, dan validasi pengguna. Jangan menandai fitur sebagai selesai sebelum dapat diuji pada URL publik.
