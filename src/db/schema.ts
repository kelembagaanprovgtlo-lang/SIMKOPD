import { relations } from 'drizzle-orm';
import {
  boolean,
  integer,
  pgTable,
  serial,
  text,
  timestamp,
  uniqueIndex,
} from 'drizzle-orm/pg-core';

export const perangkatDaerah = pgTable('perangkat_daerah', {
  id: serial('id').primaryKey(),
  kodePd: text('kode_pd').notNull().unique(),
  namaPd: text('nama_pd').notNull(),
  kepalaPd: text('kepala_pd').notNull().default(''),
  nipKepalaPd: text('nip_kepala_pd').notNull().default(''),
  namaOperator: text('nama_operator').notNull().default(''),
  email: text('email').notNull().default(''),
  telepon: text('telepon').notNull().default(''),
  alamat: text('alamat').notNull().default(''),
  status: text('status').notNull().default('aktif'), // 'aktif' | 'nonaktif'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const profiles = pgTable('profiles', {
  id: serial('id').primaryKey(),
  uid: text('uid').unique(), // Firebase Auth UID if linked via Google Sign-In
  username: text('username').notNull().unique(),
  passwordHash: text('password_hash'), // salt:scryptHash
  fullName: text('full_name').notNull(),
  email: text('email').notNull().default(''),
  role: text('role').notNull().default('operator'), // 'admin' | 'operator'
  pdId: integer('pd_id').references(() => perangkatDaerah.id, { onDelete: 'set null' }),
  isActive: boolean('is_active').notNull().default(true),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const variabelPenilaian = pgTable('variabel_penilaian', {
  id: serial('id').primaryKey(),
  nomorVariabel: integer('nomor_variabel').notNull().unique(),
  namaVariabel: text('nama_variabel').notNull(),
  deskripsi: text('deskripsi').notNull(),
  urutan: integer('urutan').notNull(),
});

export const indikatorKematangan = pgTable(
  'indikator_kematangan',
  {
    id: serial('id').primaryKey(),
    variabelId: integer('variabel_id')
      .references(() => variabelPenilaian.id, { onDelete: 'cascade' })
      .notNull(),
    tingkat: integer('tingkat').notNull(), // 1..5
    kualifikasi: text('kualifikasi').notNull(),
    indikator: text('indikator').notNull(),
    penjelasan: text('penjelasan').notNull(),
    dokumenPersyaratan: text('dokumen_persyaratan').notNull(),
  },
  (table) => [uniqueIndex('indikator_var_tingkat_idx').on(table.variabelId, table.tingkat)],
);

export const periodePenilaian = pgTable('periode_penilaian', {
  id: serial('id').primaryKey(),
  namaPeriode: text('nama_periode').notNull(),
  tahun: integer('tahun').notNull(),
  tanggalMulai: text('tanggal_mulai').notNull(),
  tanggalAkhir: text('tanggal_akhir').notNull(),
  status: text('status').notNull().default('aktif'), // 'draft' | 'aktif' | 'terkunci'
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const penilaian = pgTable(
  'penilaian',
  {
    id: serial('id').primaryKey(),
    pdId: integer('pd_id')
      .references(() => perangkatDaerah.id, { onDelete: 'cascade' })
      .notNull(),
    periodeId: integer('periode_id')
      .references(() => periodePenilaian.id, { onDelete: 'cascade' })
      .notNull(),
    variabelId: integer('variabel_id')
      .references(() => variabelPenilaian.id, { onDelete: 'cascade' })
      .notNull(),
    tingkatKematangan: integer('tingkat_kematangan'), // 1..5 or null
    penjelasanPd: text('penjelasan_pd').notNull().default(''),
    keteranganTambahan: text('keterangan_tambahan').notNull().default(''),
    skor: integer('skor').notNull().default(0), // 1..5 when filled/verified
    statusPengisian: text('status_pengisian').notNull().default('belum_diisi'),
    // 'belum_diisi' | 'sedang_diisi' | 'sudah_diisi' | 'menunggu_verifikasi' | 'perlu_perbaikan' | 'terverifikasi'
    statusVerifikasi: text('status_verifikasi').notNull().default('belum_dikirim'),
    // 'belum_dikirim' | 'menunggu_verifikasi' | 'terverifikasi' | 'dikembalikan' | 'tidak_memenuhi' | 'menunggu_dokumen'
    catatanVerifikator: text('catatan_verifikator').notNull().default(''),
    verifiedBy: integer('verified_by').references(() => profiles.id, { onDelete: 'set null' }),
    verifiedAt: timestamp('verified_at'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    uniqueIndex('penilaian_pd_periode_var_idx').on(table.pdId, table.periodeId, table.variabelId),
  ],
);

export const buktiDukung = pgTable('bukti_dukung', {
  id: serial('id').primaryKey(),
  penilaianId: integer('penilaian_id')
    .references(() => penilaian.id, { onDelete: 'cascade' })
    .notNull(),
  namaDokumen: text('nama_dokumen').notNull(),
  fileName: text('file_name').notNull(),
  mimeType: text('mime_type').notNull(),
  fileSize: integer('file_size').notNull(),
  fileData: text('file_data').notNull(), // base64 payload persisted in PostgreSQL
  jenisDokumen: text('jenis_dokumen').notNull(),
  tanggalDokumen: text('tanggal_dokumen').notNull(),
  tahunDokumen: integer('tahun_dokumen').notNull(),
  keterangan: text('keterangan').notNull().default(''),
  uploadedBy: integer('uploaded_by').references(() => profiles.id, { onDelete: 'set null' }),
  uploadedAt: timestamp('uploaded_at').defaultNow().notNull(),
});

export const hasilPenilaian = pgTable(
  'hasil_penilaian',
  {
    id: serial('id').primaryKey(),
    pdId: integer('pd_id')
      .references(() => perangkatDaerah.id, { onDelete: 'cascade' })
      .notNull(),
    periodeId: integer('periode_id')
      .references(() => periodePenilaian.id, { onDelete: 'cascade' })
      .notNull(),
    skorSementara: integer('skor_sementara').notNull().default(0),
    skorTotal: integer('skor_total').notNull().default(0),
    kategoriSkor: text('kategori_skor').notNull().default('Belum Dinilai'),
    levelStaging: integer('level_staging').notNull().default(0), // 0 = belum final, 1..5
    statusFinal: text('status_final').notNull().default('belum'),
    // 'belum' | 'proses' | 'dikirim' | 'verifikasi' | 'perbaikan' | 'selesai'
    isLocked: boolean('is_locked').notNull().default(false),
    submittedAt: timestamp('submitted_at'),
    verifiedAt: timestamp('verified_at'),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [uniqueIndex('hasil_pd_periode_idx').on(table.pdId, table.periodeId)],
);

export const riwayatAktivitas = pgTable('riwayat_aktivitas', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => profiles.id, { onDelete: 'set null' }),
  userName: text('user_name').notNull(),
  pdId: integer('pd_id').references(() => perangkatDaerah.id, { onDelete: 'set null' }),
  aktivitas: text('aktivitas').notNull(),
  keterangan: text('keterangan').notNull(),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const pengaturanAplikasi = pgTable('pengaturan_aplikasi', {
  id: serial('id').primaryKey(),
  key: text('key').notNull().unique(),
  value: text('value').notNull(),
  updatedAt: timestamp('updated_at').defaultNow().notNull(),
});

export const perangkatDaerahRelations = relations(perangkatDaerah, ({ many }) => ({
  profiles: many(profiles),
  penilaian: many(penilaian),
  hasilPenilaian: many(hasilPenilaian),
}));

export const variabelPenilaianRelations = relations(variabelPenilaian, ({ many }) => ({
  indikator: many(indikatorKematangan),
  penilaian: many(penilaian),
}));

export const penilaianRelations = relations(penilaian, ({ one, many }) => ({
  perangkatDaerah: one(perangkatDaerah, {
    fields: [penilaian.pdId],
    references: [perangkatDaerah.id],
  }),
  variabel: one(variabelPenilaian, {
    fields: [penilaian.variabelId],
    references: [variabelPenilaian.id],
  }),
  periode: one(periodePenilaian, {
    fields: [penilaian.periodeId],
    references: [periodePenilaian.id],
  }),
  buktiDukung: many(buktiDukung),
}));

export const buktiDukungRelations = relations(buktiDukung, ({ one }) => ({
  penilaian: one(penilaian, {
    fields: [buktiDukung.penilaianId],
    references: [penilaian.id],
  }),
}));
