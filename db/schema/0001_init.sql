-- Skema awal backend Lintasara Nasional (21 tabel domain).
-- RLS deny-all: aktif di semua tabel, tanpa policy untuk anon/authenticated.
-- Uang = integer rupiah; persen = integer basis points (bps).

-- ---------- Master & referensi ----------

CREATE TABLE cities (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  nama_kota text NOT NULL,
  provinsi text NOT NULL,
  pulau text NOT NULL,
  is_origin boolean NOT NULL DEFAULT false,
  skor_permintaan integer NOT NULL CHECK (skor_permintaan BETWEEN 0 AND 100),
  skor_kompetisi integer NOT NULL CHECK (skor_kompetisi BETWEEN 0 AND 100),
  skor_kekuatan_kanal integer NOT NULL CHECK (skor_kekuatan_kanal BETWEEN 0 AND 100),
  skor_kepadatan_mitra integer NOT NULL CHECK (skor_kepadatan_mitra BETWEEN 0 AND 100),
  skor_keterjangkauan_logistik integer NOT NULL CHECK (skor_keterjangkauan_logistik BETWEEN 0 AND 100),
  catatan text,
  CONSTRAINT cities_nama_kota_provinsi_key UNIQUE (nama_kota, provinsi)
);

CREATE TABLE brands (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kota_asal_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nama_brand text NOT NULL,
  target_margin_brand_bps integer NOT NULL CHECK (target_margin_brand_bps BETWEEN 0 AND 10000),
  margin_reseller_min_bps integer NOT NULL CHECK (margin_reseller_min_bps BETWEEN 0 AND 10000),
  margin_reseller_max_bps integer NOT NULL CHECK (margin_reseller_max_bps BETWEEN 0 AND 10000),
  catatan text,
  CONSTRAINT brands_margin_range_check CHECK (margin_reseller_min_bps <= margin_reseller_max_bps)
);
CREATE INDEX brands_kota_asal_id_idx ON brands (kota_asal_id);

CREATE TABLE users (
  id uuid PRIMARY KEY,
  email text NOT NULL UNIQUE,
  nama text NOT NULL,
  peran text NOT NULL CHECK (peran IN ('owner', 'admin', 'viewer'))
);

-- FK ke auth.users hanya dibuat bila schema Supabase Auth tersedia.
DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM information_schema.tables
    WHERE table_schema = 'auth' AND table_name = 'users'
  ) THEN
    ALTER TABLE public.users
      ADD CONSTRAINT users_id_auth_fkey
      FOREIGN KEY (id) REFERENCES auth.users(id)
      ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END
$$;

CREATE TABLE products (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES brands(id) ON DELETE CASCADE ON UPDATE CASCADE,
  sku text NOT NULL UNIQUE,
  nama_produk text NOT NULL,
  kategori text NOT NULL,
  hpp integer NOT NULL CHECK (hpp >= 0),
  packaging_cost integer NOT NULL CHECK (packaging_cost >= 0),
  berat_gram integer NOT NULL CHECK (berat_gram > 0),
  masa_simpan_hari integer NOT NULL CHECK (masa_simpan_hari > 0),
  stok integer NOT NULL DEFAULT 0 CHECK (stok >= 0),
  teks_klaim text
);
CREATE INDEX products_brand_id_idx ON products (brand_id);

CREATE TABLE product_documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE CASCADE ON UPDATE CASCADE,
  jenis_dokumen text NOT NULL CHECK (jenis_dokumen IN ('bpom', 'halal', 'label', 'uji_kedaluwarsa', 'bukti_klaim')),
  status text NOT NULL CHECK (status IN ('valid', 'expired', 'missing', 'pending')),
  nomor_dokumen_mock text,
  berlaku_sampai date,
  catatan text
);
CREATE INDEX product_documents_product_id_idx ON product_documents (product_id);

CREATE TABLE knowledge_sources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  topik text NOT NULL,
  judul text NOT NULL,
  ringkasan_aturan text NOT NULL,
  tipe_sumber text NOT NULL,
  versi integer NOT NULL DEFAULT 1 CHECK (versi > 0),
  catatan text
);

