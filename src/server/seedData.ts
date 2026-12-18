import { eq, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  indikatorKematangan,
  pengaturanAplikasi,
  perangkatDaerah,
  periodePenilaian,
  profiles,
  variabelPenilaian,
} from '../db/schema.ts';

export const OFFICIAL_27_PD: Array<{ kodePd: string; namaPd: string }> = [
  { kodePd: 'PD-01', namaPd: 'Sekretariat Daerah' },
  { kodePd: 'PD-02', namaPd: 'Sekretariat Dewan Perwakilan Rakyat Daerah' },
  { kodePd: 'PD-03', namaPd: 'Inspektorat' },
  { kodePd: 'PD-04', namaPd: 'Badan Keuangan Dan Aset Daerah' },
  { kodePd: 'PD-05', namaPd: 'Badan Kepegawaian Dan Pengembangan Sumber Daya Manusia' },
  { kodePd: 'PD-06', namaPd: 'Badan Perencanaan Pembangunan Daerah' },
  { kodePd: 'PD-07', namaPd: 'Badan Pendapatan Daerah' },
  { kodePd: 'PD-08', namaPd: 'Badan Penghubung' },
  { kodePd: 'PD-09', namaPd: 'Badan Kesatuan Bangsa Dan Politik' },
  { kodePd: 'PD-10', namaPd: 'Badan Penanggulangan Bencana Daerah' },
  { kodePd: 'PD-11', namaPd: 'Dinas Pendidikan Dan Kebudayaan' },
  { kodePd: 'PD-12', namaPd: 'Dinas Pariwisata, Ekonomi Kreatif, Pemuda Dan Olahraga' },
  { kodePd: 'PD-13', namaPd: 'Dinas Kesehatan, Pengendalian Penduduk Dan Keluarga Berencana' },
  { kodePd: 'PD-14', namaPd: 'Dinas Komunikasi, Informatika Dan Statistik' },
  { kodePd: 'PD-15', namaPd: 'Dinas Pekerjaan Umum, Penataan Ruang, Perumahan Rakyat Dan Kawasan Permukiman' },
  { kodePd: 'PD-16', namaPd: 'Dinas Tenaga Kerja, Energi Sumber Daya Mineral Dan Transmigrasi' },
  { kodePd: 'PD-17', namaPd: 'Dinas Perhubungan' },
  { kodePd: 'PD-18', namaPd: 'Dinas Lingkungan Hidup Dan Kehutanan' },
  { kodePd: 'PD-19', namaPd: 'Dinas Ketahanan Pangan, Tanaman Pangan Dan Holtikultura' },
  { kodePd: 'PD-20', namaPd: 'Dinas Peternakan Dan Perkebunan' },
  { kodePd: 'PD-21', namaPd: 'Dinas Kelautan Dan Perikanan' },
  { kodePd: 'PD-22', namaPd: 'Dinas Kearsipan Dan Perpustakaan' },
  { kodePd: 'PD-23', namaPd: 'Satuan Polisi Pamong Praja Dan Penanggulangan Kebakaran' },
  { kodePd: 'PD-24', namaPd: 'Dinas Sosial, Kependudukan Dan Pencatatan Sipil' },
  { kodePd: 'PD-25', namaPd: 'Dinas Penanaman Modal Dan Pelayanan Terpadu Satu Pintu' },
  { kodePd: 'PD-26', namaPd: 'Dinas Koperasi, Umkm, Perindustrian Dan Perdagangan' },
  { kodePd: 'PD-27', namaPd: 'Dinas Pemberdayaan Perempuan Dan Perlindungan Anak, Serta Pemberdayaan Masyarakat Dan Desa' },
];

export interface IndikatorSeed {
  tingkat: number;
  kualifikasi: string;
  indikator: string;
  penjelasan: string;
  dokumenPersyaratan: string;
}

export interface VariabelSeed {
  nomorVariabel: number;
  namaVariabel: string;
  deskripsi: string;
  indikatorList: IndikatorSeed[];
}

