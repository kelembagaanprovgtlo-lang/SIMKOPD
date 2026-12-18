-- ============================================================================
-- SIMKOPD Provinsi Gorontalo — Skema Database PostgreSQL & Kebijakan RLS Supabase
-- Biro Organisasi Sekretariat Daerah Provinsi Gorontalo
-- Jalankan seluruh script ini pada menu SQL Editor di dashboard Supabase Anda.
-- ============================================================================

-- 1. TABEL MASTER PERANGKAT DAERAH (27 PD)
CREATE TABLE IF NOT EXISTS "perangkat_daerah" (
  "id" serial PRIMARY KEY NOT NULL,
  "kode_pd" text NOT NULL UNIQUE,
  "nama_pd" text NOT NULL,
  "kepala_pd" text DEFAULT '' NOT NULL,
  "nip_kepala_pd" text DEFAULT '' NOT NULL,
  "nama_operator" text DEFAULT '' NOT NULL,
  "email" text DEFAULT '' NOT NULL,
  "telepon" text DEFAULT '' NOT NULL,
  "alamat" text DEFAULT '' NOT NULL,
  "status" text DEFAULT 'aktif' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- 2. TABEL PROFIL PENGGUNA & RBAC (ADMIN BIRO ORGANISASI & 27 OPERATOR PD)
CREATE TABLE IF NOT EXISTS "profiles" (
  "id" serial PRIMARY KEY NOT NULL,
  "uid" text UNIQUE,
  "username" text NOT NULL UNIQUE,
  "password_hash" text,
  "full_name" text NOT NULL,
  "email" text DEFAULT '' NOT NULL,
  "role" text DEFAULT 'operator' NOT NULL,
  "pd_id" integer REFERENCES "public"."perangkat_daerah"("id") ON DELETE SET NULL,
  "is_active" boolean DEFAULT true NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- 3. TABEL MASTER 11 VARIABEL PENILAIAN
CREATE TABLE IF NOT EXISTS "variabel_penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "nomor_variabel" integer NOT NULL UNIQUE,
  "nama_variabel" text NOT NULL,
  "deskripsi" text NOT NULL,
  "urutan" integer NOT NULL
);

-- 4. TABEL INDIKATOR KEMATANGAN TINGKAT I - V (55 INDIKATOR)
CREATE TABLE IF NOT EXISTS "indikator_kematangan" (
  "id" serial PRIMARY KEY NOT NULL,
  "variabel_id" integer NOT NULL REFERENCES "public"."variabel_penilaian"("id") ON DELETE CASCADE,
  "tingkat" integer NOT NULL,
  "kualifikasi" text NOT NULL,
  "indikator" text NOT NULL,
  "penjelasan" text NOT NULL,
  "dokumen_persyaratan" text NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "indikator_var_tingkat_idx"
  ON "indikator_kematangan" ("variabel_id", "tingkat");

-- 5. TABEL PERIODE PENILAIAN
CREATE TABLE IF NOT EXISTS "periode_penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "nama_periode" text NOT NULL,
  "tahun" integer NOT NULL,
  "tanggal_mulai" text NOT NULL,
  "tanggal_akhir" text NOT NULL,
  "status" text DEFAULT 'aktif' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- 6. TABEL PENILAIAN MANDIRI & VERIFIKASI PER VARIABEL
CREATE TABLE IF NOT EXISTS "penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "pd_id" integer NOT NULL REFERENCES "public"."perangkat_daerah"("id") ON DELETE CASCADE,
  "periode_id" integer NOT NULL REFERENCES "public"."periode_penilaian"("id") ON DELETE CASCADE,
  "variabel_id" integer NOT NULL REFERENCES "public"."variabel_penilaian"("id") ON DELETE CASCADE,
  "tingkat_kematangan" integer,
  "penjelasan_pd" text DEFAULT '' NOT NULL,
  "keterangan_tambahan" text DEFAULT '' NOT NULL,
  "skor" integer DEFAULT 0 NOT NULL,
  "status_pengisian" text DEFAULT 'belum_diisi' NOT NULL,
  "status_verifikasi" text DEFAULT 'belum_dikirim' NOT NULL,
  "catatan_verifikator" text DEFAULT '' NOT NULL,
  "verified_by" integer REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
  "verified_at" timestamp,
  "created_at" timestamp DEFAULT now() NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "penilaian_pd_periode_var_idx"
  ON "penilaian" ("pd_id", "periode_id", "variabel_id");

-- 7. TABEL DOKUMEN BUKTI DUKUNG
CREATE TABLE IF NOT EXISTS "bukti_dukung" (
  "id" serial PRIMARY KEY NOT NULL,
  "penilaian_id" integer NOT NULL REFERENCES "public"."penilaian"("id") ON DELETE CASCADE,
  "nama_dokumen" text NOT NULL,
  "file_name" text NOT NULL,
  "mime_type" text NOT NULL,
  "file_size" integer NOT NULL,
  "file_data" text NOT NULL,
  "jenis_dokumen" text NOT NULL,
  "tanggal_dokumen" text NOT NULL,
  "tahun_dokumen" integer NOT NULL,
  "keterangan" text DEFAULT '' NOT NULL,
  "uploaded_by" integer REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
  "uploaded_at" timestamp DEFAULT now() NOT NULL
);

-- 8. TABEL HASIL PENILAIAN & LEVEL STAGING AREA
CREATE TABLE IF NOT EXISTS "hasil_penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "pd_id" integer NOT NULL REFERENCES "public"."perangkat_daerah"("id") ON DELETE CASCADE,
  "periode_id" integer NOT NULL REFERENCES "public"."periode_penilaian"("id") ON DELETE CASCADE,
  "skor_sementara" integer DEFAULT 0 NOT NULL,
  "skor_total" integer DEFAULT 0 NOT NULL,
  "kategori_skor" text DEFAULT 'Belum Dinilai' NOT NULL,
  "level_staging" integer DEFAULT 0 NOT NULL,
  "status_final" text DEFAULT 'belum' NOT NULL,
  "is_locked" boolean DEFAULT false NOT NULL,
  "submitted_at" timestamp,
  "verified_at" timestamp,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

CREATE UNIQUE INDEX IF NOT EXISTS "hasil_pd_periode_idx"
  ON "hasil_penilaian" ("pd_id", "periode_id");

-- 9. TABEL RIWAYAT AKTIVITAS (AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS "riwayat_aktivitas" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
  "user_name" text NOT NULL,
  "pd_id" integer REFERENCES "public"."perangkat_daerah"("id") ON DELETE SET NULL,
  "aktivitas" text NOT NULL,
  "keterangan" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

-- 10. TABEL PENGATURAN APLIKASI
CREATE TABLE IF NOT EXISTS "pengaturan_aplikasi" (
  "id" serial PRIMARY KEY NOT NULL,
  "key" text NOT NULL UNIQUE,
  "value" text NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- ============================================================================
-- 11. ROW LEVEL SECURITY (RLS) UNTUK SUPABASE
-- Catatan: Fungsi helper memakai auth.uid() Supabase Authentication saat
-- klien mengakses langsung via PostgREST/Supabase SDK.
-- ============================================================================

CREATE OR REPLACE FUNCTION public.simkopd_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE uid = auth.uid()::text AND role = 'admin' AND is_active = true
  );
$$;

CREATE OR REPLACE FUNCTION public.simkopd_user_pd_id()
RETURNS integer
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT pd_id FROM public.profiles
  WHERE uid = auth.uid()::text AND is_active = true
  LIMIT 1;
$$;

ALTER TABLE "perangkat_daerah" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "profiles" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "variabel_penilaian" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "indikator_kematangan" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "periode_penilaian" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "penilaian" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "bukti_dukung" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "hasil_penilaian" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "riwayat_aktivitas" ENABLE ROW LEVEL SECURITY;
ALTER TABLE "pengaturan_aplikasi" ENABLE ROW LEVEL SECURITY;

-- Kebijakan Master Referensi (dibaca semua pengguna terautentikasi, diubah hanya Admin)
CREATE POLICY "variabel_read_auth" ON "variabel_penilaian"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "variabel_admin_all" ON "variabel_penilaian"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

CREATE POLICY "indikator_read_auth" ON "indikator_kematangan"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "indikator_admin_all" ON "indikator_kematangan"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

CREATE POLICY "periode_read_auth" ON "periode_penilaian"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "periode_admin_all" ON "periode_penilaian"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

CREATE POLICY "pengaturan_read_auth" ON "pengaturan_aplikasi"
  FOR SELECT TO authenticated USING (true);
CREATE POLICY "pengaturan_admin_all" ON "pengaturan_aplikasi"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

-- Kebijakan Perangkat Daerah & Profiles (Operator hanya melihat PD miliknya)
CREATE POLICY "pd_select_own_or_admin" ON "perangkat_daerah"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id());
CREATE POLICY "pd_update_own_or_admin" ON "perangkat_daerah"
  FOR UPDATE TO authenticated
  USING (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id())
  WITH CHECK (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id());
CREATE POLICY "pd_admin_insert_delete" ON "perangkat_daerah"
  FOR INSERT TO authenticated WITH CHECK (public.simkopd_is_admin());
CREATE POLICY "pd_admin_delete" ON "perangkat_daerah"
  FOR DELETE TO authenticated USING (public.simkopd_is_admin());

CREATE POLICY "profiles_select_self_or_admin" ON "profiles"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR uid = auth.uid()::text);
CREATE POLICY "profiles_admin_all" ON "profiles"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

-- Kebijakan Penilaian & Hasil Penilaian (Operator tidak dapat mengubah skor verifikasi/data terkunci)
CREATE POLICY "penilaian_select_own_or_admin" ON "penilaian"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "penilaian_operator_insert" ON "penilaian"
  FOR INSERT TO authenticated
  WITH CHECK (
    public.simkopd_is_admin()
    OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi')
  );
CREATE POLICY "penilaian_operator_update" ON "penilaian"
  FOR UPDATE TO authenticated
  USING (
    public.simkopd_is_admin()
    OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi')
  )
  WITH CHECK (
    public.simkopd_is_admin()
    OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi')
  );

CREATE POLICY "hasil_select_own_or_admin" ON "hasil_penilaian"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "hasil_admin_all" ON "hasil_penilaian"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

-- Kebijakan Bukti Dukung & Riwayat Aktivitas
CREATE POLICY "bukti_select_own_or_admin" ON "bukti_dukung"
  FOR SELECT TO authenticated
  USING (
    public.simkopd_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.penilaian p
      WHERE p.id = bukti_dukung.penilaian_id AND p.pd_id = public.simkopd_user_pd_id()
    )
  );
CREATE POLICY "bukti_modify_own_or_admin" ON "bukti_dukung"
  FOR ALL TO authenticated
  USING (
    public.simkopd_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.penilaian p
      WHERE p.id = bukti_dukung.penilaian_id
        AND p.pd_id = public.simkopd_user_pd_id()
        AND p.status_verifikasi <> 'terverifikasi'
    )
  )
  WITH CHECK (
    public.simkopd_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.penilaian p
      WHERE p.id = bukti_dukung.penilaian_id
        AND p.pd_id = public.simkopd_user_pd_id()
        AND p.status_verifikasi <> 'terverifikasi'
    )
  );

CREATE POLICY "logs_select_own_or_admin" ON "riwayat_aktivitas"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "logs_insert_auth" ON "riwayat_aktivitas"
  FOR INSERT TO authenticated WITH CHECK (true);
