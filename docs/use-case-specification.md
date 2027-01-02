# Spesifikasi Use Case — Lintasara Nasional (AI Expansion Agent)

**Rujukan:** `README.md`, `docs/backend-plan.md`, `docs/diagrams/usecase.drawio`, `docs/diagrams/activity.drawio`, `docs/diagrams/cdm.drawio`, `docs/diagrams/pdm.drawio`.

**Catatan:** UC-01 Login dikecualikan dari spesifikasi ini sesuai permintaan. MVP tidak memiliki use case Register (akun demo dibuat lewat seed).

**Kode error umum:** `VALIDATION_ERROR` (400/422), `UNAUTHENTICATED` (401), `FORBIDDEN` (403), `NOT_FOUND` (404), `GATE_OUT_OF_ORDER` / `APPROVAL_NOT_PENDING` / `SNAPSHOT_MISMATCH` / `GATE_NOT_APPROVED` / `PLAN_NOT_EXECUTABLE` / `INSUFFICIENT_STOCK` / `SCENARIO_NOT_APPLICABLE` (409), `INTERNAL_ERROR` (500).

---

## UC-02 — Melihat Rollout Dashboard

| Field | Keterangan |
|---|---|
| Nama Use Case | Melihat Rollout Dashboard |
| Nomor | UC-02 |
| Deskripsi | Menampilkan ringkasan brand, prioritas kota, margin, status tiga gerbang persetujuan, peringatan risiko ongkir/reseller, dan ringkasan sell-through. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login dengan sesi valid; data seed atau data demo tersedia. |
| Kondisi Akhir | Dashboard ditampilkan sesuai peran; tidak ada data yang diubah. |
| Alur Normal | 1. Pengguna membuka Rollout Dashboard.<br>2. Sistem memeriksa sesi dan peran pengguna.<br>3. Sistem mengambil ringkasan brand, kota asal/tujuan, skor kota, margin, status gerbang, peringatan, dan sell-through.<br>4. Sistem menampilkan dashboard beserta status risiko. |
| Alur Alternatif | Jika belum ada rencana aktif, sistem menampilkan empty state dan ajakan memulai perencanaan. |
| Exception | Sesi tidak valid → diarahkan ke Login (`UNAUTHENTICATED`). Gagal memuat data → tampilkan pesan `INTERNAL_ERROR` dan opsi muat ulang. |

---

## UC-03 — Melihat katalog & kesiapan produk

| Field | Keterangan |
|---|---|
| Nama Use Case | Melihat katalog & kesiapan produk |
| Nomor | UC-03 |
| Deskripsi | Menampilkan katalog SKU beserta HPP, stok, masa simpan, dokumen, serta hasil audit kesiapan per kota. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login; data brand, 3 SKU, dokumen, kota, dan aturan kesiapan tersedia. |
| Kondisi Akhir | Daftar SKU, dokumen, status kesiapan, dan temuan ditampilkan; tidak ada data diubah. |
| Alur Normal | 1. Pengguna membuka halaman Products & Readiness.<br>2. Sistem mengambil katalog SKU, dokumen, dan hasil `readiness_audits`.<br>3. Sistem menampilkan HPP, stok, masa simpan, dan dokumen.<br>4. Sistem menampilkan status Siap / Perlu perbaikan / diblokir. |
| Alur Alternatif | Jika ada SKU yang diblokir, sistem menampilkan temuan `blocked`/`warning` beserta alasan; SKU diblokir tidak ditawarkan pada katalog ekspansi kota terkait. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Produk/dokumen tidak ditemukan → `NOT_FOUND`. Gagal query → `INTERNAL_ERROR`. |

---

## UC-04 — Melihat detail rencana & agent timeline

| Field | Keterangan |
|---|---|
| Nama Use Case | Melihat detail rencana & agent timeline |
| Nomor | UC-04 |
| Deskripsi | Menampilkan detail satu versi rencana terpadu: status, seluruh artefak (kesiapan, harga, skor kota, skor reseller, terms, alokasi, kit, sell-through), daftar gerbang, dan trace langkah agen. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login; minimal satu rencana tersedia atau pengguna memilih rencana dari daftar. |
| Kondisi Akhir | Detail rencana dan timeline langkah agen ditampilkan; tidak ada data diubah. |
| Alur Normal | 1. Pengguna memilih rencana dan versi.<br>2. Sistem mengambil detail rencana, artefak, approval, dan `agent_steps`.<br>3. Sistem menampilkan status, artefak, gerbang, dan timeline. |
| Alur Alternatif | Jika rencana tidak ditemukan → tampilkan pesan dan minta memilih rencana lain. Jika rencana berstatus `superseded` → tampilkan penanda versi lama dan tautan ke versi pengganti. Jika data timeline agen belum tersedia → tampilkan empty state timeline. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Rencana tidak ditemukan → `NOT_FOUND`. Gagal memuat artefak → `INTERNAL_ERROR`. |

---

## UC-05 — Mengunduh kit peluncuran PDF

| Field | Keterangan |
|---|---|
| Nama Use Case | Mengunduh kit peluncuran PDF |
| Nomor | UC-05 |
| Deskripsi | Mengunduh kit peluncuran kota berformat PDF dari bucket privat Supabase Storage melalui route handler terautentikasi. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login; `launch_kits` untuk kota yang dipilih sudah berstatus `generated`. |
| Kondisi Akhir | File PDF terunduh oleh pengguna; tidak ada data yang diubah. |
| Alur Normal | 1. Pengguna memilih kit kota pada detail rencana.<br>2. Sistem memeriksa sesi dan ketersediaan `launch_kits`.<br>3. Sistem mengambil PDF dari bucket privat `kits`.<br>4. Sistem mengirim file sebagai unduhan. |
| Alur Alternatif | Jika kit belum tersedia atau berstatus `failed` → tampilkan info kit belum dibuat dan dapat diulang. Jika kit berstatus `superseded` → arahkan ke kit versi terbaru. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Kit tidak ditemukan → `NOT_FOUND`. Gagal mengambil file dari Storage → `INTERNAL_ERROR`. |

