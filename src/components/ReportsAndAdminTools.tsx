import React, { useState } from 'react';
import { Calendar, Download, FileSpreadsheet, FileText, Lock } from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../lib/apiClient.ts';
import {
  exportAllPdExcel,
  exportAllPdPdf,
  exportSinglePdExcel,
  exportSinglePdPdf,
  exportWordReport,
} from '../lib/exporters.ts';
import type {
  ActivityLogItem,
  AnalyticsResponse,
  BuktiDukungItem,
  ClassificationBand,
  HasilPenilaianItem,
  MonitoringRow,
  PenilaianRow,
  PerangkatDaerahItem,
  PeriodeItem,
  VariabelItem,
} from '../types/simkopd.ts';
import { AdminSettingsHub } from './AdminSettingsHub.tsx';

interface ReportsAndAdminToolsProps {
  section: 'laporan' | 'periode' | 'variabel' | 'riwayat' | 'pengaturan';
  periodes: PeriodeItem[];
  activePeriode: PeriodeItem | undefined;
  pdList: PerangkatDaerahItem[];
  monitoringRows: MonitoringRow[];
  analytics: AnalyticsResponse | null;
  variabels: VariabelItem[];
  logs: ActivityLogItem[];
  bands: ClassificationBand[];
  onRefresh: () => Promise<void>;
}

const REPORT_CATALOG = [
  '1. Rekapitulasi Penilaian Kematangan Organisasi 27 PD',
  '2. Laporan Penilaian Masing-Masing PD',
  '3. Rekapitulasi Skor 11 Variabel',
  '4. Rekapitulasi Level Kematangan (Staging Area)',
  '5. Perbandingan Skor Antar-PD',
  '6. Daftar Dokumen Bukti Dukung',
  '7. Laporan Hasil Verifikasi Biro Organisasi',
  '8. Laporan Gap Analysis Kelembagaan',
  '9. Laporan Rekomendasi Pembinaan',
  '10. Berita Acara Hasil Penilaian Kematangan',
];

