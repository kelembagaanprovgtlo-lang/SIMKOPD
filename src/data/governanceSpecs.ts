export interface PrdSection {
  kode: string;
  judul: string;
  ringkasan: string;
  poin: string[];
}

export const SIMKOPD_PRD_SECTIONS: PrdSection[] = [
  {
    kode: '01',
    judul: 'Identitas dan Tujuan Aplikasi',
    ringkasan:
      'SIMKOPD (Sistem Informasi Penilaian Kematangan Organisasi Perangkat Daerah) dikelola oleh Biro Organisasi Sekretariat Daerah Provinsi Gorontalo untuk 27 Perangkat Daerah.',
    poin: [
      'Mendigitalisasi penilaian mandiri kematangan organisasi pada 27 Perangkat Daerah Provinsi Gorontalo.',
      'Memberikan ruang kerja individual bagi masing-masing PD untuk pengisian dan unggah bukti dukung.',
      'Menghitung skor kematangan serta level staging area secara otomatis dan terverifikasi.',
      'Memfasilitasi Biro Organisasi melakukan monitoring, verifikasi, evaluasi, dan penyusunan rekomendasi pembinaan kelembagaan.',
    ],
  },
  {
    kode: '02',
    judul: 'Hak Akses Multi-User RBAC',
    ringkasan:
      'Sistem memisahkan hak akses secara ketat antara Administrator Biro Organisasi dan Operator 27 Perangkat Daerah.',
    poin: [
      'Administrator Biro Organisasi: mengelola 27 PD & akun, mengatur periode penilaian, memeriksa bukti dukung, memberi catatan verifikasi, mengembalikan atau mengunci penilaian, melihat analitik & gap analysis, serta mengunduh laporan keseluruhan.',
      'Operator Perangkat Daerah: mengisi 11 variabel, mengunggah bukti dukung, menyimpan draft, mengirim penilaian, memperbaiki variabel yang dikembalikan, dan mengunduh laporan PD sendiri.',
      'Pembatasan akses ketat: Operator PD hanya dapat melihat, mengubah, dan mengunduh data milik Perangkat Daerah yang menjadi tanggung jawabnya.',
    ],
  },
  {
    kode: '03',
    judul: '11 Variabel & 5 Tingkat Kematangan',
    ringkasan:
      'Instrumen evaluasi mencakup 11 variabel kelembagaan strategis dengan jenjang Tingkat I sampai Tingkat V.',
    poin: [
      '1. Perencanaan Pembangunan Daerah · 2. Monitoring & Pengendalian · 3. Penjaminan Mutu Layanan · 4. Standar Operasional Prosedur (SOP) · 5. Pendidikan & Pelatihan Aparatur.',
      '6. Analisis Kebijakan & Pemecahan Masalah · 7. Manajemen Sumber Daya Peralatan · 8. Manajemen Risiko · 9. Pengukuran Kinerja · 10. Pengembangan Inovasi Layanan · 11. Budaya Organisasi.',
      'Setiap variabel menyediakan uraian kualifikasi, indikator, penjelasan tingkat I–V, contoh dokumen persyaratan, kolom penjelasan kondisi PD, serta catatan verifikator.',
    ],
  },
  {
    kode: '04',
    judul: 'Sistem Penilaian Otomatis & Aturan Staging Area',
    ringkasan:
      'Penghitungan hasil memisahkan kategori berdasarkan total skor (11–55) dengan penentuan level organisasi menggunakan sistem staging area.',
    poin: [
      'Konversi nilai: Tingkat I = 1, Tingkat II = 2, Tingkat III = 3, Tingkat IV = 4, Tingkat V = 5 (Skor Minimum 11, Skor Maksimum 55).',
      'Klasifikasi skor terverifikasi (dapat dikonfigurasi tanpa tumpang tindih): 11–19 Sangat Rendah, 20–28 Rendah, 29–37 Sedang, 38–46 Tinggi, 47–55 Sangat Tinggi.',
      'Aturan Staging Area: Level kematangan organisasi ditentukan oleh tingkat TERENDAH dari seluruh 11 variabel yang terverifikasi, bukan dari rata-rata atau total skor.',
      'Skor resmi hanya dihitung apabila seluruh variabel telah diverifikasi oleh Biro Organisasi.',
    ],
  },
  {
    kode: '05',
    judul: 'Modul Bukti Dukung, Verifikasi, Analitik & Pelaporan',
    ringkasan:
      'Terintegrasi mulai dari pengunggahan dokumen hingga penerbitan laporan resmi dan berita acara.',
    poin: [
      'Unggah multi-dokumen (PDF, DOCX, XLSX, JPG, PNG) lengkap dengan nama, jenis, tanggal, tahun, pratinjau langsung, dan unduhan terproteksi.',
      'Status verifikasi per variabel: Terverifikasi, Dikembalikan untuk perbaikan, Tidak memenuhi indikator, Menunggu kelengkapan dokumen (catatan wajib diisi jika dikembalikan).',
      'Dashboard visualisasi Recharts: progres 27 PD, distribusi skor, distribusi level staging, perbandingan 11 variabel, dan peringkat antar-PD.',
      'Ekspor laporan format PDF (dengan blok tanda tangan Sekretaris Daerah / Kepala PD & Pejabat Verifikator), Excel (.xlsx), dan Word (.doc).',
    ],
  },
];