---

## UC-06 — Melihat audit log & outbox

| Field | Keterangan |
|---|---|
| Nama Use Case | Melihat audit log & outbox |
| Nomor | UC-06 |
| Deskripsi | Menampilkan jejak audit keputusan/eksekusi dan daftar pesan outbox mock (email/notifikasi/webhook) per rencana. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login. |
| Kondisi Akhir | Daftar audit log dan outbox ditampilkan sesuai filter; tidak ada data diubah. |
| Alur Normal | 1. Pengguna membuka halaman audit log & outbox.<br>2. Sistem memeriksa sesi dan membaca filter `plan_id`.<br>3. Sistem mengambil `audit_logs` dan `outbox_messages`.<br>4. Sistem menampilkan jejak audit dan status pesan mock (`queued`, `sent_mock`, `superseded`). |
| Alur Alternatif | Jika filter tidak diisi → tampilkan data terbaru. Jika tidak ada hasil → tampilkan empty state. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Filter tidak valid → `VALIDATION_ERROR`. Gagal query → `INTERNAL_ERROR`. |

---

## UC-07 — Melihat rekap sell-through & rekomendasi

| Field | Keterangan |
|---|---|
| Nama Use Case | Melihat rekap sell-through & rekomendasi |
| Nomor | UC-07 |
| Deskripsi | Menampilkan rekap penjualan sintetis per kota/reseller/SKU beserta rekomendasi aturan restok, pantau, atau promosi. |
| Aktor | Owner, Admin, Viewer |
| Kondisi Awal | Pengguna sudah login; rencana sudah dieksekusi sehingga data `sell_through` tersedia (opsional). |
| Kondisi Akhir | Rekap dan rekomendasi ditampilkan; tidak ada data diubah. |
| Alur Normal | 1. Pengguna membuka halaman monitoring sell-through.<br>2. Sistem mengambil `sell_through` per kota, reseller, dan SKU.<br>3. Sistem menghitung `rate = unit_terjual / unit_teralokasi`.<br>4. Sistem menetapkan rekomendasi: ≥70% restok, 40–69% pantau, <40% lambat/perlu promosi.<br>5. Sistem menampilkan rekap dan rekomendasi. |
| Alur Alternatif | Jika rencana belum dieksekusi atau data periode kosong → tampilkan empty state "belum ada penjualan". |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Rencana tidak ditemukan → `NOT_FOUND`. `unit_teralokasi = 0` ditangani sebagai rate 0 (tanpa pembagian nol). Gagal query → `INTERNAL_ERROR`. |

---

## UC-08 — Mensimulasikan harga landed & margin

| Field | Keterangan |
|---|---|
| Nama Use Case | Mensimulasikan harga landed & margin |
| Nomor | UC-08 |
| Deskripsi | Simulator stateless untuk menghitung ongkir, asuransi, landed cost, harga reseller, SRP, dan margin dalam rupiah integer dan basis points. |
| Aktor | Owner, Admin |
| Kondisi Awal | Pengguna sudah login sebagai Owner/Admin; data produk, tarif aktif, dan target margin tersedia. |
| Kondisi Akhir | Hasil simulasi ditampilkan; tidak ada data yang disimpan atau diubah. |
| Alur Normal | 1. Pengguna mengisi HPP, ongkir/override, target margin, dan parameter biaya lain.<br>2. Sistem memvalidasi input dengan Zod.<br>3. Sistem menghitung `ongkir_unit`, `asuransi`, `landed_cost`, `reseller_price`, `srp`, margin brand/reseller (bps), dan `meets_target`.<br>4. Sistem menampilkan hasil simulasi. |
| Alur Alternatif | Jika hasil tidak memenuhi target margin → sistem menandai `meets_target = false` dan menampilkan peringatan; pengguna dapat mencoba asumsi lain. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Peran tidak diizinkan → `FORBIDDEN`. Input tidak valid (angka negatif, persen di luar rentang) → `VALIDATION_ERROR`. Gagal hitung → `INTERNAL_ERROR`. |

---

## UC-09 — Memulai run perencanaan ekspansi

| Field | Keterangan |
|---|---|
| Nama Use Case | Memulai run perencanaan ekspansi |
| Nomor | UC-09 |
| Deskripsi | Memicu orkestrasi agen untuk menyusun rencana ekspansi awal: katalog, kesiapan, tarif, harga landed, skor kota, plan v1, artefak, dan Gerbang 1 pending. |
| Aktor | Owner, Admin; AI Agent / Orkestrator; Sistem/Backend |
| Kondisi Awal | Pengguna sudah login; data master (brand, produk, kota, tarif, reseller, aturan) tersedia; tidak ada batas run aktif yang dilanggar. |
| Kondisi Akhir | `agent_run` dan `agent_steps` tercatat; `launch_plans` v1 beserta `readiness_audits`, `pricing_scenarios`, `city_scores` tersimpan; Gerbang 1 berstatus `pending` dengan `snapshot_hash`; audit log tercatat. |
| Alur Normal | 1. Pengguna memasukkan tujuan ekspansi.<br>2. Sistem membuat `agent_run` berstatus queued.<br>3. Agen menjalankan tool: `query_catalog_stock`, `audit_kesiapan_produk`, `get_logistics_rates`, `compute_landed_cost`, `score_market_city`.<br>4. Agen menyusun rencana v1 dan artefak.<br>5. Sistem memanggil `preparePlan`: menyimpan plan, artefak, Gerbang 1 pending, dan snapshot hash.<br>6. Sistem mencatat audit dan menampilkan timeline serta status menunggu Gerbang 1. |
| Alur Alternatif | Jika LLM gagal/timeout → gunakan mode `fallback` deterministik untuk menyusun rencana. Jika salah satu tool gagal → catat langkah gagal dan hentikan run dengan status `failed`. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Peran tidak diizinkan → `FORBIDDEN`. Tujuan kosong/tidak valid → `VALIDATION_ERROR`. Gagal menyimpan plan → transaksi rollback, tidak ada Gerbang 1 setengah jadi, `INTERNAL_ERROR`. |