CREATE TABLE city_requirements (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE CASCADE ON UPDATE CASCADE,
  knowledge_source_id uuid NOT NULL REFERENCES knowledge_sources(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  jenis_aturan text NOT NULL,
  deskripsi text NOT NULL,
  wajib boolean NOT NULL DEFAULT true,
  catatan text,
  CONSTRAINT city_requirements_city_id_jenis_aturan_key UNIQUE (city_id, jenis_aturan)
);
CREATE INDEX city_requirements_knowledge_source_id_idx ON city_requirements (knowledge_source_id);

CREATE TABLE logistics_rates (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  origin_city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  destination_city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  versi_tarif integer NOT NULL CHECK (versi_tarif > 0),
  tarif_per_kg integer NOT NULL CHECK (tarif_per_kg >= 0),
  minimum_charge integer NOT NULL CHECK (minimum_charge >= 0),
  asuransi_bps integer NOT NULL CHECK (asuransi_bps BETWEEN 0 AND 10000),
  handling_fee integer NOT NULL CHECK (handling_fee >= 0),
  lead_time_hari integer NOT NULL CHECK (lead_time_hari >= 0),
  aktif boolean NOT NULL DEFAULT true,
  label_sumber text NOT NULL DEFAULT 'synthetic',
  CONSTRAINT logistics_rates_origin_destination_versi_key UNIQUE (origin_city_id, destination_city_id, versi_tarif),
  CONSTRAINT logistics_rates_route_check CHECK (origin_city_id <> destination_city_id)
);
CREATE INDEX logistics_rates_destination_city_id_idx ON logistics_rates (destination_city_id);
CREATE UNIQUE INDEX logistics_rates_active_route_uq
  ON logistics_rates (origin_city_id, destination_city_id)
  WHERE aktif;

CREATE TABLE resellers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  nama_reseller text NOT NULL,
  tipe text NOT NULL,
  kapasitas_unit_per_bulan integer NOT NULL CHECK (kapasitas_unit_per_bulan >= 0),
  rekam_jejak integer NOT NULL CHECK (rekam_jejak BETWEEN 0 AND 100),
  ketersediaan_gudang integer NOT NULL CHECK (ketersediaan_gudang BETWEEN 0 AND 100),
  termin_pembayaran_hari integer NOT NULL CHECK (termin_pembayaran_hari >= 0),
  responsivitas integer NOT NULL CHECK (responsivitas BETWEEN 0 AND 100),
  kontak_mock text NOT NULL,
  status text NOT NULL DEFAULT 'calon'
);
CREATE INDEX resellers_city_id_idx ON resellers (city_id);

-- ---------- Rencana, persetujuan, audit ----------

CREATE TABLE launch_plans (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  brand_id uuid NOT NULL REFERENCES brands(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  created_by uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  versi integer NOT NULL DEFAULT 1 CHECK (versi > 0),
  supersedes_plan_id uuid REFERENCES launch_plans(id) ON DELETE SET NULL ON UPDATE CASCADE,
  status text NOT NULL DEFAULT 'awaiting_approval'
    CHECK (status IN ('draft', 'awaiting_approval', 'locked', 'superseded', 'rejected')),
  urutan_kota jsonb NOT NULL DEFAULT '[]'::jsonb,
  strategi_rekomendasi jsonb,
  alasan_rekomendasi text,
  dibuat_pada timestamptz NOT NULL DEFAULT now(),
  dikunci_pada timestamptz,
  digantikan_pada timestamptz,
  alasan_penggantian text,
  CONSTRAINT launch_plans_brand_id_versi_key UNIQUE (brand_id, versi)
);
CREATE INDEX launch_plans_created_by_idx ON launch_plans (created_by);
CREATE INDEX launch_plans_supersedes_plan_id_idx ON launch_plans (supersedes_plan_id);

CREATE TABLE approvals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  gerbang smallint NOT NULL CHECK (gerbang BETWEEN 1 AND 3),
  versi_kejadian integer NOT NULL DEFAULT 1 CHECK (versi_kejadian > 0),
  status text NOT NULL CHECK (status IN ('pending', 'approved', 'rejected', 'revoked', 'superseded')),
  snapshot_hash text NOT NULL,
  isi_persetujuan jsonb NOT NULL DEFAULT '{}'::jsonb,
  dibuat_pada timestamptz NOT NULL DEFAULT now(),
  diputuskan_pada timestamptz,
  diputuskan_oleh uuid REFERENCES users(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  komentar_keputusan text,
  alasan_pencabutan text,
  CONSTRAINT approvals_plan_gerbang_versi_key UNIQUE (plan_id, gerbang, versi_kejadian)
);
CREATE INDEX approvals_plan_id_idx ON approvals (plan_id);
CREATE INDEX approvals_diputuskan_oleh_idx ON approvals (diputuskan_oleh);
CREATE UNIQUE INDEX approvals_one_pending_per_gate_uq
  ON approvals (plan_id, gerbang)
  WHERE status = 'pending';

CREATE TABLE audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  aktor_id uuid REFERENCES users(id) ON DELETE SET NULL ON UPDATE CASCADE,
  plan_id uuid REFERENCES launch_plans(id) ON DELETE SET NULL ON UPDATE CASCADE,
  entity text NOT NULL,
  entity_id uuid NOT NULL,
  aksi text NOT NULL,
  nilai_sebelum jsonb,
  nilai_sesudah jsonb,
  bukti jsonb,
  waktu timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX audit_logs_plan_id_waktu_idx ON audit_logs (plan_id, waktu);
CREATE INDEX audit_logs_entity_entity_id_idx ON audit_logs (entity, entity_id);

CREATE TABLE reseller_terms (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reseller_id uuid NOT NULL REFERENCES resellers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  skema text NOT NULL CHECK (skema IN ('komisi', 'konsinyasi')),
  komisi_bps integer CHECK (komisi_bps BETWEEN 0 AND 10000),
  catatan text,
  status text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'approved', 'superseded')),
  CONSTRAINT reseller_terms_plan_id_reseller_id_key UNIQUE (plan_id, reseller_id),
  CONSTRAINT reseller_terms_komisi_check CHECK (skema <> 'komisi' OR komisi_bps IS NOT NULL)
);
CREATE INDEX reseller_terms_reseller_id_idx ON reseller_terms (reseller_id);

