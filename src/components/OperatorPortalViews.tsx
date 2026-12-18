import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { Download, FileSpreadsheet, FileText, Save } from 'lucide-react';
import { apiPost, apiPut } from '../lib/apiClient.ts';
import {
  exportSinglePdExcel,
  exportSinglePdPdf,
  exportWordReport,
} from '../lib/exporters.ts';
import type {
  AssessmentBundleItem,
  BuktiDukungItem,
  HasilPenilaianItem,
  PerangkatDaerahItem,
  PeriodeItem,
  UserProfile,
} from '../types/simkopd.ts';
import { ROMAN_LEVELS } from '../types/simkopd.ts';

interface OperatorPortalViewsProps {
  section: 'dashboard' | 'identitas' | 'hasil' | 'catatan' | 'laporan' | 'profil';
  user: UserProfile;
  pd: PerangkatDaerahItem | undefined;
  periode: PeriodeItem | undefined;
  items: AssessmentBundleItem[];
  hasil: HasilPenilaianItem | undefined;
  onRefresh: () => Promise<void>;
  onNavigate: (menu: string) => void;
}

export function OperatorPortalViews({
  section,
  user,
  pd,
  periode,
  items,
  hasil,
  onRefresh,
  onNavigate,
}: OperatorPortalViewsProps) {
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Identity form state
  const [identitas, setIdentitas] = useState({
    kepalaPd: pd?.kepalaPd ?? '',
    nipKepalaPd: pd?.nipKepalaPd ?? '',
    namaOperator: pd?.namaOperator ?? '',
    email: pd?.email ?? '',
    telepon: pd?.telepon ?? '',
    alamat: pd?.alamat ?? '',
  });

  // Password change state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');

  if (section === 'dashboard') {
    const filledCount = items.filter((i) => i.penilaian?.tingkatKematangan).length;
    const verifiedCount = items.filter(
      (i) => i.penilaian?.statusVerifikasi === 'terverifikasi',
    ).length;
    const returnedCount = items.filter(
      (i) =>
        i.penilaian?.statusVerifikasi === 'dikembalikan' ||
        i.penilaian?.statusVerifikasi === 'tidak_memenuhi' ||
        i.penilaian?.statusVerifikasi === 'menunggu_dokumen',
    ).length;
    const progress = Math.round((filledCount / 11) * 100);

    const chartData = items.map((i) => ({
      kode: `V${i.variabel.nomorVariabel}`,
      nama: i.variabel.namaVariabel,
      tingkatMandiri: i.penilaian?.tingkatKematangan ?? 0,
      skorResmi: i.penilaian?.statusVerifikasi === 'terverifikasi' ? i.penilaian.skor : 0,
    }));

    return (
      <div className="space-y-6">
        <div className="bg-[#0B2545] text-white rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs text-[#E2B842] font-medium">
              {pd?.kodePd ?? 'PD'} · {periode?.namaPeriode ?? 'Periode Aktif'}
            </p>
            <h2 className="text-xl font-bold mt-1">{pd?.namaPd ?? user.fullName}</h2>
            <p className="text-xs text-slate-300 mt-1">
              Kepala PD: {pd?.kepalaPd || 'Belum diisi'} · Operator: {pd?.namaOperator || user.fullName}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('penilaian')}
            className="px-4 py-2.5 bg-[#E2B842] hover:bg-[#d4aa34] text-[#0B2545] text-xs font-bold rounded-lg whitespace-nowrap"
          >
            Lanjutkan Pengisian 11 Variabel
          </button>
        </div>

        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Progres Pengisian</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">{progress}%</p>
            <p className="text-xs text-slate-500 mt-1 tabular-nums">{filledCount}/11 variabel terisi</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Skor Sementara</p>
            <p className="text-2xl font-bold text-blue-700 tabular-nums mt-1">
              {hasil?.skorSementara ?? 0} / 55
            </p>
            <p className="text-xs text-slate-500 mt-1">Belum termasuk validasi akhir</p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Skor Resmi & Kategori</p>
            <p className="text-2xl font-bold text-slate-900 tabular-nums mt-1">
              {hasil?.statusFinal === 'selesai' ? hasil.skorTotal : '-'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {hasil?.statusFinal === 'selesai'
                ? hasil.kategoriSkor
                : `${verifiedCount}/11 terverifikasi`}
            </p>
          </div>
          <div className="bg-white border border-slate-200 rounded-lg p-4">
            <p className="text-xs text-slate-500">Level Staging Area</p>
            <p className="text-2xl font-bold text-[#0B2545] tabular-nums mt-1">
              {hasil?.statusFinal === 'selesai' && hasil.levelStaging > 0
                ? `Tingkat ${ROMAN_LEVELS[hasil.levelStaging]}`
                : '-'}
            </p>
            <p className="text-xs text-slate-500 mt-1">
              {returnedCount > 0 ? `${returnedCount} variabel perlu perbaikan` : 'Nilai terendah 11 variabel'}
            </p>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-bold text-slate-900 mb-4">
            Grafik Capaian Tingkat Kematangan 11 Variabel
          </h3>
          <div className="h-72">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="kode" tick={{ fontSize: 11 }} />
                <YAxis domain={[0, 5]} ticks={[0, 1, 2, 3, 4, 5]} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="tingkatMandiri" name="Tingkat Mandiri" fill="#93c5fd" radius={[4, 4, 0, 0]} />
                <Bar dataKey="skorResmi" name="Skor Terverifikasi" fill="#0B2545" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'identitas') {
    const handleSaveIdentity = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!pd) return;
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await apiPut(`/api/pd/${pd.id}`, identitas);
        setNotice('Identitas Perangkat Daerah berhasil diperbarui.');
        await onRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui identitas.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <form
        onSubmit={handleSaveIdentity}
        className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl space-y-4"
      >
        <div>
          <h3 className="text-base font-bold text-slate-900">
            Identitas Perangkat Daerah: {pd?.namaPd}
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Data ini tercantum pada kop laporan dan berita acara hasil penilaian.
          </p>
        </div>

        {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800">{notice}</div>}
        {error && <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">{error}</div>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Nama Kepala PD</label>
            <input
              type="text"
              value={identitas.kepalaPd}
              onChange={(e) => setIdentitas({ ...identitas, kepalaPd: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">NIP Kepala PD</label>
            <input
              type="text"
              value={identitas.nipKepalaPd}
              onChange={(e) => setIdentitas({ ...identitas, nipKepalaPd: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Nama Operator Pengisian
            </label>
            <input
              type="text"
              value={identitas.namaOperator}
              onChange={(e) => setIdentitas({ ...identitas, namaOperator: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Email Resmi</label>
            <input
              type="email"
              value={identitas.email}
              onChange={(e) => setIdentitas({ ...identitas, email: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">No. Telepon</label>
            <input
              type="text"
              value={identitas.telepon}
              onChange={(e) => setIdentitas({ ...identitas, telepon: e.target.value })}
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
        </div>
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Alamat Kantor</label>
          <textarea
            rows={2}
            value={identitas.alamat}
            onChange={(e) => setIdentitas({ ...identitas, alamat: e.target.value })}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>

        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
        >
          <Save className="w-4 h-4" />
          <span>Simpan Identitas PD</span>
        </button>
      </form>
    );
  }

  if (section === 'hasil' || section === 'catatan') {
    const filteredItems =
      section === 'catatan'
        ? items.filter((i) => i.penilaian?.catatanVerifikator)
        : items;

    return (
      <div className="space-y-5">
        {section === 'hasil' && (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">1. Kategori Berdasarkan Akumulasi Skor</p>
              <p className="text-2xl font-bold text-slate-900 mt-1 tabular-nums">
                {hasil?.statusFinal === 'selesai'
                  ? `${hasil.skorTotal} / 55 — ${hasil.kategoriSkor}`
                  : `Sementara: ${hasil?.skorSementara ?? 0} / 55 (Belum Diverifikasi Penuh)`}
              </p>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg p-5">
              <p className="text-xs text-slate-500">
                2. Level Kematangan Organisasi (Staging Area — Nilai Terendah 11 Variabel)
              </p>
              <p className="text-2xl font-bold text-[#0B2545] mt-1 tabular-nums">
                {hasil?.statusFinal === 'selesai' && hasil.levelStaging > 0
                  ? `Tingkat ${ROMAN_LEVELS[hasil.levelStaging]}`
                  : 'Menunggu Verifikasi 11 Variabel'}
              </p>
            </div>
          </div>
        )}

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              {section === 'catatan'
                ? 'Catatan Verifikasi dari Biro Organisasi'
                : 'Rincian Skor & Status Verifikasi 11 Variabel'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-2.5 px-4">No</th>
                  <th className="py-2.5 px-4">Variabel</th>
                  <th className="py-2.5 px-4">Tingkat Dipilih</th>
                  <th className="py-2.5 px-4 text-right">Skor Resmi</th>
                  <th className="py-2.5 px-4">Status Verifikasi</th>
                  <th className="py-2.5 px-4">Catatan Verifikator</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredItems.map((item) => (
                  <tr key={item.variabel.id}>
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">
                      {item.variabel.nomorVariabel}
                    </td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">
                      {item.variabel.namaVariabel}
                    </td>
                    <td className="py-2.5 px-4 tabular-nums">
                      {item.penilaian?.tingkatKematangan
                        ? `Tingkat ${ROMAN_LEVELS[item.penilaian.tingkatKematangan]}`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-4 text-right tabular-nums font-bold">
                      {item.penilaian?.statusVerifikasi === 'terverifikasi'
                        ? item.penilaian.skor
                        : '-'}
                    </td>
                    <td className="py-2.5 px-4 capitalize">
                      {item.penilaian?.statusVerifikasi ?? 'belum_dikirim'}
                    </td>
                    <td className="py-2.5 px-4 text-slate-700">
                      {item.penilaian?.catatanVerifikator || '-'}
                    </td>
                  </tr>
                ))}
                {filteredItems.length === 0 && (
                  <tr>
                    <td colSpan={6} className="py-6 text-center text-slate-500">
                      Belum ada catatan perbaikan dari verifikator.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'laporan') {
    if (!pd) return null;
    const variabels = items.map((i) => i.variabel);
    const penilaianList = items
      .map((i) => i.penilaian)
      .filter((p): p is NonNullable<typeof p> => Boolean(p));
    const buktiList: BuktiDukungItem[] = items.flatMap((i) => i.buktiDukung);

    return (
      <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-2xl space-y-4">
        <h3 className="text-base font-bold text-slate-900">
          Unduh Laporan Hasil Penilaian — {pd.namaPd}
        </h3>
        <p className="text-xs text-slate-600">
          Laporan mencakup rekapitulasi 11 variabel, kategori skor, level staging area, serta
          lembar tanda tangan Kepala Perangkat Daerah dan pejabat verifikator Biro Organisasi.
        </p>
        <div className="flex flex-wrap gap-3 pt-2">
          <button
            type="button"
            onClick={() =>
              exportSinglePdPdf({
                pd,
                periode,
                variabels,
                penilaianList,
                hasil,
              })
            }
            className="px-4 py-2.5 bg-[#0B2545] text-white text-xs font-semibold rounded-lg flex items-center gap-2"
          >
            <Download className="w-4 h-4" />
            <span>Unduh Laporan PDF</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportSinglePdExcel({
                pd,
                periode,
                variabels,
                penilaianList,
                hasil,
                buktiList,
              })
            }
            className="px-4 py-2.5 bg-emerald-700 text-white text-xs font-semibold rounded-lg flex items-center gap-2"
          >
            <FileSpreadsheet className="w-4 h-4" />
            <span>Unduh Excel</span>
          </button>
          <button
            type="button"
            onClick={() =>
              exportWordReport({
                title: `Laporan Penilaian ${pd.namaPd}`,
                periode,
                pd,
                variabels,
                penilaianList,
                hasil,
              })
            }
            className="px-4 py-2.5 border border-slate-300 bg-white text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-2"
          >
            <FileText className="w-4 h-4" />
            <span>Unduh Word (.doc)</span>
          </button>
        </div>
      </div>
    );
  }

  // PROFIL AKUN
  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiPost('/api/auth/change-password', { currentPassword, newPassword });
      setNotice('Kata sandi akun berhasil diperbarui.');
      setCurrentPassword('');
      setNewPassword('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengganti kata sandi.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-6 max-w-lg space-y-5">
      <div>
        <h3 className="text-base font-bold text-slate-900">Profil Akun Pengguna</h3>
        <p className="text-xs text-slate-500 mt-0.5">
          Username: <strong className="font-mono-tabular">{user.username}</strong> · Peran:{' '}
          <strong>{user.role === 'admin' ? 'Administrator Biro Organisasi' : 'Operator PD'}</strong>
        </p>
      </div>

      {notice && <div className="p-3 bg-emerald-50 border border-emerald-200 rounded text-xs text-emerald-800">{notice}</div>}
      {error && <div className="p-3 bg-red-50 border border-red-200 rounded text-xs text-red-700">{error}</div>}

      <form onSubmit={handleChangePassword} className="space-y-3 pt-2 border-t border-slate-200">
        <h4 className="text-xs font-bold text-slate-800">Ubah Kata Sandi</h4>
        <div>
          <label className="block text-xs text-slate-600 mb-1">Kata Sandi Saat Ini</label>
          <input
            type="password"
            value={currentPassword}
            onChange={(e) => setCurrentPassword(e.target.value)}
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <div>
          <label className="block text-xs text-slate-600 mb-1">
            Kata Sandi Baru (min. 6 karakter)
          </label>
          <input
            type="password"
            value={newPassword}
            onChange={(e) => setNewPassword(e.target.value)}
            minLength={6}
            required
            className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
          />
        </div>
        <button
          type="submit"
          disabled={busy}
          className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg"
        >
          Perbarui Kata Sandi
        </button>
      </form>
    </div>
  );
}