---

## UC-10 — Memutuskan Gerbang 1 — harga & margin

| Field | Keterangan |
|---|---|
| Nama Use Case | Memutuskan Gerbang 1 — harga & margin |
| Nomor | UC-10 |
| Deskripsi | Owner meninjau dan memutuskan (setujui/tolak dengan catatan) harga jual, asumsi biaya, dan target margin per kota pada Gerbang 1. |
| Aktor | Owner |
| Kondisi Awal | Pengguna login sebagai Owner; `approvals` Gerbang 1 untuk rencana terkait berstatus `pending`; payload harga/margin tersedia. |
| Kondisi Akhir | Gerbang 1 berstatus `approved` atau `rejected`; keputusan dan catatan tercatat di `approvals` dan `audit_logs`; bila approved, pembuatan Gerbang 2 diizinkan. |
| Alur Normal | 1. Owner membuka Approval Center.<br>2. Sistem memeriksa sesi dan peran Owner.<br>3. Owner meninjau harga, asumsi biaya, dan target margin per kota.<br>4. Owner memilih setujui/tolak dan menulis catatan.<br>5. Bila setujui: sistem memverifikasi status `pending` dan kecocokan `snapshot_hash`.<br>6. Sistem menyimpan `approved` dan menulis `audit_logs`; sistem menampilkan status terbaru. |
| Alur Alternatif | Bila Owner menolak: sistem menyimpan status `rejected` beserta komentar keputusan di `approvals` dan `audit_logs`; rencana tidak dilanjutkan ke Gerbang 2. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Bukan Owner (Admin/Viewer) → `FORBIDDEN`. Gerbang sudah diputuskan/tidak pending → `APPROVAL_NOT_PENDING`. Snapshot berubah/hash tidak cocok → `SNAPSHOT_MISMATCH`. Gerbang tidak ditemukan → `NOT_FOUND`. |

---

## UC-11 — Memutuskan Gerbang 2 — klaim, izin & lokalisasi

| Field | Keterangan |
|---|---|
| Nama Use Case | Memutuskan Gerbang 2 — klaim, izin & lokalisasi |
| Nomor | UC-11 |
| Deskripsi | Owner memverifikasi klaim label, izin edar, sertifikasi, bukti klaim, dan draf lokalisasi berbahasa sebelum konten boleh diterbitkan. |
| Aktor | Owner |
| Kondisi Awal | Pengguna login sebagai Owner; Gerbang 1 sudah `approved`; Gerbang 2 berstatus `pending` dengan payload klaim/izin/lokalisasi. |
| Kondisi Akhir | Gerbang 2 berstatus `approved` atau `rejected`; keputusan tercatat di `approvals` dan `audit_logs`; bila approved, `prepareResellerAllocation` dan pembuatan Gerbang 3 diizinkan. |
| Alur Normal | 1. Owner membuka Approval Center.<br>2. Sistem memeriksa sesi dan peran Owner.<br>3. Owner meninjau klaim, izin, sertifikasi, dan draf lokalisasi.<br>4. Owner memilih setujui/tolak dan menulis catatan.<br>5. Bila setujui: sistem memverifikasi status `pending` dan kecocokan `snapshot_hash` berantai.<br>6. Sistem menyimpan `approved` dan menulis `audit_logs`. |
| Alur Alternatif | Bila ditolak → status `rejected`, catatan keputusan dan audit tercatat; konten tidak boleh diterbitkan dan alur berhenti di Gerbang 2. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Bukan Owner → `FORBIDDEN`. Gerbang belum dalam urutan/sudah diputuskan → `GATE_OUT_OF_ORDER` / `APPROVAL_NOT_PENDING`. Hash tidak cocok → `SNAPSHOT_MISMATCH`. Gerbang tidak ditemukan → `NOT_FOUND`. |

---

## UC-12 — Memutuskan Gerbang 3 — reseller, komisi & alokasi

| Field | Keterangan |
|---|---|
| Nama Use Case | Memutuskan Gerbang 3 — reseller, komisi & alokasi |
| Nomor | UC-12 |
| Deskripsi | Owner menyetujui reseller terpilih, `reseller_terms` (skema komisi/konsinyasi), dan alokasi stok serta kebutuhan kas sebelum eksekusi. |
| Aktor | Owner |
| Kondisi Awal | Pengguna login sebagai Owner; Gerbang 2 sudah `approved`; skor reseller, `reseller_terms`, dan preview alokasi sudah tersimpan; Gerbang 3 berstatus `pending`. |
| Kondisi Akhir | Gerbang 3 berstatus `approved` atau `rejected`; keputusan tercatat di `approvals` dan `audit_logs`; bila approved, `executePlan` diizinkan. |
| Alur Normal | 1. Owner membuka Approval Center.<br>2. Sistem memeriksa sesi dan peran Owner.<br>3. Owner meninjau reseller terpilih, skema komisi/konsinyasi, dan alokasi stok.<br>4. Owner memilih setujui/tolak dan menulis catatan.<br>5. Bila setujui: sistem memverifikasi status `pending` dan `snapshot_hash` berantai.<br>6. Sistem menyimpan `approved`, menandai terms terkait, dan menulis `audit_logs`. |
| Alur Alternatif | Bila ditolak → status `rejected`, catatan dan audit tercatat; eksekusi tidak diizinkan. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Bukan Owner → `FORBIDDEN`. Urutan gerbang tidak sah/status bukan pending → `GATE_OUT_OF_ORDER` / `APPROVAL_NOT_PENDING`. Hash tidak cocok → `SNAPSHOT_MISMATCH`. Gerbang tidak ditemukan → `NOT_FOUND`. |

---