-- ---------- Artefak & hasil per rencana ----------

CREATE TABLE readiness_audits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  lolos boolean NOT NULL,
  temuan jsonb NOT NULL DEFAULT '[]'::jsonb,
  ringkasan text,
  CONSTRAINT readiness_audits_plan_product_city_key UNIQUE (plan_id, product_id, city_id)
);
CREATE INDEX readiness_audits_product_id_idx ON readiness_audits (product_id);
CREATE INDEX readiness_audits_city_id_idx ON readiness_audits (city_id);

CREATE TABLE pricing_scenarios (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  hpp integer NOT NULL CHECK (hpp >= 0),
  biaya_kemasan integer NOT NULL CHECK (biaya_kemasan >= 0),
  ongkir_unit integer NOT NULL CHECK (ongkir_unit >= 0),
  asuransi integer NOT NULL CHECK (asuransi >= 0),
  handling integer NOT NULL CHECK (handling >= 0),
  fulfillment integer NOT NULL CHECK (fulfillment >= 0),
  landed_cost integer NOT NULL CHECK (landed_cost >= 0),
  reseller_price integer NOT NULL CHECK (reseller_price >= 0),
  srp integer NOT NULL CHECK (srp >= 0),
  margin_brand_bps integer NOT NULL CHECK (margin_brand_bps BETWEEN 0 AND 10000),
  margin_reseller_bps integer NOT NULL CHECK (margin_reseller_bps BETWEEN 0 AND 10000),
  meets_target boolean NOT NULL,
  asumsi_tarif jsonb NOT NULL DEFAULT '{}'::jsonb,
  CONSTRAINT pricing_scenarios_plan_product_city_key UNIQUE (plan_id, product_id, city_id)
);
CREATE INDEX pricing_scenarios_product_id_idx ON pricing_scenarios (product_id);
CREATE INDEX pricing_scenarios_city_id_idx ON pricing_scenarios (city_id);

CREATE TABLE city_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  skor_total numeric(5,2) NOT NULL CHECK (skor_total BETWEEN 0 AND 100),
  rincian_faktor jsonb NOT NULL DEFAULT '{}'::jsonb,
  alasan text,
  CONSTRAINT city_scores_plan_id_city_id_key UNIQUE (plan_id, city_id)
);
CREATE INDEX city_scores_city_id_idx ON city_scores (city_id);

CREATE TABLE reseller_scores (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reseller_id uuid NOT NULL REFERENCES resellers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  skor_total numeric(5,2) NOT NULL CHECK (skor_total BETWEEN 0 AND 100),
  rincian_faktor jsonb NOT NULL DEFAULT '{}'::jsonb,
  peringkat integer NOT NULL CHECK (peringkat >= 1),
  direkomendasikan boolean NOT NULL DEFAULT false,
  alasan text,
  CONSTRAINT reseller_scores_plan_id_reseller_id_key UNIQUE (plan_id, reseller_id)
);
CREATE INDEX reseller_scores_reseller_id_idx ON reseller_scores (reseller_id);

