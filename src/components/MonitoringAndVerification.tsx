import { useEffect, useState } from 'react';
import {
  ArrowUpDown,
  CheckCircle2,
  Eye,
  LockOpen,
  Search,
  ShieldCheck,
} from 'lucide-react';
import { apiGet, apiPost } from '../lib/apiClient.ts';
import type {
  AssessmentBundleItem,
  BuktiDukungItem,
  HasilPenilaianItem,
  MonitoringRow,
  PerangkatDaerahItem,
  PeriodeItem,
} from '../types/simkopd.ts';
import { ROMAN_LEVELS } from '../types/simkopd.ts';
import { DocumentPreviewModal } from './DocumentPreviewModal.tsx';

interface MonitoringAndVerificationProps {
  mode: 'monitoring' | 'verifikasi';
  periodeId: number;
  monitoringRows: MonitoringRow[];
  initialPdId?: number | null;
  onRefresh: () => Promise<void>;
}

export function MonitoringAndVerification({
  mode,
  periodeId,
  monitoringRows,
  initialPdId,
  onRefresh,
}: MonitoringAndVerificationProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [kategoriFilter, setKategoriFilter] = useState('all');
  const [stagingFilter, setStagingFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'kode' | 'desc' | 'asc'>('kode');

  // Verification / Inspection state
  const [selectedPdId, setSelectedPdId] = useState<number>(
    initialPdId ?? monitoringRows[0]?.pdId ?? 0,
  );
  const [pdDetail, setPdDetail] = useState<{
    pd: PerangkatDaerahItem;
    periode: PeriodeItem;
    items: AssessmentBundleItem[];
    hasil: HasilPenilaianItem;
  } | null>(null);
  const [loadingDetail, setLoadingDetail] = useState(false);

  // Per-variable verification inputs
  const [verifNotes, setVerifNotes] = useState<Record<number, string>>({});
  const [verifStatus, setVerifStatus] = useState<Record<number, string>>({});
  const [verifBusyId, setVerifBusyId] = useState<number | null>(null);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [previewDoc, setPreviewDoc] = useState<BuktiDukungItem | null>(null);

  // Unlock modal
  const [showUnlockModal, setShowUnlockModal] = useState(false);
  const [unlockReason, setUnlockReason] = useState('');

  // Comparison state
  const [compareIds, setCompareIds] = useState<number[]>([]);

  useEffect(() => {
    if (initialPdId) {
      setSelectedPdId(initialPdId);
    } else if (!selectedPdId && monitoringRows.length > 0) {
      setSelectedPdId(monitoringRows[0].pdId);
    }
  }, [initialPdId, monitoringRows]);

  const loadPdDetail = async (pdId: number) => {
    if (!pdId || !periodeId) return;
    setLoadingDetail(true);
    setError('');
    try {
      const res = await apiGet<{
        pd: PerangkatDaerahItem;
        periode: PeriodeItem;
        items: AssessmentBundleItem[];
        hasil: HasilPenilaianItem;
      }>(`/api/penilaian?pdId=${pdId}&periodeId=${periodeId}`);
      setPdDetail(res);
      const notesMap: Record<number, string> = {};
      const statusMap: Record<number, string> = {};
      for (const item of res.items) {
        if (item.penilaian) {
          notesMap[item.penilaian.id] = item.penilaian.catatanVerifikator;
          statusMap[item.penilaian.id] =
            item.penilaian.statusVerifikasi === 'belum_dikirim' ||
            item.penilaian.statusVerifikasi === 'menunggu_verifikasi'
              ? 'terverifikasi'
              : item.penilaian.statusVerifikasi;
        }
      }
      setVerifNotes(notesMap);
      setVerifStatus(statusMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat detail penilaian PD.');
    } finally {
      setLoadingDetail(false);
    }
  };

  useEffect(() => {
    if (mode === 'verifikasi' && selectedPdId && periodeId) {
      loadPdDetail(selectedPdId);
    }
  }, [mode, selectedPdId, periodeId]);

  const handleVerifyVariable = async (penilaianId: number) => {
    setError('');
    setNotice('');
    setVerifBusyId(penilaianId);
    try {
      await apiPost('/api/verifikasi/variable', {
        penilaianId,
        statusVerifikasi: verifStatus[penilaianId] || 'terverifikasi',
        catatanVerifikator: verifNotes[penilaianId] || '',
      });
      setNotice('Hasil verifikasi variabel berhasil disimpan.');
      await loadPdDetail(selectedPdId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memverifikasi variabel.');
    } finally {
      setVerifBusyId(null);
    }
  };

  const handleUnlockFinal = async () => {
    if (!pdDetail) return;
    setError('');
    setNotice('');
    try {
      await apiPost('/api/verifikasi/unlock', {
        pdId: pdDetail.pd.id,
        periodeId,
        alasan: unlockReason,
      });
      setShowUnlockModal(false);
      setUnlockReason('');
      setNotice('Kunci penilaian final dibuka kembali untuk koreksi.');
      await loadPdDetail(selectedPdId);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuka kunci penilaian.');
    }
  };

  const filteredMonitoring = monitoringRows
    .filter((r) => {
      if (
        search &&
        !r.namaPd.toLowerCase().includes(search.toLowerCase()) &&
        !r.kodePd.toLowerCase().includes(search.toLowerCase())
      ) {
        return false;
      }
      if (statusFilter !== 'all' && r.statusFinal !== statusFilter) return false;
      if (kategoriFilter !== 'all' && r.kategoriSkor !== kategoriFilter) return false;
      if (stagingFilter !== 'all' && String(r.levelStaging) !== stagingFilter) return false;
      return true;
    })
    .sort((a, b) => {
      if (sortOrder === 'desc') return (b.skorTotal || b.skorSementara) - (a.skorTotal || a.skorSementara);
      if (sortOrder === 'asc') return (a.skorTotal || a.skorSementara) - (b.skorTotal || b.skorSementara);
      return a.kodePd.localeCompare(b.kodePd);
    });

  const toggleCompare = (pdId: number) => {
    setCompareIds((prev) =>
      prev.includes(pdId) ? prev.filter((x) => x !== pdId) : prev.length < 4 ? [...prev, pdId] : prev,
    );
  };

  if (mode === 'monitoring') {
    const comparedRows = monitoringRows.filter((r) => compareIds.includes(r.pdId));
    return (
      <div className="space-y-5">
        {/* Filter Toolbar */}
        <div className="bg-white border border-slate-200 rounded-lg p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama atau kode Perangkat Daerah..."
              className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
          </div>
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="all">Semua Status</option>
            <option value="belum">Belum Mengisi</option>
            <option value="proses">Sedang Mengisi</option>
            <option value="dikirim">Dikirim</option>
            <option value="verifikasi">Dalam Verifikasi</option>
            <option value="perbaikan">Perlu Perbaikan</option>
            <option value="selesai">Selesai Diverifikasi</option>
          </select>
          <select
            value={kategoriFilter}
            onChange={(e) => setKategoriFilter(e.target.value)}
            className="px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            <option value="all">Semua Kategori</option>
            <option value="Sangat Tinggi">Sangat Tinggi</option>
            <option value="Tinggi">Tinggi</option>
            <option value="Sedang">Sedang</option>
            <option value="Rendah">Rendah</option>
            <option value="Sangat Rendah">Sangat Rendah</option>
          </select>
          <div className="flex items-center gap-2">
            <select
              value={stagingFilter}
              onChange={(e) => setStagingFilter(e.target.value)}
              className="flex-1 px-3 py-2 text-sm border border-slate-300 rounded-lg bg-white"
            >
              <option value="all">Semua Staging</option>
              <option value="1">Tingkat I</option>
              <option value="2">Tingkat II</option>
              <option value="3">Tingkat III</option>
              <option value="4">Tingkat IV</option>
              <option value="5">Tingkat V</option>
            </select>
            <button
              type="button"
              onClick={() =>
                setSortOrder((s) => (s === 'kode' ? 'desc' : s === 'desc' ? 'asc' : 'kode'))
              }
              title="Urutkan Skor"
              className="p-2 border border-slate-300 rounded-lg bg-white hover:bg-slate-50 text-slate-700"
            >
              <ArrowUpDown className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Comparison strip if >= 2 PDs checked */}
        {comparedRows.length >= 2 && (
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-4">
            <div className="flex items-center justify-between mb-3">
              <h4 className="text-xs font-bold text-slate-900">
                Perbandingan Antar-PD ({comparedRows.length} Perangkat Daerah dipilih)
              </h4>
              <button
                type="button"
                onClick={() => setCompareIds([])}
                className="text-xs text-blue-700 hover:underline"
              >
                Bersihkan Pilihan
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {comparedRows.map((c) => (
                <div key={c.pdId} className="bg-white border border-blue-200 rounded-lg p-3 text-xs">
                  <p className="font-semibold text-slate-900 truncate">{c.namaPd}</p>
                  <p className="text-slate-500 mt-1">
                    Skor Resmi:{' '}
                    <strong className="text-slate-900 tabular-nums">
                      {c.statusFinal === 'selesai' ? c.skorTotal : '-'}
                    </strong>{' '}
                    · Sementara: <strong className="tabular-nums">{c.skorSementara}</strong>
                  </p>
                  <p className="text-slate-500 mt-0.5">
                    Kategori: <strong>{c.kategoriSkor}</strong> · Staging:{' '}
                    <strong>
                      {c.levelStaging > 0 ? `Tk. ${ROMAN_LEVELS[c.levelStaging]}` : '-'}
                    </strong>
                  </p>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* 27 PD Monitoring Table */}
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-3">Banding</th>
                  <th className="py-3 px-3">No</th>
                  <th className="py-3 px-3">Perangkat Daerah</th>
                  <th className="py-3 px-3 text-right">Progres</th>
                  <th className="py-3 px-3 text-right">Skor Sementara</th>
                  <th className="py-3 px-3 text-right">Skor Resmi</th>
                  <th className="py-3 px-3">Kategori</th>
                  <th className="py-3 px-3">Level Staging</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredMonitoring.map((r, idx) => (
                  <tr key={r.pdId} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3">
                      <input
                        type="checkbox"
                        checked={compareIds.includes(r.pdId)}
                        onChange={() => toggleCompare(r.pdId)}
                        aria-label={`Bandingkan ${r.namaPd}`}
                      />
                    </td>
                    <td className="py-2.5 px-3 tabular-nums text-slate-500">{idx + 1}</td>
                    <td className="py-2.5 px-3">
                      <p className="font-medium text-slate-900">{r.namaPd}</p>
                      <p className="text-xs text-slate-500 font-mono-tabular">
                        {r.kodePd} · {r.verifiedCount}/11 Terverifikasi
                      </p>
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{r.progres}%</td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600">
                      {r.skorSementara > 0 ? r.skorSementara : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-slate-900">
                      {r.statusFinal === 'selesai' ? r.skorTotal : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {r.statusFinal === 'selesai' ? r.kategoriSkor : '-'}
                    </td>
                    <td className="py-2.5 px-3 tabular-nums font-medium text-[#0B2545]">
                      {r.statusFinal === 'selesai' && r.levelStaging > 0
                        ? `Tingkat ${ROMAN_LEVELS[r.levelStaging]}`
                        : '-'}
                    </td>
                    <td className="py-2.5 px-3 text-xs font-semibold capitalize text-slate-700">
                      {r.statusFinal}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // MODE: VERIFIKASI BIRO ORGANISASI
  return (
    <div className="space-y-5">
      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-sm text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
          {error}
        </div>
      )}

      {/* PD Selector Bar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex-1 min-w-64">
          <label className="block text-xs font-semibold text-slate-600 mb-1">
            Pilih Perangkat Daerah untuk Verifikasi
          </label>
          <select
            value={selectedPdId}
            onChange={(e) => setSelectedPdId(Number(e.target.value))}
            className="w-full px-3.5 py-2 text-sm border border-slate-300 rounded-lg bg-white"
          >
            {monitoringRows.map((r) => (
              <option key={r.pdId} value={r.pdId}>
                {r.kodePd} — {r.namaPd} ({r.statusFinal.toUpperCase()} · {r.progres}%)
              </option>
            ))}
          </select>
        </div>

        {pdDetail && (
          <div className="flex flex-wrap items-center gap-6 text-xs">
            <div>
              <span className="text-slate-500 block">Skor Resmi</span>
              <strong className="text-base text-slate-900 tabular-nums">
                {pdDetail.hasil.statusFinal === 'selesai'
                  ? `${pdDetail.hasil.skorTotal} / 55 (${pdDetail.hasil.kategoriSkor})`
                  : 'Belum Final'}
              </strong>
            </div>
            <div>
              <span className="text-slate-500 block">Level Staging Area</span>
              <strong className="text-base text-[#0B2545] tabular-nums">
                {pdDetail.hasil.statusFinal === 'selesai' && pdDetail.hasil.levelStaging > 0
                  ? `Tingkat ${ROMAN_LEVELS[pdDetail.hasil.levelStaging]}`
                  : '-'}
              </strong>
            </div>
            {pdDetail.hasil.isLocked && (
              <button
                type="button"
                onClick={() => setShowUnlockModal(true)}
                className="px-3.5 py-2 border border-amber-300 bg-amber-50 text-amber-800 rounded-lg font-semibold flex items-center gap-1.5 hover:bg-amber-100"
              >
                <LockOpen className="w-4 h-4" />
                <span>Buka Kunci Penilaian</span>
              </button>
            )}
          </div>
        )}
      </div>

      {loadingDetail ? (
        <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
          Memuat rincian penilaian Perangkat Daerah...
        </div>
      ) : (
        pdDetail && (
          <div className="space-y-4">
            {pdDetail.items.map((item) => {
              const pen = item.penilaian;
              const chosenInd = item.variabel.indikatorList.find(
                (i) => i.tingkat === pen?.tingkatKematangan,
              );
              return (
                <div
                  key={item.variabel.id}
                  className="bg-white border border-slate-200 rounded-lg p-5 space-y-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2 pb-3 border-b border-slate-100">
                    <div>
                      <h4 className="text-sm font-bold text-slate-900">
                        {item.variabel.nomorVariabel}. {item.variabel.namaVariabel}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Pilihan PD:{' '}
                        <strong className="text-slate-800">
                          {pen?.tingkatKematangan
                            ? `Tingkat ${ROMAN_LEVELS[pen.tingkatKematangan]} — ${chosenInd?.kualifikasi ?? ''}`
                            : 'Belum diisi'}
                        </strong>
                      </p>
                    </div>
                    <span className="text-xs font-semibold text-slate-700 capitalize">
                      Status: {pen?.statusVerifikasi ?? 'belum_dikirim'}
                    </span>
                  </div>

                  {pen ? (
                    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                      <div className="lg:col-span-7 space-y-3">
                        <div>
                          <p className="text-xs font-semibold text-slate-600">
                            Penjelasan Kondisi Kematangan PD
                          </p>
                          <p className="text-sm text-slate-800 mt-1 bg-slate-50 border border-slate-200 rounded-lg p-3">
                            {pen.penjelasanPd || '-'}
                          </p>
                        </div>

                        <div>
                          <p className="text-xs font-semibold text-slate-600 mb-1.5">
                            Dokumen Bukti Dukung ({item.buktiDukung.length})
                          </p>
                          {item.buktiDukung.length === 0 ? (
                            <p className="text-xs text-red-600">Belum ada dokumen bukti dukung.</p>
                          ) : (
                            <div className="space-y-1.5">
                              {item.buktiDukung.map((doc) => (
                                <div
                                  key={doc.id}
                                  className="flex items-center justify-between gap-3 p-2.5 bg-slate-50 border border-slate-200 rounded-lg text-xs"
                                >
                                  <div className="min-w-0">
                                    <p className="font-semibold text-slate-900 truncate">
                                      {doc.namaDokumen}
                                    </p>
                                    <p className="text-slate-500">
                                      {doc.fileName} · {doc.jenisDokumen} ({doc.tahunDokumen})
                                    </p>
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => setPreviewDoc(doc)}
                                    className="px-2.5 py-1 bg-white border border-slate-300 rounded text-blue-700 font-semibold flex items-center gap-1 shrink-0 hover:bg-blue-50"
                                  >
                                    <Eye className="w-3.5 h-3.5" />
                                    <span>Periksa</span>
                                  </button>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                        <label className="block text-xs font-semibold text-slate-700">
                          Keputusan Verifikasi Biro Organisasi
                        </label>
                        <select
                          value={verifStatus[pen.id] ?? 'terverifikasi'}
                          onChange={(e) =>
                            setVerifStatus({ ...verifStatus, [pen.id]: e.target.value })
                          }
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="terverifikasi">Terverifikasi</option>
                          <option value="dikembalikan">Dikembalikan untuk perbaikan</option>
                          <option value="tidak_memenuhi">Tidak memenuhi indikator</option>
                          <option value="menunggu_dokumen">Menunggu kelengkapan dokumen</option>
                        </select>

                        <div>
                          <label className="block text-xs font-semibold text-slate-700 mb-1">
                            Catatan Hasil Verifikasi
                          </label>
                          <textarea
                            rows={3}
                            value={verifNotes[pen.id] ?? ''}
                            onChange={(e) =>
                              setVerifNotes({ ...verifNotes, [pen.id]: e.target.value })
                            }
                            placeholder="Wajib diisi jika dikembalikan / tidak memenuhi indikator..."
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                          />
                        </div>

                        <button
                          type="button"
                          disabled={verifBusyId === pen.id || !pen.tingkatKematangan}
                          onClick={() => handleVerifyVariable(pen.id)}
                          className="w-full py-2 px-3 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center justify-center gap-1.5 disabled:opacity-50"
                        >
                          {pen.statusVerifikasi === 'terverifikasi' ? (
                            <CheckCircle2 className="w-4 h-4" />
                          ) : (
                            <ShieldCheck className="w-4 h-4" />
                          )}
                          <span>
                            {verifBusyId === pen.id ? 'Menyimpan...' : 'Tetapkan Hasil Verifikasi'}
                          </span>
                        </button>
                      </div>
                    </div>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Operator Perangkat Daerah belum mengisi variabel ini.
                    </p>
                  )}
                </div>
              );
            })}
          </div>
        )
      )}

      {showUnlockModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4">
            <h3 className="text-base font-bold text-slate-900">
              Buka Kembali Penilaian Final
            </h3>
            <p className="text-xs text-slate-600">
              Tindakan ini tercatat dalam riwayat aktivitas dan mengizinkan Operator PD melakukan
              perbaikan ulang.
            </p>
            <textarea
              rows={3}
              value={unlockReason}
              onChange={(e) => setUnlockReason(e.target.value)}
              placeholder="Tuliskan alasan pembukaan kembali penilaian..."
              className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowUnlockModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={!unlockReason.trim()}
                onClick={handleUnlockFinal}
                className="px-4 py-2 bg-amber-700 text-white rounded-lg text-sm font-semibold disabled:opacity-50"
              >
                Buka Kunci
              </button>
            </div>
          </div>
        </div>
      )}

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