## UC-13 — Menerapkan skenario kenaikan ongkir & replan

| Field | Keterangan |
|---|---|
| Nama Use Case | Menerapkan skenario kenaikan ongkir & replan |
| Nomor | UC-13 |
| Deskripsi | Menerapkan kenaikan tarif logistik (default Makassar +35%), membuat versi tarif baru, mencabut persetujuan lama, merilis sumber daya terdampak bila plan terkunci, dan membuat versi rencana baru dengan Gerbang 1 pending. |
| Aktor | Owner, Admin |
| Kondisi Awal | Pengguna login sebagai Owner/Admin; rencana target dan tarif aktif tersedia; parameter kota tujuan dan persen kenaikan tersedia (default Makassar +35%). |
| Kondisi Akhir | Versi tarif baru aktif dan versi lama nonaktif; rencana lama `superseded`; approval lama `revoked`; bila plan terkunci, alokasi/kit/outbox terdampak dirilis; rencana versi baru tersimpan dengan Gerbang 1 `pending` dan rekomendasi deterministik; audit tercatat. |
| Alur Normal | 1. Pengguna memilih kota tujuan dan persen kenaikan.<br>2. Sistem memvalidasi kota dan persen 1–100%.<br>3. Sistem membuat `logistics_rates` versi baru dan menonaktifkan versi lama.<br>4. Sistem menandai rencana lama `superseded` dan mencabut approval (`revoked`, alasan `freight_surge`).<br>5. Bila rencana terkunci: alokasi kota terdampak `released`, kit/outbox terdampak `superseded`, stok kembali tersedia.<br>6. Sistem menyalin artefak kota/SKU tidak terdampak dan menghitung ulang area terdampak.<br>7. Sistem membuat rencana versi baru, Gerbang 1 pending, rekomendasi (`price_adjust` atau `delay_city`), dan audit log.<br>8. Sistem menampilkan rencana baru. |
| Alur Alternatif | Jika margin brand dapat dipulihkan ke target dengan margin reseller ≥15% dan kenaikan SRP ≤15% → rekomendasi `price_adjust`; selain itu → `delay_city`. Alternatif lain (mis. micro-fulfillment) hanya ditampilkan sebagai evaluasi. Jika rencana belum terkunci → langkah rilis alokasi/kit/outbox dilewati. |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Bukan Owner/Admin → `FORBIDDEN`. Input tidak valid → `VALIDATION_ERROR`. Skenario tidak berlaku (kota/rencana tidak ditemukan atau tidak dapat di-replan) → `SCENARIO_NOT_APPLICABLE`. Gagal transaksi → rollback dan `INTERNAL_ERROR`. |

---

## UC-14 — Mereset data demo ke baseline

| Field | Keterangan |
|---|---|
| Nama Use Case | Mereset data demo ke baseline |
| Nomor | UC-14 |
| Deskripsi | Mengembalikan seluruh data domain ke kondisi seed sintetis awal (1 brand, 3 SKU, 4 kota, 12 reseller, tarif, aturan, dan 3 akun demo) secara idempoten. |
| Aktor | Owner, Admin |
| Kondisi Awal | Pengguna login sebagai Owner/Admin; environment demo mengizinkan reset. |
| Kondisi Akhir | Seluruh tabel domain berisi baseline seed; tidak ada data sisa run/pengunjung sebelumnya; status reset ditampilkan. |
| Alur Normal | 1. Pengguna menekan tombol reset data demo.<br>2. Sistem memeriksa sesi dan peran Owner/Admin.<br>3. Sistem melakukan truncate tabel domain dan memuat seed baseline.<br>4. Sistem memverifikasi jumlah data seed dan mencatat audit reset.<br>5. Sistem menampilkan status reset berhasil. |
| Alur Alternatif | Jika reset dijalankan berulang, hasil tetap sama (idempoten). |
| Exception | Sesi tidak valid → `UNAUTHENTICATED`. Bukan Owner/Admin → `FORBIDDEN`. Gagal seed/truncate → transaksi rollback dan `INTERNAL_ERROR`. |

---

## UC-15 — Query katalog, stok & dokumen

| Field | Keterangan |
|---|---|
| Nama Use Case | Query katalog, stok & dokumen |
| Nomor | UC-15 |
| Deskripsi | Tool agen untuk membaca katalog, HPP, stok, masa simpan, dan dokumen produk. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | Tool dipanggil dalam konteks run/tool yang valid; data master tersedia. |
| Kondisi Akhir | JSON katalog, stok, dan dokumen dikembalikan ke agen; tidak ada data diubah. |
| Alur Normal | 1. Agen memanggil `query_catalog_stock(filter)`.<br>2. Backend memvalidasi parameter kueri.<br>3. Backend mengambil `brands`, `products`, `product_documents`, dan stok.<br>4. Backend mengembalikan JSON hasil ke agen. |
| Alur Alternatif | Jika filter kosong → kembalikan seluruh katalog. Jika filter tidak menemukan produk → kembalikan daftar kosong tanpa error. |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Konteks/aktor tidak valid → `UNAUTHENTICATED`/`FORBIDDEN`. Gagal query → `INTERNAL_ERROR`. |

---

## UC-16 — Audit kesiapan produk

| Field | Keterangan |
|---|---|
| Nama Use Case | Audit kesiapan produk |
| Nomor | UC-16 |
| Deskripsi | Rule engine deterministik untuk memeriksa kesiapan SKU di suatu kota: izin edar, label, halal bila disyaratkan, bukti klaim, masa simpan, dan kedaluwarsa dokumen. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | Produk dan kota valid tersedia beserta dokumen, `city_requirements`, dan `knowledge_sources`. |
| Kondisi Akhir | Hasil audit (`lolos`, temuan blocked/warning, ringkasan) dikembalikan; aturan tidak dapat ditimpa pemanggil/LLM. |
| Alur Normal | 1. Agen memanggil `audit_kesiapan_produk(productId, cityId)`.<br>2. Backend mengambil produk, dokumen, persyaratan kota, dan sumber aturan.<br>3. Rule engine memeriksa seluruh syarat kesiapan.<br>4. Backend mengembalikan `lolos = true` dan temuan kosong bila semua syarat terpenuhi. |
| Alur Alternatif | Jika ada syarat gagal → `lolos = false`, temuan `blocked`/`warning` beserta alasan dikembalikan; SKU blocked tidak masuk katalog ekspansi kota. |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Produk/kota tidak ditemukan → `NOT_FOUND`. Gagal memuat aturan → `INTERNAL_ERROR`. |