export function ReportsAndAdminTools({
  section,
  periodes,
  activePeriode,
  pdList,
  monitoringRows,
  analytics,
  variabels,
  logs,
  bands,
  onRefresh,
}: ReportsAndAdminToolsProps) {
  const [selectedReportPdId, setSelectedReportPdId] = useState<number>(pdList[0]?.id ?? 0);
  const [verifikatorName, setVerifikatorName] = useState('Kepala Biro Organisasi Setda Provinsi Gorontalo');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // Periode form
  const [periodeForm, setPeriodeForm] = useState({
    namaPeriode: '',
    tahun: new Date().getFullYear(),
    tanggalMulai: `${new Date().getFullYear()}-01-15`,
    tanggalAkhir: `${new Date().getFullYear()}-12-31`,
  });

  // Master variabel editor
  const [editingVar, setEditingVar] = useState<VariabelItem | null>(null);

  const handleExportSinglePd = async (format: 'pdf' | 'excel' | 'word') => {
    const pdId = selectedReportPdId || pdList[0]?.id;
    if (!pdId || !activePeriode) return;
    setBusy(true);
    setError('');
    try {
      const res = await apiGet<{
        periode: PeriodeItem;
        variabels: VariabelItem[];
        perangkatDaerah: PerangkatDaerahItem[];
        penilaian: PenilaianRow[];
        hasil: HasilPenilaianItem[];
        buktiDukung: BuktiDukungItem[];
      }>(`/api/reports/summary?periodeId=${activePeriode.id}&pdId=${pdId}`);

      const pd = res.perangkatDaerah[0];
      if (!pd) throw new Error('Perangkat Daerah tidak ditemukan.');

      if (format === 'pdf') {
        exportSinglePdPdf({
          pd,
          periode: res.periode,
          variabels: res.variabels,
          penilaianList: res.penilaian,
          hasil: res.hasil[0],
          verifikatorName,
        });
      } else if (format === 'excel') {
        exportSinglePdExcel({
          pd,
          periode: res.periode,
          variabels: res.variabels,
          penilaianList: res.penilaian,
          hasil: res.hasil[0],
          buktiList: res.buktiDukung,
        });
      } else {
        exportWordReport({
          title: `Laporan Penilaian & Berita Acara ${pd.namaPd}`,
          periode: res.periode,
          pd,
          variabels: res.variabels,
          penilaianList: res.penilaian,
          hasil: res.hasil[0],
        });
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengekspor laporan PD.');
    } finally {
      setBusy(false);
    }
  };

  if (section === 'laporan') {
    return (
      <div className="space-y-6">
        {error && (
          <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
            {error}
          </div>
        )}

        {/* Export All 27 PD */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Ekspor Laporan Keseluruhan 27 Perangkat Daerah
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Periode aktif: {activePeriode?.namaPeriode ?? '-'} ({activePeriode?.tahun ?? '-'})
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => exportAllPdPdf(monitoringRows, activePeriode)}
                className="px-3.5 py-2 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <Download className="w-4 h-4" />
                <span>Unduh PDF</span>
              </button>
              <button
                type="button"
                onClick={() => exportAllPdExcel(monitoringRows, activePeriode, analytics)}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Unduh Excel</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  exportWordReport({
                    title: 'Rekapitulasi Penilaian Kematangan Organisasi 27 PD',
                    periode: activePeriode,
                    variabels,
                    monitoringRows,
                  })
                }
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <FileText className="w-4 h-4" />
                <span>Unduh Word</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-3 border-t border-slate-100 text-xs text-slate-600">
            {REPORT_CATALOG.map((item) => (
              <div key={item} className="py-1">
                {item}
              </div>
            ))}
          </div>
        </div>

        {/* Export Per-PD + Signature */}
        <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
          <h3 className="text-base font-bold text-slate-900">
            Laporan & Berita Acara Individual Perangkat Daerah
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pilih Perangkat Daerah
              </label>
              <select
                value={selectedReportPdId || pdList[0]?.id || ''}
                onChange={(e) => setSelectedReportPdId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
              >
                {pdList.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.kodePd} — {p.namaPd}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Pejabat Penandatangan Verifikator Biro Organisasi
              </label>
              <input
                type="text"
                value={verifikatorName}
                onChange={(e) => setVerifikatorName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSinglePd('pdf')}
              className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg"
            >
              Ekspor PDF + Tanda Tangan
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSinglePd('excel')}
              className="px-4 py-2 bg-emerald-700 text-white text-xs font-semibold rounded-lg"
            >
              Ekspor Excel PD
            </button>
            <button
              type="button"
              disabled={busy}
              onClick={() => handleExportSinglePd('word')}
              className="px-4 py-2 border border-slate-300 bg-white text-slate-800 text-xs font-semibold rounded-lg"
            >
              Ekspor Word (Berita Acara)
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (section === 'periode') {
    const handleCreatePeriode = async (e: React.FormEvent) => {
      e.preventDefault();
      setError('');
      setNotice('');
      setBusy(true);
      try {
        await apiPost('/api/periodes', { ...periodeForm, status: 'aktif' });
        setNotice('Periode penilaian baru berhasil dibuat.');
        setPeriodeForm({ ...periodeForm, namaPeriode: '' });
        await onRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal membuat periode.');
      } finally {
        setBusy(false);
      }
    };

    const handleSetPeriodeStatus = async (id: number, status: 'draft' | 'aktif' | 'terkunci') => {
      setError('');
      setBusy(true);
      try {
        await apiPut(`/api/periodes/${id}`, { status });
        setNotice(`Status periode berhasil diubah menjadi ${status}.`);
        await onRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal mengubah status periode.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-6">
        {notice && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">{notice}</div>}
        {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}

        <form onSubmit={handleCreatePeriode} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-[#0B2545]" />
            <span>Tambah Periode Penilaian Baru</span>
          </h3>
          <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
            <input
              type="text"
              value={periodeForm.namaPeriode}
              onChange={(e) => setPeriodeForm({ ...periodeForm, namaPeriode: e.target.value })}
              placeholder="Nama Periode (mis. Evaluasi 2027)"
              required
              className="md:col-span-2 px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <input
              type="number"
              value={periodeForm.tahun}
              onChange={(e) => setPeriodeForm({ ...periodeForm, tahun: Number(e.target.value) })}
              required
              className="px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex gap-2">
              <input
                type="date"
                value={periodeForm.tanggalMulai}
                onChange={(e) => setPeriodeForm({ ...periodeForm, tanggalMulai: e.target.value })}
                className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-lg"
              />
              <input
                type="date"
                value={periodeForm.tanggalAkhir}
                onChange={(e) => setPeriodeForm({ ...periodeForm, tanggalAkhir: e.target.value })}
                className="w-1/2 px-2 py-2 text-xs border border-slate-300 rounded-lg"
              />
            </div>
          </div>
          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg"
          >
            Simpan Periode Baru
          </button>
        </form>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-3 px-4">Nama Periode</th>
                <th className="py-3 px-4">Tahun</th>
                <th className="py-3 px-4">Rentang Tanggal</th>
                <th className="py-3 px-4">Status</th>
                <th className="py-3 px-4 text-right">Pengaturan Kunci</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {periodes.map((p) => (
                <tr key={p.id}>
                  <td className="py-3 px-4 font-medium text-slate-900">{p.namaPeriode}</td>
                  <td className="py-3 px-4 tabular-nums">{p.tahun}</td>
                  <td className="py-3 px-4 tabular-nums text-xs text-slate-600">
                    {p.tanggalMulai} s/d {p.tanggalAkhir}
                  </td>
                  <td className="py-3 px-4 text-xs font-semibold uppercase">{p.status}</td>
                  <td className="py-3 px-4 text-right space-x-2">
                    <button
                      type="button"
                      onClick={() => handleSetPeriodeStatus(p.id, 'aktif')}
                      className="text-xs font-medium text-emerald-700 hover:underline"
                    >
                      Aktifkan
                    </button>
                    <button
                      type="button"
                      onClick={() => handleSetPeriodeStatus(p.id, 'terkunci')}
                      className="text-xs font-medium text-red-700 hover:underline inline-flex items-center gap-1"
                    >
                      <Lock className="w-3 h-3" />
                      <span>Kunci Periode</span>
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  if (section === 'variabel') {
    const handleSaveVar = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!editingVar) return;
      setBusy(true);
      setError('');
      setNotice('');
      try {
        await apiPut(`/api/variabels/${editingVar.id}`, editingVar);
        setNotice(`Master Variabel ${editingVar.nomorVariabel} berhasil diperbarui.`);
        setEditingVar(null);
        await onRefresh();
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memperbarui variabel.');
      } finally {
        setBusy(false);
      }
    };

    return (
      <div className="space-y-4">
        {notice && <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">{notice}</div>}
        {error && <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>}

        {variabels.map((v) => (
          <div key={v.id} className="bg-white border border-slate-200 rounded-lg p-5">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h4 className="text-sm font-bold text-slate-900">
                  {v.nomorVariabel}. {v.namaVariabel}
                </h4>
                <p className="text-xs text-slate-600 mt-1">{v.deskripsi}</p>
              </div>
              <button
                type="button"
                onClick={() => setEditingVar(structuredClone(v))}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-blue-700 hover:bg-blue-50 shrink-0"
              >
                Edit Indikator
              </button>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-5 gap-2 mt-4">
              {v.indikatorList.map((ind) => (
                <div key={ind.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded text-xs">
                  <p className="font-semibold text-slate-900">Tingkat {ind.tingkat}</p>
                  <p className="text-slate-600 mt-1 line-clamp-3">{ind.kualifikasi}</p>
                </div>
              ))}
            </div>
          </div>
        ))}

        {editingVar && (
          <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
            <form
              onSubmit={handleSaveVar}
              className="bg-white border border-slate-200 rounded-xl max-w-3xl w-full max-h-[88vh] overflow-y-auto p-6 space-y-4"
            >
              <h3 className="text-base font-bold text-slate-900">
                Ubah Variabel {editingVar.nomorVariabel} & Indikator Tingkat I–V
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Nama Variabel</label>
                <input
                  type="text"
                  value={editingVar.namaVariabel}
                  onChange={(e) =>
                    setEditingVar({ ...editingVar, namaVariabel: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Deskripsi</label>
                <textarea
                  rows={2}
                  value={editingVar.deskripsi}
                  onChange={(e) => setEditingVar({ ...editingVar, deskripsi: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              {editingVar.indikatorList.map((ind, idx) => (
                <div key={ind.id} className="p-3 bg-slate-50 border border-slate-200 rounded-lg space-y-2">
                  <p className="text-xs font-bold text-slate-900">Tingkat {ind.tingkat}</p>
                  <input
                    type="text"
                    value={ind.kualifikasi}
                    onChange={(e) => {
                      const list = [...editingVar.indikatorList];
                      list[idx] = { ...ind, kualifikasi: e.target.value };
                      setEditingVar({ ...editingVar, indikatorList: list });
                    }}
                    placeholder="Kualifikasi"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                  <input
                    type="text"
                    value={ind.dokumenPersyaratan}
                    onChange={(e) => {
                      const list = [...editingVar.indikatorList];
                      list[idx] = { ...ind, dokumenPersyaratan: e.target.value };
                      setEditingVar({ ...editingVar, indikatorList: list });
                    }}
                    placeholder="Contoh Dokumen Persyaratan"
                    className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded"
                  />
                </div>
              ))}
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setEditingVar(null)}
                  className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={busy}
                  className="px-4 py-2 bg-[#0B2545] text-white rounded-lg text-sm font-semibold"
                >
                  Simpan Perubahan
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    );
  }

  if (section === 'riwayat') {
    return (
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Riwayat Aktivitas & Perubahan Data (Audit Trail)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <th className="py-2.5 px-4">Waktu</th>
                <th className="py-2.5 px-4">Pengguna</th>
                <th className="py-2.5 px-4">Aktivitas</th>
                <th className="py-2.5 px-4">Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {logs.map((l) => (
                <tr key={l.id}>
                  <td className="py-2.5 px-4 font-mono-tabular text-slate-500 whitespace-nowrap">
                    {new Date(l.createdAt).toLocaleString('id-ID')}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{l.userName}</td>
                  <td className="py-2.5 px-4 font-semibold text-[#0B2545]">{l.aktivitas}</td>
                  <td className="py-2.5 px-4 text-slate-700">{l.keterangan}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    );
  }

  // SECTION: PENGATURAN
  return <AdminSettingsHub bands={bands} onRefresh={onRefresh} />;
}