export const SIMKOPD_PRD_MARKDOWN = `# PRD LENGKAP — SIMKOPD PROVINSI GORONTALO
Sistem Informasi Penilaian Kematangan Organisasi Perangkat Daerah
Pengelola: Biro Organisasi Sekretariat Daerah Provinsi Gorontalo

${SIMKOPD_PRD_SECTIONS.map(
  (s) => `## ${s.kode}. ${s.judul}
${s.ringkasan}

${s.poin.map((p) => `- ${p}`).join('\n')}`,
).join('\n\n')}
`;

export const SIMKOPD_SUPABASE_DDL_SQL = `-- ============================================================================
-- SIMKOPD Provinsi Gorontalo — Skema PostgreSQL & Kebijakan RLS Supabase
-- Biro Organisasi Sekretariat Daerah Provinsi Gorontalo
-- ============================================================================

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

CREATE TABLE IF NOT EXISTS "variabel_penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "nomor_variabel" integer NOT NULL UNIQUE,
  "nama_variabel" text NOT NULL,
  "deskripsi" text NOT NULL,
  "urutan" integer NOT NULL
);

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

CREATE TABLE IF NOT EXISTS "periode_penilaian" (
  "id" serial PRIMARY KEY NOT NULL,
  "nama_periode" text NOT NULL,
  "tahun" integer NOT NULL,
  "tanggal_mulai" text NOT NULL,
  "tanggal_akhir" text NOT NULL,
  "status" text DEFAULT 'aktif' NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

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

CREATE TABLE IF NOT EXISTS "riwayat_aktivitas" (
  "id" serial PRIMARY KEY NOT NULL,
  "user_id" integer REFERENCES "public"."profiles"("id") ON DELETE SET NULL,
  "user_name" text NOT NULL,
  "pd_id" integer REFERENCES "public"."perangkat_daerah"("id") ON DELETE SET NULL,
  "aktivitas" text NOT NULL,
  "keterangan" text NOT NULL,
  "created_at" timestamp DEFAULT now() NOT NULL
);

CREATE TABLE IF NOT EXISTS "pengaturan_aplikasi" (
  "id" serial PRIMARY KEY NOT NULL,
  "key" text NOT NULL UNIQUE,
  "value" text NOT NULL,
  "updated_at" timestamp DEFAULT now() NOT NULL
);

-- ============================================================================
-- FUNGSI HELPER & KEBIJAKAN ROW LEVEL SECURITY (RLS) SUPABASE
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

CREATE POLICY "pd_select_own_or_admin" ON "perangkat_daerah"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id());
CREATE POLICY "pd_update_own_or_admin" ON "perangkat_daerah"
  FOR UPDATE TO authenticated
  USING (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id())
  WITH CHECK (public.simkopd_is_admin() OR id = public.simkopd_user_pd_id());
CREATE POLICY "pd_admin_insert" ON "perangkat_daerah"
  FOR INSERT TO authenticated WITH CHECK (public.simkopd_is_admin());
CREATE POLICY "pd_admin_delete" ON "perangkat_daerah"
  FOR DELETE TO authenticated USING (public.simkopd_is_admin());

CREATE POLICY "profiles_select_self_or_admin" ON "profiles"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR uid = auth.uid()::text);
CREATE POLICY "profiles_admin_all" ON "profiles"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

CREATE POLICY "penilaian_select_own_or_admin" ON "penilaian"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "penilaian_operator_insert" ON "penilaian"
  FOR INSERT TO authenticated
  WITH CHECK (public.simkopd_is_admin() OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi'));
CREATE POLICY "penilaian_operator_update" ON "penilaian"
  FOR UPDATE TO authenticated
  USING (public.simkopd_is_admin() OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi'))
  WITH CHECK (public.simkopd_is_admin() OR (pd_id = public.simkopd_user_pd_id() AND status_verifikasi <> 'terverifikasi'));

CREATE POLICY "hasil_select_own_or_admin" ON "hasil_penilaian"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "hasil_admin_all" ON "hasil_penilaian"
  FOR ALL TO authenticated USING (public.simkopd_is_admin()) WITH CHECK (public.simkopd_is_admin());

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
      WHERE p.id = bukti_dukung.penilaian_id AND p.pd_id = public.simkopd_user_pd_id() AND p.status_verifikasi <> 'terverifikasi'
    )
  )
  WITH CHECK (
    public.simkopd_is_admin()
    OR EXISTS (
      SELECT 1 FROM public.penilaian p
      WHERE p.id = bukti_dukung.penilaian_id AND p.pd_id = public.simkopd_user_pd_id() AND p.status_verifikasi <> 'terverifikasi'
    )
  );

CREATE POLICY "logs_select_own_or_admin" ON "riwayat_aktivitas"
  FOR SELECT TO authenticated USING (public.simkopd_is_admin() OR pd_id = public.simkopd_user_pd_id());
CREATE POLICY "logs_insert_auth" ON "riwayat_aktivitas"
  FOR INSERT TO authenticated WITH CHECK (true);
`;