export const VARIABEL_11_SEED: VariabelSeed[] = [
  {
    nomorVariabel: 1,
    namaVariabel: 'Perencanaan Pembangunan Daerah',
    deskripsi:
      'Mengukur kualitas penetapan prioritas program/kegiatan berbasis analisis outcome, kapasitas pencapaian, metode komparasi alternatif, dan dukungan sistem teknologi informasi.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Penentuan kegiatan prioritas tanpa kriteria terukur',
        indikator: 'Penyusunan program/kegiatan bersifat rutin tanpa instrumen analisis kriteria prioritas.',
        penjelasan: 'Penetapan kegiatan prioritas dalam Renja/RKA belum menggunakan indikator capaian outcome yang terukur.',
        dokumenPersyaratan: 'Dokumen Renja, RKA/DPA awal',
      },
      {
        tingkat: 2,
        kualifikasi: 'Prioritas berdasarkan analisis outcome',
        indikator: 'Terdapat analisis outcome sederhana untuk menentukan prioritas kegiatan perangkat daerah.',
        penjelasan: 'Penentuan prioritas program sudah mempertimbangkan hasil (outcome) yang ingin dicapai sesuai Renstra.',
        dokumenPersyaratan: 'Renstra PD, Renja PD, Matriks Analisis Outcome',
      },
      {
        tingkat: 3,
        kualifikasi: 'Prioritas berdasarkan analisis outcome dan kemampuan menghasilkan outcome',
        indikator: 'Penetapan prioritas memadukan analisis outcome dengan kapasitas sumber daya dan probabilitas keberhasilan.',
        penjelasan: 'Perangkat daerah menilai keterkaitan outcome dengan kesiapan SDM, anggaran, serta kendala pelaksanaan.',
        dokumenPersyaratan: 'Renja PD, TOR/KAK lengkap, Analisis Kapasitas Pelaksanaan',
      },
      {
        tingkat: 4,
        kualifikasi: 'Prioritas berdasarkan perbandingan outcome antaralternatif menggunakan metode tertentu',
        indikator: 'Menggunakan metode kuantitatif/kualitatif terstruktur dalam membandingkan alternatif program.',
        penjelasan: 'Terdapat kajian perbandingan antaralternatif intervensi (misal Cost-Benefit Analysis atau MCDA) sebelum penetapan DPA.',
        dokumenPersyaratan: 'Dokumen Kajian Perbandingan Alternatif, TOR/KAK, DPA terverifikasi',
      },
      {
        tingkat: 5,
        kualifikasi: 'Prioritas berdasarkan perbandingan outcome dan dibantu teknologi informasi',
        indikator: 'Seluruh proses analisis perbandingan outcome terintegrasi pada sistem perencanaan berbasis TI (E-Planning).',
        penjelasan: 'Sistem informasi perencanaan mampu mensimulasikan skenario outcome dan menghasilkan prioritas otomatis yang terdokumentasi.',
        dokumenPersyaratan: 'Screenshot/Laporan Sistem E-Planning, SIPD, Dokumen Analisis Outcome Digital',
      },
    ],
  },
  {
    nomorVariabel: 2,
    namaVariabel: 'Monitoring dan Pengendalian Pelaksanaan Tugas Perangkat Daerah',
    deskripsi:
      'Mengukur keteraturan mekanisme pemantauan, pengukuran capaian realisasi fisik dan keuangan, serta efektivitas tindak lanjut pengendalian.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Pemantauan dan pengendalian dilakukan secara insidental',
        indikator: 'Belum terdapat jadwal maupun instrumen baku untuk monitoring pelaksanaan tugas.',
        penjelasan: 'Pengendalian baru dilakukan apabila muncul permasalahan mendesak di lapangan.',
        dokumenPersyaratan: 'Notulen rapat insidental atau surat teguran internal',
      },
      {
        tingkat: 2,
        kualifikasi: 'Pemantauan dilakukan secara berkala namun belum terstandar',
        indikator: 'Terdapat laporan berkala pelaksanaan kegiatan, namun indikator evaluasi belum seragam.',
        penjelasan: 'Monitoring dilakukan bulanan/triwulanan secara administratif tanpa analisis deviasi kinerja mendalam.',
        dokumenPersyaratan: 'Laporan realisasi kegiatan bulanan/triwulanan',
      },
      {
        tingkat: 3,
        kualifikasi: 'Pemantauan dan pengendalian berkala menggunakan instrumen baku',
        indikator: 'Tersedia SOP dan instrumen pengendalian berkala yang membandingkan target dan realisasi.',
        penjelasan: 'Laporan kinerja triwulanan memuat capaian fisik, keuangan, serta identifikasi hambatan pelaksanaan.',
        dokumenPersyaratan: 'Laporan Kinerja Triwulanan, Matriks Target vs Realisasi, Daftar Hadir Monev',
      },
      {
        tingkat: 4,
        kualifikasi: 'Pengendalian berkala disertai rencana aksi korektif yang dievaluasi',
        indikator: 'Setiap deviasi ditindaklanjuti dengan rencana aksi korektif dan dievaluasi efektivitasnya.',
        penjelasan: 'Pimpinan secara aktif memantau penyelesaian rekomendasi hasil pengendalian antarperiode.',
        dokumenPersyaratan: 'Laporan Monev Triwulanan, Matriks Tindak Lanjut Perbaikan, Berita Acara Evaluasi',
      },
      {
        tingkat: 5,
        kualifikasi: 'Pengendalian terintegrasi secara real-time berbasis sistem informasi',
        indikator: 'Monitoring progres pelaksanaan tugas berjalan otomatis dan real-time melalui dashboard digital.',
        penjelasan: 'Sistem peringatan dini (early warning) aktif mendeteksi keterlambatan capaian dan terhubung dengan evaluasi pimpinan.',
        dokumenPersyaratan: 'Laporan Dashboard E-Monev, Log Tindak Lanjut Digital, Evaluasi Kinerja Berkala',
      },
    ],
  },
  {
    nomorVariabel: 3,
    namaVariabel: 'Penjaminan Mutu Layanan Perangkat Daerah',
    deskripsi:
      'Mengukur keberadaan standar pelayanan, mekanisme kontrol mutu, survei kepuasan masyarakat, dan perbaikan mutu layanan berkelanjutan.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Penjaminan mutu layanan belum terdokumentasi',
        indikator: 'Layanan dilaksanakan berdasarkan kebiasaan tanpa standar mutu tertulis.',
        penjelasan: 'Belum ada Maklumat Pelayanan maupun Standar Pelayanan yang ditetapkan secara formal.',
        dokumenPersyaratan: 'Daftar jenis layanan yang diselenggarakan PD',
      },
      {
        tingkat: 2,
        kualifikasi: 'Tersedia standar pelayanan dasar pada sebagian layanan',
        indikator: 'Sebagian layanan utama telah memiliki dokumen Standar Pelayanan.',
        penjelasan: 'Standar Pelayanan mulai disusun dan dipublikasikan, namun belum seluruh unit layanan menerapkannya.',
        dokumenPersyaratan: 'SK Standar Pelayanan (SP), Maklumat Pelayanan',
      },
      {
        tingkat: 3,
        kualifikasi: 'Seluruh layanan memiliki standar pelayanan dan diukur kepuasannya',
        indikator: 'Seluruh layanan memiliki Standar Pelayanan dan dilaksanakan Survei Kepuasan Masyarakat (SKM) berkala.',
        penjelasan: 'Hasil SKM dipublikasikan serta menjadi bahan evaluasi mutu layanan internal.',
        dokumenPersyaratan: 'Dokumen Standar Pelayanan Lengkap, Laporan SKM, Dokumentasi Publikasi',
      },
      {
        tingkat: 4,
        kualifikasi: 'Dilakukan pengujian mutu berkala dan tindak lanjut keluhan terstandar',
        indikator: 'Terdapat audit mutu internal/eksternal serta pengelolaan pengaduan masyarakat yang ditindaklanjuti tuntas.',
        penjelasan: 'Temuan ketidaksesuaian mutu ditindaklanjuti dengan perbaikan prosedur dan diverifikasi ulang.',
        dokumenPersyaratan: 'Laporan Audit/Pengujian Mutu Layanan, Rekap Pengaduan & Tindak Lanjut, SKM',
      },
      {
        tingkat: 5,
        kualifikasi: 'Penjaminan mutu berkelanjutan dengan sertifikasi/sistem mutu terintegrasi',
        indikator: 'Sistem penjaminan mutu terotomatisasi dan memenuhi standar mutu nasional/internasional (misal ISO/ZI).',
        penjelasan: 'Evaluasi mutu dan umpan balik pengguna layanan terintegrasi digital untuk perbaikan berkesinambungan.',
        dokumenPersyaratan: 'Sertifikat Mutu/ISO/Hasil Evaluasi Pelayanan Publik, Sistem Pengaduan Digital',
      },
    ],
  },
  {
    nomorVariabel: 4,
    namaVariabel: 'Standar Operasional Prosedur (SOP) Pelayanan Perangkat Daerah',
    deskripsi:
      'Mengukur ketersediaan, kepatuhan implementasi, evaluasi berkala, serta pemutakhiran SOP Administrasi Pemerintahan pada seluruh proses kerja.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'SOP belum tersedia atau tidak digunakan dalam pelaksanaan tugas',
        indikator: 'Proses kerja berjalan tanpa pedoman SOP yang disahkan.',
        penjelasan: 'Pegawai melaksanakan tugas berdasarkan arahan lisan atau kebiasaan terdahulu.',
        dokumenPersyaratan: 'Daftar inventaris proses bisnis awal',
      },
      {
        tingkat: 2,
        kualifikasi: 'SOP tersedia untuk sebagian proses kerja utama',
        indikator: 'Telah disusun dokumen SOP pada layanan/proses inti namun belum mencakup seluruh tugas fungsi.',
        penjelasan: 'SOP sudah disahkan kepala PD tetapi sosialisasi dan penerapannya belum merata.',
        dokumenPersyaratan: 'SK Penetapan SOP, Dokumen SOP sebagian proses kerja',
      },
      {
        tingkat: 3,
        kualifikasi: 'SOP tersedia lengkap sesuai peta proses bisnis dan diterapkan konsisten',
        indikator: 'Seluruh proses kerja utama dan penunjang memiliki SOP sesuai format peraturan perundangan.',
        penjelasan: 'SOP disosialisasikan dan mudah diakses oleh pelaksana sebagai acuan kerja harian.',
        dokumenPersyaratan: 'Peta Proses Bisnis, Kumpulan Dokumen SOP Lengkap, Dokumentasi Sosialisasi',
      },
      {
        tingkat: 4,
        kualifikasi: 'SOP dievaluasi dan direvisi secara berkala berdasarkan hasil monitoring',
        indikator: 'Terdapat mekanisme reviu tahunan SOP untuk menilai kesesuaian waktu, alur, dan regulasi terbaru.',
        penjelasan: 'Revisi SOP terdokumentasi dan diuji keterterapannya pada unit pelaksana.',
        dokumenPersyaratan: 'Laporan Monitoring & Evaluasi SOP, Berita Acara Revisi SOP, Dokumen SOP Terbaru',
      },
      {
        tingkat: 5,
        kualifikasi: 'SOP terdigitalisasi dan terintegrasi dalam alur kerja elektronik',
        indikator: 'SOP tertanam langsung dalam sistem informasi layanan/administrasi sehingga kepatuhan terpantau otomatis.',
        penjelasan: 'Pelacakan waktu penyelesaian (SLA) per tahapan SOP tercatat secara elektronik.',
        dokumenPersyaratan: 'Manual/Log Sistem Alur Kerja Elektronik (E-SOP/Workflow), Laporan SLA Digital',
      },
    ],
  },
  {
    nomorVariabel: 5,
    namaVariabel: 'Pendidikan dan Pelatihan Aparatur',
    deskripsi:
      'Mengukur sistematisasi analisis kebutuhan diklat (AKD), pemenuhan hak pengembangan kompetensi ASN (minimal 20 JP), dan evaluasi dampak diklat.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Keikutsertaan diklat bersifat pasif atau penugasan mendadak',
        indikator: 'Belum ada pemetaan kebutuhan kompetensi maupun rencana pengembangan pegawai.',
        penjelasan: 'Pegawai mengikuti diklat hanya saat ada undangan dari instansi pembina tanpa perencanaan.',
        dokumenPersyaratan: 'Surat Tugas Mengikuti Diklat',
      },
      {
        tingkat: 2,
        kualifikasi: 'Terdapat inventarisasi usulan diklat tahunan pegawai',
        indikator: 'Perangkat daerah menghimpun daftar usulan diklat pegawai setiap tahun.',
        penjelasan: 'Usulan belum sepenuhnya diselaraskan dengan analisis kesenjangan kompetensi jabatan.',
        dokumenPersyaratan: 'Daftar Usulan Kebutuhan Diklat Pegawai, Rekap Sertifikat Diklat',
      },
      {
        tingkat: 3,
        kualifikasi: 'Rencana kebutuhan diklat disusun berbasis analisis kesenjangan kompetensi',
        indikator: 'Tersedia dokumen Analisis Kebutuhan Diklat (AKD) / Human Capital Development Plan.',
        penjelasan: 'Penugasan diklat mengacu pada kesenjangan antara standar kompetensi jabatan dan kompetensi aktual.',
        dokumenPersyaratan: 'Dokumen AKD/HCDP PD, Rencana Pengembangan Kompetensi Tahunan',
      },
      {
        tingkat: 4,
        kualifikasi: 'Pelaksanaan diklat dimonitor dan dievaluasi dampaknya terhadap kinerja',
        indikator: 'Dilakukan evaluasi pasca-diklat untuk mengukur peningkatan kinerja pegawai dan unit kerja.',
        penjelasan: 'Mayoritas ASN memenuhi target pengembangan kompetensi tahunan dengan dampak terukur.',
        dokumenPersyaratan: 'Laporan Evaluasi Pasca-Diklat, Rekap Jam Pelajaran (JP) ASN, Rencana Aksi Alumni Diklat',
      },
      {
        tingkat: 5,
        kualifikasi: 'Sistem pengembangan kompetensi terintegrasi dengan manajemen talenta dan kinerja',
        indikator: 'Pemenuhan kompetensi berbasis Corporate University / sistem kepegawaian digital terintegrasi.',
        penjelasan: 'Hasil evaluasi diklat langsung terhubung dengan pemetaan talenta, pola karier, dan peningkatan kinerja organisasi.',
        dokumenPersyaratan: 'Dashboard Kompetensi Pegawai, Dokumen Manajemen Talenta, Laporan Dampak Organisasi',
      },
    ],
  },
  {
    nomorVariabel: 6,
    namaVariabel: 'Analisis Kebijakan dan Pemecahan Masalah Tugas Perangkat Daerah',
    deskripsi:
      'Mengukur kualitas perumusan kebijakan berbasis bukti (evidence-based), keterlibatan pemangku kepentingan/konsultasi publik, dan evaluasi dampak kebijakan.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Pemecahan masalah dan kebijakan disusun tanpa kajian formal',
        indikator: 'Keputusan strategis diambil berdasarkan pertimbangan praktis tanpa telaahan tertulis terstruktur.',
        penjelasan: 'Belum terdapat dokumen analisis kebijakan atau naskah urgensi sebelum kebijakan ditetapkan.',
        dokumenPersyaratan: 'Nota dinas atau surat keputusan kebijakan',
      },
      {
        tingkat: 2,
        kualifikasi: 'Terdapat telaahan staf sederhana atas permasalahan tugas pokok',
        indikator: 'Permasalahan utama dianalisis secara deskriptif melalui telaahan staf internal.',
        penjelasan: 'Analisis masih terbatas pada data internal dan belum membandingkan opsi kebijakan.',
        dokumenPersyaratan: 'Dokumen Telaahan Staf, Risalah Rapat Internal',
      },
      {
        tingkat: 3,
        kualifikasi: 'Analisis kebijakan menggunakan data valid dan menyajikan alternatif solusi',
        indikator: 'Setiap kebijakan strategis dilengkapi Policy Brief / kajian akademis yang membandingkan opsi solusi.',
        penjelasan: 'Perumusan masalah menggunakan data empiris yang akurat dan dapat dipertanggungjawabkan.',
        dokumenPersyaratan: 'Dokumen Policy Brief / Naskah Kajian Kebijakan, Data Pendukung Empiris',
      },
      {
        tingkat: 4,
        kualifikasi: 'Perumusan kebijakan melibatkan konsultasi publik dan diuji dampaknya',
        indikator: 'Dilaksanakan forum konsultasi publik/FGD bersama pemangku kepentingan sebelum kebijakan ditetapkan.',
        penjelasan: 'Masukan masyarakat, akademisi, dan lintas sektor terdokumentasi dalam penyempurnaan kebijakan.',
        dokumenPersyaratan: 'Berita Acara Konsultasi Publik/FGD, Notulensi Masukan Stakeholder, Dokumen Analisis Kebijakan',
      },
      {
        tingkat: 5,
        kualifikasi: 'Siklus kebijakan dievaluasi dampaknya secara berkelanjutan berbasis sistem data',
        indikator: 'Kebijakan dipantau dampaknya pasca-implementasi (Regulatory Impact Analysis) melalui sistem analitik data.',
        penjelasan: 'Hasil evaluasi dampak otomatis menjadi dasar penyempurnaan atau pencabutan kebijakan pada periode berikutnya.',
        dokumenPersyaratan: 'Laporan Evaluasi Dampak Kebijakan (RIA), Repositori Kajian Digital, Rekomendasi Kebijakan',
      },
    ],
  },
  {
    nomorVariabel: 7,
    namaVariabel: 'Manajemen Sumber Daya Peralatan dan Perlengkapan Kerja yang Terukur',
    deskripsi:
      'Mengukur ketertiban pengelolaan sarana prasarana berdasarkan Standar Analisis Biaya (SAB), standar kebutuhan kerja, pemeliharaan, dan optimalisasi aset.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Pengadaan peralatan belum didasarkan pada standar kebutuhan terukur',
        indikator: 'Kebutuhan perlengkapan kerja diusulkan tanpa standar beban kerja atau analisis aset eksisting.',
        penjelasan: 'Belum terdapat pemetaan rasio ketersediaan peralatan terhadap jumlah pegawai dan tugas.',
        dokumenPersyaratan: 'Daftar Inventaris Barang (KIB/KIR) dasar',
      },
      {
        tingkat: 2,
        kualifikasi: 'Terdapat rencana kebutuhan barang milik daerah sesuai format administratif',
        indikator: 'Penyusunan RKBMD dilakukan rutin dengan mencatat kondisi fisik aset.',
        penjelasan: 'Analisis kelayakan masih bersifat administratif dan belum mengacu pada Standar Analisis Biaya (SAB).',
        dokumenPersyaratan: 'Dokumen RKBMD/RKPBMD, Laporan Kondisi Barang',
      },
      {
        tingkat: 3,
        kualifikasi: 'Kebutuhan dan pemeliharaan peralatan dihitung berdasarkan standar kebutuhan dan SAB',
        indikator: 'Pengadaan dan pemeliharaan peralatan mengacu pada Standar Satuan Harga dan Standar Analisis Biaya.',
        penjelasan: 'Terdapat jadwal pemeliharaan berkala guna menjaga usia pakai dan kesiapan operasional peralatan.',
        dokumenPersyaratan: 'Dokumen Standar Analisis Biaya (SAB), Jadwal Pemeliharaan Aset, RKBMD Terukur',
      },
      {
        tingkat: 4,
        kualifikasi: 'Dilakukan uji coba standar dan evaluasi utilisasi/efisiensi peralatan',
        indikator: 'Tingkat pemanfaatan peralatan diukur dan dievaluasi efektivitasnya terhadap produktivitas unit kerja.',
        penjelasan: 'Hasil evaluasi utilisasi menjadi dasar redistribusi atau penghapusan aset tidak produktif.',
        dokumenPersyaratan: 'Laporan Uji Coba Standar Kebutuhan, Laporan Monev Utilisasi & Efisiensi Peralatan',
      },
      {
        tingkat: 5,
        kualifikasi: 'Manajemen peralatan dan perlengkapan terintegrasi digital secara siklus penuh',
        indikator: 'Pengelolaan mulai dari perencanaan, pelacakan aset, pemeliharaan hingga penghapusan terkelola dalam sistem informasi aset terpadu.',
        penjelasan: 'Data pemanfaatan aset real-time terhubung dengan penganggaran sehingga efisiensi belanja modal optimal.',
        dokumenPersyaratan: 'Laporan Sistem Informasi Manajemen Aset (SIMDA/E-Aset), Analisis Efisiensi Siklus Aset',
      },
    ],
  },
  {
    nomorVariabel: 8,
    namaVariabel: 'Manajemen Risiko Pelaksanaan Tugas Aparatur',
    deskripsi:
      'Mengukur penerapan Sistem Pengendalian Intern Pemerintah (SPIP) melalui identifikasi risiko, analisis peta risiko, mitigasi, dan evaluasi efektivitas pengendalian.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Belum terdapat identifikasi maupun pengelolaan risiko tugas secara formal',
        indikator: 'Risiko pelaksanaan tugas ditangani secara reaktif setelah kejadian merugikan muncul.',
        penjelasan: 'Perangkat daerah belum memiliki daftar risiko maupun tim pengendalian intern aktif.',
        dokumenPersyaratan: 'SK Tim/Satgas Pengendalian Intern (jika ada)',
      },
      {
        tingkat: 2,
        kualifikasi: 'Risiko tugas utama mulai diidentifikasi namun belum dianalisis terukur',
        indikator: 'Terdapat daftar potensi kendala kegiatan, namun belum dinilai probabilitas dan dampaknya.',
        penjelasan: 'Identifikasi risiko masih dilakukan parsial pada kegiatan tertentu saja.',
        dokumenPersyaratan: 'Daftar Identifikasi Potensi Risiko Kegiatan',
      },
      {
        tingkat: 3,
        kualifikasi: 'Tersedia dokumen analisis risiko (register & peta risiko) serta rencana mitigasi',
        indikator: 'Seluruh sasaran strategis memiliki Register Risiko, skor tingkat risiko, dan Rencana Tindak Pengendalian (RTP).',
        penjelasan: 'Penetapan pemilik risiko dan langkah mitigasi terdokumentasi sesuai pedoman SPIP.',
        dokumenPersyaratan: 'Dokumen Register Risiko, Peta Risiko, Rencana Tindak Pengendalian (RTP)',
      },
      {
        tingkat: 4,
        kualifikasi: 'Mitigasi risiko dilaksanakan konsisten dan dievaluasi efektivitas penurunannya',
        indikator: 'Pemantauan pelaksanaan RTP dilakukan berkala untuk memastikan penurunan skor risiko residual.',
        penjelasan: 'Hasil evaluasi manajemen risiko dibahas dalam rapat pimpinan dan dilaporkan kepada Inspektorat.',
        dokumenPersyaratan: 'Laporan Pemantauan & Evaluasi Manajemen Risiko, Perbandingan Skor Risiko Inheren vs Residual',
      },
      {
        tingkat: 5,
        kualifikasi: 'Budaya sadar risiko tertanam dan terintegrasi dalam sistem pengendalian digital',
        indikator: 'Manajemen risiko terhubung langsung dengan perencanaan, penganggaran, dan peringatan dini berbasis TI.',
        penjelasan: 'Seluruh aparatur memahami mitigasi risiko pada tugas masing-masing serta didukung sistem pelaporan risiko terpadu.',
        dokumenPersyaratan: 'Dashboard Manajemen Risiko/SPIP Digital, Laporan Maturitas SPIP PD',
      },
    ],
  },
  {
    nomorVariabel: 9,
    namaVariabel: 'Pengukuran Kinerja Perangkat Daerah dan Aparatur',
    deskripsi:
      'Mengukur keselarasan indikator kinerja individu (IKI) dengan Perjanjian Kinerja PD, validitas pengukuran SAKIP, serta pemanfaatan hasil ukur bagi pembinaan.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Pengukuran kinerja hanya bersifat pemenuhan administratif tahunan',
        indikator: 'Indikator kinerja belum terukur secara kuantitatif dan belum berjenjang hingga tingkat individu.',
        penjelasan: 'Penilaian kinerja pegawai belum dikaitkan secara jelas dengan target kinerja organisasi.',
        dokumenPersyaratan: 'Laporan Kinerja tahunan dasar / SKP dasar',
      },
      {
        tingkat: 2,
        kualifikasi: 'Tersedia Perjanjian Kinerja dan SKP namun penjenjangan belum selaras penuh',
        indikator: 'Perjanjian Kinerja pimpinan dan SKP pegawai disusun, tetapi cascading indikator masih lemah.',
        penjelasan: 'Pengukuran baru berfokus pada serapan anggaran dan output kegiatan.',
        dokumenPersyaratan: 'Dokumen Perjanjian Kinerja (PK), Renja, Rekap SKP',
      },
      {
        tingkat: 3,
        kualifikasi: 'Indikator kinerja berjenjang (cascading) jelas dari Renstra hingga IKI pegawai',
        indikator: 'Terdapat pohon kinerja dan cascading indikator outcome-output yang jelas dan terukur.',
        penjelasan: 'Pengukuran kinerja dilakukan berkala (triwulanan/tahunan) dalam sistem akuntabilitas kinerja.',
        dokumenPersyaratan: 'Pohon Kinerja, Perjanjian Kinerja, Renstra/Renja, Laporan Kinerja (LKjIP)',
      },
      {
        tingkat: 4,
        kualifikasi: 'Hasil pengukuran kinerja dievaluasi dan menjadi dasar pemberian reward/pembinaan',
        indikator: 'Capaian kinerja individu dan unit memengaruhi tunjangan kinerja, penghargaan, serta perbaikan program.',
        penjelasan: 'Terdapat evaluasi berkala atas validitas data kinerja dan tindak lanjut peningkatan capaian.',
        dokumenPersyaratan: 'Laporan Evaluasi Kinerja Berkala, Bukti Tindak Lanjut Evaluasi SAKIP, Keterkaitan TPP/Kinerja',
      },
      {
        tingkat: 5,
        kualifikasi: 'Pengukuran kinerja real-time berbasis aplikasi e-Kinerja dan analitik capaian',
        indikator: 'Seluruh pengukuran kinerja organisasi dan aparatur terotomatisasi pada sistem e-SAKIP dan e-Kinerja terpadu.',
        penjelasan: 'Pimpinan dapat memantau kontribusi setiap aparatur terhadap target IKU organisasi secara aktual.',
        dokumenPersyaratan: 'Laporan Sistem E-SAKIP & E-Kinerja, Hasil Evaluasi SAKIP Kategori Sangat Baik/Memuaskan',
      },
    ],
  },
  {
    nomorVariabel: 10,
    namaVariabel: 'Pengembangan Inovasi Layanan Perangkat Daerah',
    deskripsi:
      'Mengukur inisiatif penciptaan gagasan baru, uji coba/prototipe, pelembagaan inovasi layanan, dan replikasi atau dampaknya bagi masyarakat.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Belum terdapat inisiatif inovasi layanan yang terdokumentasi',
        indikator: 'Pelayanan berjalan secara konvensional tanpa terobosan penyederhanaan proses atau metode baru.',
        penjelasan: 'Belum ada proposal maupun program uji coba inovasi di lingkungan perangkat daerah.',
        dokumenPersyaratan: 'Profil layanan eksisting PD',
      },
      {
        tingkat: 2,
        kualifikasi: 'Terdapat gagasan atau proposal inovasi layanan yang mulai dirancang',
        indikator: 'Pegawai atau tim telah menyusun proposal ide inovasi untuk memperbaiki layanan tertentu.',
        penjelasan: 'Inovasi masih pada tahap rancangan konsep dan belum diuji coba di lapangan.',
        dokumenPersyaratan: 'Proposal Inovasi Layanan, SK Tim Inovasi',
      },
      {
        tingkat: 3,
        kualifikasi: 'Inovasi telah dikembangkan dan melalui tahap uji coba (piloting)',
        indikator: 'Inovasi layanan diuji coba secara terbatas dengan dokumentasi hasil uji coba dan penyempurnaan.',
        penjelasan: 'Terdapat bukti percepatan waktu, efisiensi biaya, atau kemudahan akses layanan pada tahap uji coba.',
        dokumenPersyaratan: 'Dokumen Pengembangan Inovasi, Laporan Hasil Uji Coba, Dokumentasi Implementasi',
      },
      {
        tingkat: 4,
        kualifikasi: 'Inovasi diterapkan penuh, dilembagakan, dan dievaluasi kemanfaatannya',
        indikator: 'Inovasi telah ditetapkan secara resmi, memiliki anggaran/SOP operasional, dan terbukti meningkatkan kepuasan pengguna.',
        penjelasan: 'Dampak inovasi terukur melalui perbandingan sebelum dan sesudah penerapan.',
        dokumenPersyaratan: 'SK Penerapan Inovasi, Laporan Evaluasi Dampak Inovasi, Publikasi/Partisipasi Kompetisi Inovasi',
      },
      {
        tingkat: 5,
        kualifikasi: 'Inovasi berkelanjutan, berbasis digital terintegrasi, dan direplikasi lintas unit/daerah',
        indikator: 'Ekosistem inovasi berjalan terus-menerus serta inovasi unggulan menjadi rujukan/replikasi instansi lain.',
        penjelasan: 'Inovasi mendapat pengakuan tingkat provinsi/nasional dan terus dimutakhirkan.',
        dokumenPersyaratan: 'Bukti Replikasi/Penghargaan Inovasi Daerah, Dokumentasi Pemutakhiran Sistem Inovasi',
      },
    ],
  },
  {
    nomorVariabel: 11,
    namaVariabel: 'Budaya Organisasi Perangkat Daerah',
    deskripsi:
      'Mengukur internalisasi nilai dasar ASN BerAKHLAK dan budaya kerja pemerintahan daerah ke dalam perilaku kerja, keteladanan pimpinan, dan iklim organisasi.',
    indikatorList: [
      {
        tingkat: 1,
        kualifikasi: 'Nilai budaya kerja belum dirumuskan atau disosialisasikan secara sistematis',
        indikator: 'Belum ada program internalisasi budaya kerja yang terstruktur di perangkat daerah.',
        penjelasan: 'Etos kerja berjalan individual tanpa panduan nilai bersama yang dievaluasi.',
        dokumenPersyaratan: 'Tata tertib atau kode etik pegawai umum',
      },
      {
        tingkat: 2,
        kualifikasi: 'Nilai budaya kerja telah ditetapkan dan mulai disosialisasikan',
        indikator: 'Terdapat penetapan nilai budaya organisasi (BerAKHLAK) dan media sosialisasi internal.',
        penjelasan: 'Internalisasi masih terbatas pada pemasangan poster, apel, atau sosialisasi awal.',
        dokumenPersyaratan: 'SK Tim Budaya Kerja / Agen Perubahan, Dokumentasi Sosialisasi',
      },
      {
        tingkat: 3,
        kualifikasi: 'Budaya organisasi diimplementasikan melalui program kerja agen perubahan',
        indikator: 'Agen perubahan aktif melaksanakan rencana aksi pembudayaan nilai kerja pada unit-unit layanan.',
        penjelasan: 'Perilaku kerja kolaboratif, disiplin, dan orientasi pelayanan mulai teramati rutin.',
        dokumenPersyaratan: 'Dokumen Rencana Aksi Budaya Kerja, Laporan Kegiatan Agen Perubahan, Absensi/Disiplin',
      },
      {
        tingkat: 4,
        kualifikasi: 'Pelaksanaan budaya organisasi diukur dan dievaluasi secara berkala',
        indikator: 'Dilaksanakan survei internalisasi budaya kerja dan evaluasi kepatuhan perilaku aparatur.',
        penjelasan: 'Hasil survei budaya organisasi ditindaklanjuti untuk memperkuat keteladanan dan iklim kerja.',
        dokumenPersyaratan: 'Laporan Survei & Evaluasi Pelaksanaan Budaya Kerja, Rekap Pembinaan Pegawai',
      },
      {
        tingkat: 5,
        kualifikasi: 'Budaya organisasi menjadi identitas kolektif yang mendorong kinerja unggul',
        indikator: 'Nilai budaya kerja terinternalisasi menyeluruh, terukur indeks budayanya tinggi, dan berdampak pada integritas layanan.',
        penjelasan: 'Kinerja tinggi, integritas zona bebas korupsi, serta kolaborasi lintas unit menjadi praktik baku sehari-hari.',
        dokumenPersyaratan: 'Hasil Indeks Budaya Organisasi/BerAKHLAK, Piagam Integritas/ZI, Laporan Evaluasi Berkelanjutan',
      },
    ],
  },
];