---

## UC-17 — Ambil tarif logistik mock

| Field | Keterangan |
|---|---|
| Nama Use Case | Ambil tarif logistik mock |
| Nomor | UC-17 |
| Deskripsi | Mengambil tarif logistik aktif per rute dari adapter mock: tarif per kg, minimum charge, asuransi (bps), handling, lead time, dan label sumber mock. |
| Aktor | AI Agent, Mock Logistics Adapter |
| Kondisi Awal | Kota asal dan tujuan valid; adapter logistik mock tersedia; tarif aktif ada pada data seed. |
| Kondisi Akhir | Daftar tarif aktif versi terbaru dikembalikan ke agen. |
| Alur Normal | 1. Agen memanggil `get_logistics_rates(origin, destination)`.<br>2. Backend memanggil adapter logistik mock.<br>3. Backend memilih rate aktif versi terbaru per rute.<br>4. Backend mengembalikan tarif, asuransi, handling, dan lead time beserta label mock. |
| Alur Alternatif | Jika tidak ada rute aktif → kembalikan daftar kosong / pesan rute belum tersedia. |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Rute tidak ditemukan → `NOT_FOUND`. Adapter gagal → `INTERNAL_ERROR`. |

---

## UC-18 — Hitung landed cost & margin

| Field | Keterangan |
|---|---|
| Nama Use Case | Hitung landed cost & margin |
| Nomor | UC-18 |
| Deskripsi | Mesin deterministik untuk menghitung ongkir, asuransi, landed cost, harga reseller, SRP, margin brand/reseller (bps), dan `meets_target`. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | Parameter biaya, berat, tarif, dan target margin valid tersedia. |
| Kondisi Akhir | Hasil perhitungan deterministik dikembalikan; tidak ada data diubah. |
| Alur Normal | 1. Agen mengirim parameter biaya, berat, dan target margin.<br>2. Backend memvalidasi input dengan Zod.<br>3. Backend menghitung `ongkir_unit`, `asuransi`, `landed_cost`, `reseller_price`, `srp`, margin bps, dan `meets_target`.<br>4. Backend mengembalikan hasil deterministik. |
| Alur Alternatif | Jika margin aktual di bawah target atau di luar rentang → hasil tetap dikembalikan dengan `meets_target = false`. |
| Exception | Input tidak valid atau target margin ≥100% → `VALIDATION_ERROR`. Gagal hitung → `INTERNAL_ERROR`. |

---

## UC-19 — Skor daya tarik kota

| Field | Keterangan |
|---|---|
| Nama Use Case | Skor daya tarik kota |
| Nomor | UC-19 |
| Deskripsi | Menghitung skor prioritas kota 0–100 berdasarkan faktor permintaan, kompetisi (terbalik), kekuatan kanal, kepadatan mitra, dan keterjangkauan logistik. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | Data kota dan faktor pasar 0–100 tersedia. |
| Kondisi Akhir | Skor total, rincian faktor, dan alasan singkat dikembalikan; urutan kota mengikuti skor total. |
| Alur Normal | 1. Agen memanggil `score_market_city(data kota)`.<br>2. Backend menormalisasi lima faktor pasar.<br>3. Backend menghitung skor berbobot 30/20/20/15/15.<br>4. Backend mengembalikan `skor_total`, `rincian_faktor`, dan alasan. |
| Alur Alternatif | Jika sebagian faktor tidak tersedia → gunakan nilai default seed atau kembalikan `VALIDATION_ERROR` sesuai kontrak. |
| Exception | Data tidak valid → `VALIDATION_ERROR`. Kota tidak ditemukan → `NOT_FOUND`. Gagal hitung → `INTERNAL_ERROR`. |

---

## UC-20 — Susun draf lokalisasi

| Field | Keterangan |
|---|---|
| Nama Use Case | Susun draf lokalisasi |
| Nomor | UC-20 |
| Deskripsi | Tool LLM `localize_offer` menyusun draf bahasa, bundling, dan materi promosi lokal untuk rencana/SKU/kota; draf wajib lolos Gerbang 2 sebelum diterbitkan. |
| Aktor | AI Agent, LLM Provider (Gemini/OpenAI/OpenRouter) |
| Kondisi Awal | Konteks produk, kota, dan klaim tersedia; kredensial LLM tersedia atau fallback deterministik disiapkan. |
| Kondisi Akhir | Draf lokalisasi tervalidasi tersimpan di `localizations` berstatus `draft` dan dikembalikan untuk Gerbang 2; belum diterbitkan. |
| Alur Normal | 1. Agen mengumpulkan konteks produk, kota, dan klaim.<br>2. Agen memanggil LLM Provider dengan prompt `localize_offer` terstruktur.<br>3. LLM menyusun draf bahasa, bundling, dan materi promosi lokal.<br>4. Backend memvalidasi skema dan menyimpan `localizations` berstatus `draft`.<br>5. Agen menerima draf untuk diserahkan ke Gerbang 2. |
| Alur Alternatif | Jika LLM gagal/timeout → gunakan fallback deterministik (draf Bahasa Indonesia sederhana) atau tandai gagal. Klaim tanpa bukti ditandai pada draf. |
| Exception | Konteks tidak valid → `VALIDATION_ERROR`. Error LLM/timeout → fallback atau error terpetakan; draf tidak dapat diterbitkan tanpa persetujuan Gerbang 2. |

