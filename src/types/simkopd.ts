export type UserRole = 'admin' | 'operator';

export interface UserProfile {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  pdId: number | null;
}

export interface PerangkatDaerahItem {
  id: number;
  kodePd: string;
  namaPd: string;
  kepalaPd: string;
  nipKepalaPd: string;
  namaOperator: string;
  email: string;
  telepon: string;
  alamat: string;
  status: 'aktif' | 'nonaktif';
}

export interface AccountItem {
  id: number;
  username: string;
  fullName: string;
  email: string;
  role: UserRole;
  pdId: number | null;
  pdKode: string;
  pdNama: string;
  isActive: boolean;
  hasPassword: boolean;
  hasGoogleLinked: boolean;
}

export interface PeriodeItem {
  id: number;
  namaPeriode: string;
  tahun: number;
  tanggalMulai: string;
  tanggalAkhir: string;
  status: 'draft' | 'aktif' | 'terkunci';
}

export interface IndikatorItem {
  id: number;
  variabelId: number;
  tingkat: number;
  kualifikasi: string;
  indikator: string;
  penjelasan: string;
  dokumenPersyaratan: string;
}

export interface VariabelItem {
  id: number;
  nomorVariabel: number;
  namaVariabel: string;
  deskripsi: string;
  urutan: number;
  indikatorList: IndikatorItem[];
}

export interface BuktiDukungItem {
  id: number;
  penilaianId: number;
  namaDokumen: string;
  fileName: string;
  mimeType: string;
  fileSize: number;
  jenisDokumen: string;
  tanggalDokumen: string;
  tahunDokumen: number;
  keterangan: string;
  uploadedAt: string;
}

export interface PenilaianRow {
  id: number;
  pdId: number;
  periodeId: number;
  variabelId: number;
  tingkatKematangan: number | null;
  penjelasanPd: string;
  keteranganTambahan: string;
  skor: number;
  statusPengisian:
    | 'belum_diisi'
    | 'sedang_diisi'
    | 'sudah_diisi'
    | 'menunggu_verifikasi'
    | 'perlu_perbaikan'
    | 'terverifikasi';
  statusVerifikasi:
    | 'belum_dikirim'
    | 'menunggu_verifikasi'
    | 'terverifikasi'
    | 'dikembalikan'
    | 'tidak_memenuhi'
    | 'menunggu_dokumen';
  catatanVerifikator: string;
  verifiedAt?: string | null;
  updatedAt?: string;
}

export interface AssessmentBundleItem {
  variabel: VariabelItem;
  penilaian: PenilaianRow | null;
  buktiDukung: BuktiDukungItem[];
}

export interface HasilPenilaianItem {
  pdId: number;
  periodeId: number;
  skorSementara: number;
  skorTotal: number;
  kategoriSkor: string;
  levelStaging: number;
  statusFinal: 'belum' | 'proses' | 'dikirim' | 'verifikasi' | 'perbaikan' | 'selesai';
  isLocked: boolean;
  submittedAt?: string | null;
  verifiedAt?: string | null;
}

export interface ClassificationBand {
  key: string;
  min: number;
  max: number;
  color: string;
}

export interface MonitoringRow {
  pdId: number;
  kodePd: string;
  namaPd: string;
  kepalaPd: string;
  namaOperator: string;
  statusPd: string;
  progres: number;
  filledCount: number;
  verifiedCount: number;
  skorSementara: number;
  skorTotal: number;
  kategoriSkor: string;
  levelStaging: number;
  statusFinal: 'belum' | 'proses' | 'dikirim' | 'verifikasi' | 'perbaikan' | 'selesai';
  isLocked: boolean;
  verifiedAt: string | null;
}

export interface VariableAnalyticItem {
  variabelId: number;
  nomorVariabel: number;
  namaVariabel: string;
  verifiedCount: number;
  filledCount: number;
  avgOfficial: number;
  avgFilled: number;
  levelCounts: Record<number, number>;
  lowLevelCount: number;
  highLevelCount: number;
  rekomendasi: string;
}

export interface AnalyticsResponse {
  periodeId: number;
  totalPd: number;
  avgTotalScore: number;
  statusCounts: {
    belum: number;
    proses: number;
    dikirim: number;
    verifikasi: number;
    perbaikan: number;
    selesai: number;
  };
  categoryCounts: Array<{ kategori: string; color: string; jumlah: number }>;
  stagingCounts: Array<{ level: string; tingkat: number; jumlah: number }>;
  variableAnalysis: VariableAnalyticItem[];
  recommendationsMap: Record<number, string>;
}

export interface ActivityLogItem {
  id: number;
  userId: number | null;
  userName: string;
  pdId: number | null;
  aktivitas: string;
  keterangan: string;
  createdAt: string;
}

export const ROMAN_LEVELS: Record<number, string> = {
  1: 'I',
  2: 'II',
  3: 'III',
  4: 'IV',
  5: 'V',
};