export const DEFAULT_CLASSIFICATION_CONFIG = [
  { key: 'Sangat Rendah', min: 11, max: 19, color: '#dc2626' },
  { key: 'Rendah', min: 20, max: 28, color: '#ea580c' },
  { key: 'Sedang', min: 29, max: 37, color: '#d97706' },
  { key: 'Tinggi', min: 38, max: 46, color: '#2563eb' },
  { key: 'Sangat Tinggi', min: 47, max: 55, color: '#16a34a' },
];

export const RECOMMENDATIONS_BY_LEVEL: Record<number, string> = {
  1: 'Penyusunan kebijakan dan dokumen dasar',
  2: 'Standardisasi mekanisme dan prosedur',
  3: 'Penguatan evaluasi dan penerapan metode',
  4: 'Penguatan tindak lanjut dan pengendalian',
  5: 'Penguatan inovasi, integrasi dan keberlanjutan',
};

let seedPromise: Promise<void> | null = null;

export async function ensureSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      throw err;
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  // 1. Seed 27 Perangkat Daerah
  const existingPds = await db.select().from(perangkatDaerah);
  const pdMap = new Map<string, number>();
  for (const pd of existingPds) {
    pdMap.set(pd.kodePd, pd.id);
  }

  for (const pdItem of OFFICIAL_27_PD) {
    if (!pdMap.has(pdItem.kodePd)) {
      const [inserted] = await db
        .insert(perangkatDaerah)
        .values({
          kodePd: pdItem.kodePd,
          namaPd: pdItem.namaPd,
          status: 'aktif',
        })
        .onConflictDoNothing()
        .returning();
      if (inserted) {
        pdMap.set(inserted.kodePd, inserted.id);
      }
    }
  }

  // Refresh pdMap in case of concurrent init
  if (pdMap.size < 27) {
    const allPds = await db.select().from(perangkatDaerah);
    for (const p of allPds) pdMap.set(p.kodePd, p.id);
  }

  // 2. Seed Admin Biro Organisasi profile (linked to kelembagaan.provgtlo@gmail.com)
  const adminExisting = await db
    .select()
    .from(profiles)
    .where(eq(profiles.username, 'admin'));

  if (adminExisting.length === 0) {
    await db
      .insert(profiles)
      .values({
        username: 'admin',
        fullName: 'Administrator Biro Organisasi',
        email: 'kelembagaan.provgtlo@gmail.com',
        role: 'admin',
        pdId: null,
        isActive: true,
      })
      .onConflictDoNothing();
  }

  // 3. Seed 27 PD Operator profiles (pd01 .. pd27)
  const existingProfiles = await db.select({ username: profiles.username }).from(profiles);
  const profileSet = new Set(existingProfiles.map((p) => p.username));

  for (let i = 0; i < OFFICIAL_27_PD.length; i++) {
    const pdItem = OFFICIAL_27_PD[i];
    const pdId = pdMap.get(pdItem.kodePd);
    const username = `pd${String(i + 1).padStart(2, '0')}`;
    if (pdId && !profileSet.has(username)) {
      await db
        .insert(profiles)
        .values({
          username,
          fullName: `Operator ${pdItem.namaPd}`,
          email: `${username}@gorontaloprov.go.id`,
          role: 'operator',
          pdId,
          isActive: true,
        })
        .onConflictDoNothing();
    }
  }

  // 4. Seed 11 Variabel & 55 Indikator
  const existingVars = await db.select().from(variabelPenilaian);
  const varMap = new Map<number, number>();
  for (const v of existingVars) {
    varMap.set(v.nomorVariabel, v.id);
  }

  for (const vSeed of VARIABEL_11_SEED) {
    let varId = varMap.get(vSeed.nomorVariabel);
    if (!varId) {
      const [insertedVar] = await db
        .insert(variabelPenilaian)
        .values({
          nomorVariabel: vSeed.nomorVariabel,
          namaVariabel: vSeed.namaVariabel,
          deskripsi: vSeed.deskripsi,
          urutan: vSeed.nomorVariabel,
        })
        .onConflictDoNothing()
        .returning();
      if (insertedVar) {
        varId = insertedVar.id;
        varMap.set(vSeed.nomorVariabel, varId);
      } else {
        const [found] = await db
          .select()
          .from(variabelPenilaian)
          .where(eq(variabelPenilaian.nomorVariabel, vSeed.nomorVariabel));
        if (found) varId = found.id;
      }
    }

    if (varId) {
      for (const ind of vSeed.indikatorList) {
        await db
          .insert(indikatorKematangan)
          .values({
            variabelId: varId,
            tingkat: ind.tingkat,
            kualifikasi: ind.kualifikasi,
            indikator: ind.indikator,
            penjelasan: ind.penjelasan,
            dokumenPersyaratan: ind.dokumenPersyaratan,
          })
          .onConflictDoNothing();
      }
    }
  }

  // 5. Seed active Periode Penilaian if empty
  const existingPeriodes = await db.select({ count: sql<number>`count(*)::int` }).from(periodePenilaian);
  if ((existingPeriodes[0]?.count ?? 0) === 0) {
    await db.insert(periodePenilaian).values({
      namaPeriode: 'Penilaian Kematangan Organisasi Tahun 2026',
      tahun: 2026,
      tanggalMulai: '2026-01-15',
      tanggalAkhir: '2026-12-31',
      status: 'aktif',
    });
  }

  // 6. Seed default classification thresholds
  const existingConfig = await db
    .select()
    .from(pengaturanAplikasi)
    .where(eq(pengaturanAplikasi.key, 'klasifikasi_skor'));

  if (existingConfig.length === 0) {
    await db
      .insert(pengaturanAplikasi)
      .values({
        key: 'klasifikasi_skor',
        value: JSON.stringify(DEFAULT_CLASSIFICATION_CONFIG),
      })
      .onConflictDoNothing();
  }
}