---

## UC-21 — Skor & peringkat reseller

| Field | Keterangan |
|---|---|
| Nama Use Case | Skor & peringkat reseller |
| Nomor | UC-21 |
| Deskripsi | Menilai 12 calon reseller berdasarkan kapasitas, kecocokan tipe/kanal, rekam jejak, ketersediaan gudang, termin pembayaran, dan responsivitas; menghasilkan peringkat dan shortlist. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | `planId` valid dan data 12 reseller tersedia. |
| Kondisi Akhir | Skor, peringkat, status rekomendasi, dan alasan tersimpan di `reseller_scores` serta dikembalikan ke agen. |
| Alur Normal | 1. Agen memanggil `score_reseller_partners(planId)`.<br>2. Backend mengambil 12 reseller dan kriteria penilaian.<br>3. Backend menghitung skor tertimbang (kapasitas 25, tipe/kanal 20, rekam jejak 20, gudang 15, termin 10, responsivitas 10) dan peringkat.<br>4. Backend menandai rekomendasi bila skor ≥60, maksimal 2 reseller per kota; sisanya cadangan.<br>5. Backend menyimpan skor dan mengembalikan shortlist beserta alasan. |
| Alur Alternatif | Jika kandidat yang memenuhi ambang kurang dari 2 per kota → sisanya ditandai "cadangan". |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Rencana/reseller tidak ditemukan → `NOT_FOUND`. Gagal menyimpan → `INTERNAL_ERROR`. |

---

## UC-22 — Alokasi stok & kebutuhan kas

| Field | Keterangan |
|---|---|
| Nama Use Case | Alokasi stok & kebutuhan kas |
| Nomor | UC-22 |
| Deskripsi | Menyusun alokasi stok awal integer per reseller × SKU berdasarkan skor kota dan kapasitas reseller, serta menghitung kebutuhan kas; hanya preview sampai eksekusi setelah Gerbang 3. |
| Aktor | AI Agent (pemanggil tool) |
| Kondisi Awal | `planId` valid; skor kota dan reseller tersedia; stok produk dan aturan safety stock tersedia. |
| Kondisi Akhir | `stock_allocations` berstatus `preview` dan kebutuhan kas tersimpan/dikembalikan; belum ada reservasi stok. |
| Alur Normal | 1. Agen memanggil `allocate_stock(planId)`.<br>2. Backend menghitung pool = stok − safety stock (20% stok atau minimal 30 unit).<br>3. Backend menghitung bobot kota × kapasitas reseller terpilih.<br>4. Backend mengalokasikan integer dengan metode sisa terbesar, minimum 12 unit per pasangan reseller–SKU bila memungkinkan, dibatasi kapasitas dan pool.<br>5. Backend menyimpan preview alokasi + kebutuhan kas dan mengembalikannya. |
| Alur Alternatif | Jika pool terbatas → alokasi dipangkas sesuai kapasitas/pool dan kekurangan ditandai. |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Rencana tidak ditemukan → `NOT_FOUND`. Total alokasi melebihi pool → `INSUFFICIENT_STOCK`. Gagal transaksi → `INTERNAL_ERROR`. |

---

## UC-23 — Siapkan rencana + Gerbang 1

| Field | Keterangan |
|---|---|
| Nama Use Case | Siapkan rencana + Gerbang 1 |
| Nomor | UC-23 |
| Deskripsi | `preparePlan` menghitung kesiapan, harga, dan skor kota, menyimpan rencana v1 beserta artefaknya, lalu membuat Gerbang 1 pending dengan snapshot hash. |
| Aktor | AI Agent (pemanggil `preparePlan`) |
| Kondisi Awal | `brandId`, `createdBy`, dan tujuan valid; data master lengkap; aktor valid. |
| Kondisi Akhir | `launch_plans` v1 berstatus menunggu persetujuan; `readiness_audits`, `pricing_scenarios`, `city_scores` tersimpan; Gerbang 1 `pending` dengan `snapshot_hash`; `audit_logs` tercatat. |
| Alur Normal | 1. Agen memanggil `preparePlan(brandId, createdBy, goal)`.<br>2. Backend menghitung kesiapan, harga, dan skor kota.<br>3. Backend menyimpan `launch_plans` v1 dan artefak.<br>4. Backend menghitung `snapshot_hash` dan membuat Gerbang 1 `pending`.<br>5. Backend menulis audit log dan mengembalikan `planId` serta status menunggu Gerbang 1. |
| Alur Alternatif | Jika rencana baru dibutuhkan saat sudah ada rencana → dibuat versi baru sesuai kebijakan replan, dengan riwayat versi tetap utuh. |
| Exception | Input tidak valid → `VALIDATION_ERROR`. Brand tidak ditemukan → `NOT_FOUND`. Gagal menyimpan → transaksi rollback, tidak ada gerbang setengah jadi, `INTERNAL_ERROR`. |

---

## UC-24 — Buat Gerbang 2 & 3

| Field | Keterangan |
|---|---|
| Nama Use Case | Buat Gerbang 2 & 3 |
| Nomor | UC-24 |
| Deskripsi | Membuat Gerbang 2 dan Gerbang 3 pada plan yang sama setelah gerbang sebelumnya disetujui, memvalidasi payload, dan menghitung snapshot hash berantai. |
| Aktor | AI Agent (pemanggil `createGate`) |
| Kondisi Awal | `planId` valid; gerbang sebelumnya pada plan yang sama berstatus `approved`; payload gerbang baru tersedia. |
| Kondisi Akhir | `approvals` pending untuk gerbang target tersimpan dengan `snapshot_hash` berantai; audit log tercatat; status gerbang baru pending. |
| Alur Normal | 1. Agen memanggil `createGate(planId, gate, payload)` untuk Gerbang 2 atau 3.<br>2. Backend memverifikasi gerbang sebelumnya sudah `approved` pada plan yang sama.<br>3. Backend memvalidasi payload (Zod).<br>4. Backend menghitung hash berantai (Gerbang 2 memuat hash Gerbang 1; Gerbang 3 memuat hash Gerbang 2).<br>5. Backend menyimpan approval `pending` dan menulis `audit_logs`.<br>6. Backend mengembalikan `gateId`. |
| Alur Alternatif | Payload Gerbang 2 berasal dari draf lokalisasi; Gerbang 3 dibuat setelah `prepareResellerAllocation` menyimpan skor reseller, `reseller_terms`, dan preview alokasi. |
| Exception | Input tidak valid → `VALIDATION_ERROR`. Urutan gerbang salah → `GATE_OUT_OF_ORDER`. Sudah ada approval non-terminal → `APPROVAL_NOT_PENDING`. Snapshot berubah → `SNAPSHOT_MISMATCH`. Plan tidak ditemukan → `NOT_FOUND`. |