CREATE TABLE stock_allocations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reseller_id uuid NOT NULL REFERENCES resellers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  qty integer NOT NULL CHECK (qty >= 0),
  status text NOT NULL CHECK (status IN ('preview', 'reserved', 'released')),
  landed_cost integer NOT NULL CHECK (landed_cost >= 0),
  dibuat_pada timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT stock_allocations_plan_reseller_city_product_key UNIQUE (plan_id, reseller_id, city_id, product_id)
);
CREATE INDEX stock_allocations_reseller_id_idx ON stock_allocations (reseller_id);
CREATE INDEX stock_allocations_city_id_idx ON stock_allocations (city_id);
CREATE INDEX stock_allocations_product_id_idx ON stock_allocations (product_id);

CREATE TABLE launch_kits (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  versi integer NOT NULL DEFAULT 1 CHECK (versi > 0),
  lokasi_berkas text,
  checksum text,
  status text NOT NULL CHECK (status IN ('generated', 'failed', 'superseded')),
  dibuat_pada timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT launch_kits_plan_city_versi_key UNIQUE (plan_id, city_id, versi)
);
CREATE INDEX launch_kits_city_id_idx ON launch_kits (city_id);

CREATE TABLE outbox_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reseller_id uuid NOT NULL REFERENCES resellers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  kanal text NOT NULL,
  penerima_mock text NOT NULL,
  subjek text NOT NULL,
  isi_pesan text NOT NULL,
  status text NOT NULL CHECK (status IN ('queued', 'sent_mock', 'superseded')),
  dibuat_pada timestamptz NOT NULL DEFAULT now(),
  dikirim_pada timestamptz
);
CREATE INDEX outbox_messages_plan_id_status_idx ON outbox_messages (plan_id, status);
CREATE INDEX outbox_messages_reseller_id_idx ON outbox_messages (reseller_id);

CREATE TABLE sell_through (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  plan_id uuid NOT NULL REFERENCES launch_plans(id) ON DELETE CASCADE ON UPDATE CASCADE,
  reseller_id uuid NOT NULL REFERENCES resellers(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  city_id uuid NOT NULL REFERENCES cities(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  product_id uuid NOT NULL REFERENCES products(id) ON DELETE RESTRICT ON UPDATE CASCADE,
  periode text NOT NULL,
  unit_teralokasi integer NOT NULL CHECK (unit_teralokasi >= 0),
  unit_terjual integer NOT NULL CHECK (unit_terjual >= 0),
  CONSTRAINT sell_through_plan_reseller_city_product_periode_key UNIQUE (plan_id, reseller_id, city_id, product_id, periode),
  CONSTRAINT sell_through_unit_check CHECK (unit_terjual <= unit_teralokasi)
);
CREATE INDEX sell_through_reseller_id_idx ON sell_through (reseller_id);
CREATE INDEX sell_through_city_id_idx ON sell_through (city_id);
CREATE INDEX sell_through_product_id_idx ON sell_through (product_id);

-- ---------- RLS deny-all ----------
-- Aktifkan RLS tanpa policy: anon/authenticated tidak dapat membaca/menulis.
ALTER TABLE cities ENABLE ROW LEVEL SECURITY;
ALTER TABLE brands ENABLE ROW LEVEL SECURITY;
ALTER TABLE users ENABLE ROW LEVEL SECURITY;
ALTER TABLE products ENABLE ROW LEVEL SECURITY;
ALTER TABLE product_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE knowledge_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE city_requirements ENABLE ROW LEVEL SECURITY;
ALTER TABLE logistics_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE resellers ENABLE ROW LEVEL SECURITY;
ALTER TABLE launch_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE approvals ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_terms ENABLE ROW LEVEL SECURITY;
ALTER TABLE readiness_audits ENABLE ROW LEVEL SECURITY;
ALTER TABLE pricing_scenarios ENABLE ROW LEVEL SECURITY;
ALTER TABLE city_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE reseller_scores ENABLE ROW LEVEL SECURITY;
ALTER TABLE stock_allocations ENABLE ROW LEVEL SECURITY;
ALTER TABLE launch_kits ENABLE ROW LEVEL SECURITY;
ALTER TABLE outbox_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE sell_through ENABLE ROW LEVEL SECURITY;

DO $$
DECLARE
  tbl text;
BEGIN
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'anon') THEN
    FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM anon', tbl);
    END LOOP;
  END IF;
  IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'authenticated') THEN
    FOR tbl IN SELECT tablename FROM pg_tables WHERE schemaname = 'public' LOOP
      EXECUTE format('REVOKE ALL ON TABLE public.%I FROM authenticated', tbl);
    END LOOP;
  END IF;
END
$$;