export const API_ENDPOINT_CATALOG = [
  { method: 'POST', path: '/api/auth/login', akses: 'Publik', fungsi: 'Login akun Admin / Operator PD dengan hashing scrypt' },
  { method: 'POST', path: '/api/auth/google-sync', akses: 'Firebase Auth', fungsi: 'Sinkronisasi akun Google Biro Organisasi' },
  { method: 'GET', path: '/api/pd', akses: 'Admin / PD Terkait', fungsi: 'Daftar Perangkat Daerah sesuai cakupan RBAC' },
  { method: 'GET', path: '/api/accounts', akses: 'Admin', fungsi: 'Manajemen 27 akun operator dan status aktivasi' },
  { method: 'GET', path: '/api/penilaian', akses: 'Admin / PD Terkait', fungsi: 'Formulir 11 variabel, indikator I–V, dan bukti dukung' },
  { method: 'POST', path: '/api/penilaian/save', akses: 'Operator PD / Admin', fungsi: 'Simpan draft penilaian variabel & hitung skor sementara' },
  { method: 'POST', path: '/api/penilaian/submit', akses: 'Operator PD', fungsi: 'Kirim 11 variabel lengkap ke Biro Organisasi' },
  { method: 'POST', path: '/api/bukti-dukung/upload', akses: 'Operator PD / Admin', fungsi: 'Unggah dokumen bukti dukung (PDF/DOCX/XLSX/JPG/PNG)' },
  { method: 'POST', path: '/api/verifikasi/variable', akses: 'Admin', fungsi: 'Tetapkan status verifikasi & hitung level staging area' },
  { method: 'GET', path: '/api/monitoring', akses: 'Admin', fungsi: 'Matriks monitoring progres dan skor 27 PD' },
  { method: 'GET', path: '/api/analytics', akses: 'Admin / PD Terkait', fungsi: 'Analitik 11 variabel, gap analysis, dan rekomendasi' },
  { method: 'GET', path: '/api/settings/cloud-status', akses: 'Admin', fungsi: 'Status sinkronisasi cloud database & konfigurasi runtime' },
];