---

## UC-25 — Verifikasi snapshot hash & urutan gerbang

| Field | Keterangan |
|---|---|
| Nama Use Case | Verifikasi snapshot hash & urutan gerbang |
| Nomor | UC-25 |
| Deskripsi | Guard terpusat backend yang memverifikasi peran aktor, status rencana, urutan tiga gerbang, dan kecocokan snapshot hash sebelum aksi approve/createGate/executePlan diizinkan. |
| Aktor | Backend Guard (dipanggil service internal) |
| Kondisi Awal | Aksi `approve`, `createGate`, atau `executePlan` sedang diproses beserta aktor dan plan terkait. |
| Kondisi Akhir | Aksi diizinkan lanjut bila semua syarat lolos; tidak ada perubahan data bila verifikasi gagal. |
| Alur Normal | 1. Guard menerima aksi dan konteks aktor/plan.<br>2. Guard memeriksa peran aktor dan status rencana.<br>3. Guard memeriksa urutan gerbang 1 → 2 → 3.<br>4. Guard menghitung ulang `snapshot_hash` dari data rencana dan membandingkannya dengan hash tersimpan.<br>5. Bila semua valid, guard mengizinkan aksi dilanjutkan. |
| Alur Alternatif | Jika rencana berstatus `superseded` atau tidak layak eksekusi → tolak aksi dengan `PLAN_NOT_EXECUTABLE`. |
| Exception | Sesi/aktor tidak valid → `UNAUTHENTICATED`. Peran tidak berwenang → `FORBIDDEN`. Urutan salah → `GATE_OUT_OF_ORDER`. Status bukan pending → `APPROVAL_NOT_PENDING`. Hash tidak cocok → `SNAPSHOT_MISMATCH`. Gerbang belum approved → `GATE_NOT_APPROVED`. |

---

## UC-26 — Susun ulang rencana & cabut persetujuan

| Field | Keterangan |
|---|---|
| Nama Use Case | Susun ulang rencana & cabut persetujuan |
| Nomor | UC-26 |
| Deskripsi | Bagian internal `applyFreightSurge`: membuat versi tarif baru, menandai rencana lama superseded, mencabut persetujuan, merilis sumber daya terdampak, dan menyusun rencana versi baru + Gerbang 1 pending. |
| Aktor | Backend (`applyFreightSurge`) |
| Kondisi Awal | Rencana target dan kota valid; tarif lama tersedia; parameter persen kenaikan valid (1–100%). |
| Kondisi Akhir | Tarif versi baru aktif; rencana lama `superseded`; approval lama `revoked`; sumber daya terdampak dirilis/di-supersede; rencana versi baru beserta Gerbang 1 pending dan audit tersimpan. |
| Alur Normal | 1. Backend memvalidasi kota dan persen kenaikan.<br>2. Backend membuat `logistics_rates` versi baru dan menonaktifkan versi lama.<br>3. Backend menandai rencana lama `superseded` dan seluruh approval pending/approved menjadi `revoked` dengan alasan `freight_surge`.<br>4. Bila rencana terkunci: alokasi kota terdampak `released`, kit/outbox terdampak `superseded`, stok kembali tersedia.<br>5. Backend menyalin artefak kota/SKU tidak terdampak, menghitung ulang harga dan skor kota terdampak.<br>6. Backend membuat rencana versi baru (merujuk `supersedes_plan_id`) + Gerbang 1 pending + rekomendasi deterministik + audit log. |
| Alur Alternatif | Rekomendasi `price_adjust` bila margin brand dapat dipulihkan dengan margin reseller ≥15% dan kenaikan SRP ≤15%; selain itu `delay_city`. |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Rencana tidak dapat di-replan → `SCENARIO_NOT_APPLICABLE`. Gagal transaksi → rollback dan `INTERNAL_ERROR`. |

---

## UC-27 — Eksekusi rencana terkunci

| Field | Keterangan |
|---|---|
| Nama Use Case | Eksekusi rencana terkunci |
| Nomor | UC-27 |
| Deskripsi | `executePlan` mengunci rencana, mereservasi stok secara transaksional, men-seed sell-through sintetis, menulis outbox mock, mencatat audit, dan memicu pembuatan kit PDF secara idempoten. |
| Aktor | AI Agent (pemanggil `executePlan`) |
| Kondisi Awal | Rencana tidak `superseded`; ketiga gerbang `approved` pada plan yang sama; hash berantai cocok; stok cukup; aktor valid. |
| Kondisi Akhir | Rencana berstatus `locked`; `stock_allocations` berstatus `reserved`; `sell_through` sintetis dan `outbox_messages` mock tersimpan; audit log tercatat; kit PDF dipicu; pemanggilan ulang tidak menggandakan data. |
| Alur Normal | 1. Agen memanggil `executePlan(planId, actor)`.<br>2. Backend memulai transaksi dan mengunci baris plan (`FOR UPDATE`).<br>3. Backend memverifikasi guard: tiga gerbang approved dan hash cocok.<br>4. Backend mengecek ketersediaan stok dan mereservasi `stock_allocations` menjadi `reserved`.<br>5. Backend men-seed `sell_through` sintetis dan menulis `outbox_messages` mock.<br>6. Backend commit transaksi, menulis `audit_logs`, dan memicu generate kit PDF.<br>7. Backend mengembalikan hasil eksekusi. |
| Alur Alternatif | Jika `executePlan` dipanggil ulang pada plan yang sudah `locked` → kembalikan hasil yang sama tanpa duplikasi. Jika generate kit gagal → `launch_kits.status = failed` dan dapat diulang tanpa menggandakan stok/outbox. |
| Exception | Input tidak valid → `VALIDATION_ERROR`. Peran tidak berwenang → `FORBIDDEN`. Guard gagal → `PLAN_NOT_EXECUTABLE` / `GATE_NOT_APPROVED` / `SNAPSHOT_MISMATCH`. Stok tidak cukup → `INSUFFICIENT_STOCK` tanpa perubahan parsial. Gagal transaksi → rollback dan `INTERNAL_ERROR`. |

---

## UC-28 — Generate kit peluncuran PDF

| Field | Keterangan |
|---|---|
| Nama Use Case | Generate kit peluncuran PDF |
| Nomor | UC-28 |
| Deskripsi | Membuat PDF kit peluncuran per kota dari data rencana/harga/reseller/alokasi, mengunggahnya ke bucket privat Supabase Storage, dan menyimpan metadata checksum. |
| Aktor | Backend (kit PDF), Supabase Storage |
| Kondisi Awal | Rencana sudah dieksekusi/terkunci; data kota, harga, reseller, dan alokasi tersedia; template PDF tersedia. |
| Kondisi Akhir | File PDF tersimpan di bucket privat `kits`; `launch_kits` berstatus `generated` dengan path dan checksum; idempoten per `(plan_id, city_id, versi)`. |
| Alur Normal | 1. Backend menerima permintaan generate kit(planId, cityId).<br>2. Backend mengumpulkan data kota, harga, reseller, dan alokasi.<br>3. Backend merender PDF dengan `@react-pdf/renderer` (runtime Node.js).<br>4. Backend mengunggah PDF ke bucket privat dan menyimpan file + checksum.<br>5. Backend melakukan upsert `launch_kits` berstatus `generated` dan mengembalikan path serta checksum. |
| Alur Alternatif | Jika render/unggah gagal → `launch_kits.status = failed` dan dapat diulang. Jika kit versi yang sama sudah ada → pakai ulang secara idempoten. |
| Exception | Permintaan tidak valid → `VALIDATION_ERROR`. Data rencana/kota tidak ditemukan → `NOT_FOUND`. Gagal render/Storage → tandai `failed` / `INTERNAL_ERROR`. |

---

## UC-29 — Kirim onboarding via outbox mock

| Field | Keterangan |
|---|---|
| Nama Use Case | Kirim onboarding via outbox mock |
| Nomor | UC-29 |
| Deskripsi | Menyusun pesan onboarding reseller setelah eksekusi sukses, menulisnya ke `outbox_messages`, dan memproses pengiriman melalui adapter mock tanpa pengiriman nyata. |
| Aktor | Backend (outbox mock), Mock Outbox/Notification |
| Kondisi Awal | Eksekusi rencana sukses; reseller terpilih dan kit kota tersedia; mode mock/DEMO_MODE aktif. |
| Kondisi Akhir | `outbox_messages` tersimpan berstatus `queued` lalu `sent_mock` dengan waktu kirim; audit log tercatat; tidak ada email/notifikasi nyata terkirim. |
| Alur Normal | 1. Backend mengambil reseller terpilih dan kit setelah eksekusi.<br>2. Backend menyusun pesan onboarding (kanal, penerima mock, subjek, isi).<br>3. Backend menulis `outbox_messages` berstatus `queued`.<br>4. Adapter outbox mock memproses pengiriman → status `sent_mock` + waktu kirim.<br>5. Backend menulis audit log dan mengembalikan status pengiriman. |
| Alur Alternatif | Jika plan digantikan (replan/surge) → outbox kota terdampak berstatus `superseded` dan tidak dikirim ulang. Jika pengiriman mock gagal → status tetap `queued` untuk percobaan ulang. |
| Exception | Data rencana/reseller tidak ditemukan → `NOT_FOUND`. Data tidak valid → `VALIDATION_ERROR`. Gagal menulis outbox/audit → `INTERNAL_ERROR`. Data penerima wajib sintetis (`@example.test`). |

---

## UC-30 — Pantau sell-through & rekomendasi restok

| Field | Keterangan |
|---|---|
| Nama Use Case | Pantau sell-through & rekomendasi restok |
| Nomor | UC-30 |
| Deskripsi | Menghitung rate sell-through per kota/reseller/SKU dan memberikan rekomendasi aturan restok/pantau/promosi tanpa LLM. |
| Aktor | AI Agent (pemanggil tool), Backend |
| Kondisi Awal | Rencana sudah dieksekusi dan data `sell_through` sintetis tersedia. |
| Kondisi Akhir | Rekap dan rekomendasi aturan dikembalikan; tidak ada data diubah. |
| Alur Normal | 1. Agen memanggil rekap `sell_through(planId)`.<br>2. Backend mengambil data `sell_through` per kota, reseller, dan SKU.<br>3. Backend menghitung `rate = unit_terjual / unit_teralokasi`.<br>4. Jika rate ≥70% → rekomendasi restok; 40–69% → pantau; <40% → lambat/perlu promosi.<br>5. Backend mengembalikan rekap dan rekomendasi. |
| Alur Alternatif | Jika belum ada data periode → kembalikan rekap kosong. Jika `unit_teralokasi = 0` → rate diperlakukan 0 (tanpa pembagian nol). |
| Exception | Parameter tidak valid → `VALIDATION_ERROR`. Rencana tidak ditemukan → `NOT_FOUND`. Gagal query → `INTERNAL_ERROR`. |
