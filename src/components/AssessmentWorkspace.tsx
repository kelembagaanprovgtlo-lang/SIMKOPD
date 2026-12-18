import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Download,
  Eye,
  FilePlus2,
  Lock,
  Save,
  Send,
  Trash2,
} from 'lucide-react';
import {
  apiDelete,
  apiPost,
  apiUploadForm,
  fetchProtectedFileBlobUrl,
} from '../lib/apiClient.ts';
import type {
  AssessmentBundleItem,
  BuktiDukungItem,
  HasilPenilaianItem,
  PerangkatDaerahItem,
  PeriodeItem,
} from '../types/simkopd.ts';
import { ROMAN_LEVELS } from '../types/simkopd.ts';
import { DocumentPreviewModal } from './DocumentPreviewModal.tsx';

interface AssessmentWorkspaceProps {
  pd: PerangkatDaerahItem | undefined;
  periode: PeriodeItem | undefined;
  items: AssessmentBundleItem[];
  hasil: HasilPenilaianItem | undefined;
  focusSection?: 'penilaian' | 'upload';
  onRefresh: () => Promise<void>;
}

const STATUS_PENGISIAN_LABELS: Record<string, string> = {
  belum_diisi: 'Belum diisi',
  sedang_diisi: 'Sedang diisi',
  sudah_diisi: 'Sudah diisi',
  menunggu_verifikasi: 'Menunggu verifikasi',
  perlu_perbaikan: 'Perlu perbaikan',
  terverifikasi: 'Terverifikasi',
};

export function AssessmentWorkspace({
  pd,
  periode,
  items,
  hasil,
  focusSection = 'penilaian',
  onRefresh,
}: AssessmentWorkspaceProps) {
  const [selectedIdx, setSelectedIdx] = useState(0);
  const currentItem = items[selectedIdx];

  const [tingkat, setTingkat] = useState<number | null>(null);
  const [penjelasan, setPenjelasan] = useState('');
  const [keteranganTambahan, setKeteranganTambahan] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');

  // Upload document state
  const [namaDokumen, setNamaDokumen] = useState('');
  const [jenisDokumen, setJenisDokumen] = useState('Dokumen Perencanaan / Kebijakan');
  const [tanggalDokumen, setTanggalDokumen] = useState(new Date().toISOString().slice(0, 10));
  const [tahunDokumen, setTahunDokumen] = useState(new Date().getFullYear());
  const [keteranganDoc, setKeteranganDoc] = useState('');
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [previewDoc, setPreviewDoc] = useState<BuktiDukungItem | null>(null);

  useEffect(() => {
    if (!currentItem) return;
    setTingkat(currentItem.penilaian?.tingkatKematangan ?? null);
    setPenjelasan(currentItem.penilaian?.penjelasanPd ?? '');
    setKeteranganTambahan(currentItem.penilaian?.keteranganTambahan ?? '');
    setNotice('');
    setError('');
  }, [selectedIdx, currentItem?.penilaian?.id, currentItem?.penilaian?.updatedAt]);

  if (!pd || !periode || items.length === 0) {
    return (
      <div className="bg-white border border-slate-200 rounded-lg p-8 text-center text-sm text-slate-500">
        Data instrumen penilaian belum tersedia.
      </div>
    );
  }

  const isPeriodLocked = periode.status === 'terkunci';
  const isFinalLocked = hasil?.isLocked ?? false;
  const isVarVerified = currentItem.penilaian?.statusVerifikasi === 'terverifikasi';
  const canEditVar = !isPeriodLocked && !isFinalLocked && !isVarVerified;

  const filledCount = items.filter((i) => i.penilaian?.tingkatKematangan).length;
  const docReadyCount = items.filter((i) => i.buktiDukung.length > 0).length;

  const handleSaveVariable = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setSaving(true);
    try {
      await apiPost('/api/penilaian/save', {
        pdId: pd.id,
        periodeId: periode.id,
        variabelId: currentItem.variabel.id,
        tingkatKematangan: tingkat,
        penjelasanPd: penjelasan,
        keteranganTambahan,
      });
      setNotice(
        `Draft Variabel ${currentItem.variabel.nomorVariabel} berhasil disimpan.`,
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan variabel.');
    } finally {
      setSaving(false);
    }
  };

  const handleUploadDoc = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedFile) {
      setError('Pilih berkas dokumen terlebih dahulu (PDF, DOCX, XLSX, JPG, atau PNG).');
      return;
    }
    setError('');
    setNotice('');
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append('file', selectedFile);
      formData.append('pdId', String(pd.id));
      formData.append('periodeId', String(periode.id));
      formData.append('variabelId', String(currentItem.variabel.id));
      formData.append('namaDokumen', namaDokumen.trim() || selectedFile.name);
      formData.append('jenisDokumen', jenisDokumen);
      formData.append('tanggalDokumen', tanggalDokumen);
      formData.append('tahunDokumen', String(tahunDokumen));
      formData.append('keterangan', keteranganDoc);

      await apiUploadForm('/api/bukti-dukung/upload', formData);
      setNotice('Dokumen bukti dukung berhasil diunggah.');
      setNamaDokumen('');
      setKeteranganDoc('');
      setSelectedFile(null);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunggah bukti dukung.');
    } finally {
      setUploading(false);
    }
  };

  const handleDeleteDoc = async (docId: number) => {
    setError('');
    setNotice('');
    try {
      await apiDelete(`/api/bukti-dukung/${docId}`);
      setNotice('Dokumen bukti dukung dihapus.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus dokumen.');
    }
  };

  const handleDownloadDoc = async (doc: BuktiDukungItem) => {
    try {
      const res = await fetchProtectedFileBlobUrl(doc.id, true);
      const a = document.createElement('a');
      a.href = res.url;
      a.download = doc.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      setTimeout(() => URL.revokeObjectURL(res.url), 1000);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengunduh dokumen.');
    }
  };

  const handleSubmitAll = async () => {
    setError('');
    setNotice('');
    setSubmitting(true);
    try {
      await apiPost('/api/penilaian/submit', {
        pdId: pd.id,
        periodeId: periode.id,
      });
      setNotice(
        'Seluruh 11 variabel penilaian berhasil dikirim kepada Biro Organisasi untuk proses verifikasi.',
      );
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengirim penilaian.');
    } finally {
      setSubmitting(false);
    }
  };

  const activeStatus = currentItem.penilaian?.statusPengisian ?? 'belum_diisi';

  return (
    <div className="space-y-5">
      {/* Top Scoring & Lock Summary Strip */}
      <div className="bg-white border border-slate-200 rounded-lg p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-6 flex-1">
          <div>
            <p className="text-xs text-slate-500">Kelengkapan 11 Variabel</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {filledCount}/11 Terisi · {docReadyCount}/11 Berdokumen
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Skor Sementara (Mandiri)</p>
            <p className="text-lg font-bold text-blue-700 tabular-nums mt-0.5">
              {hasil?.skorSementara ?? 0} / 55
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Skor Resmi & Kategori</p>
            <p className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
              {hasil?.statusFinal === 'selesai'
                ? `${hasil.skorTotal} (${hasil.kategoriSkor})`
                : 'Menunggu Verifikasi'}
            </p>
          </div>
          <div>
            <p className="text-xs text-slate-500">Level Staging Area (Min. 11 Var)</p>
            <p className="text-lg font-bold text-[#0B2545] tabular-nums mt-0.5">
              {hasil?.statusFinal === 'selesai' && hasil.levelStaging > 0
                ? `Tingkat ${ROMAN_LEVELS[hasil.levelStaging]}`
                : 'Belum Final'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          {isFinalLocked || isPeriodLocked ? (
            <div className="px-3.5 py-2 bg-slate-100 border border-slate-200 rounded-lg text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <Lock className="w-4 h-4" />
              <span>{isPeriodLocked ? 'Periode Terkunci' : 'Penilaian Terkunci Final'}</span>
            </div>
          ) : (
            <button
              type="button"
              disabled={submitting}
              onClick={handleSubmitAll}
              className="px-4 py-2.5 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-2 disabled:opacity-60 whitespace-nowrap"
            >
              <Send className="w-4 h-4" />
              <span>{submitting ? 'Mengirim...' : 'Kirim Penilaian ke Biro Organisasi'}</span>
            </button>
          )}
        </div>
      </div>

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

      {/* Main Split Workspace: 11 Variable Selector + Active Form */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left Variable List */}
        <div className="lg:col-span-4 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50">
            <h3 className="text-xs font-semibold text-slate-700">
              Daftar 11 Variabel Penilaian
            </h3>
          </div>
          <div className="divide-y divide-slate-100">
            {items.map((item, idx) => {
              const p = item.penilaian;
              const statusKey = p?.statusPengisian ?? 'belum_diisi';
              const isSelected = idx === selectedIdx;
              return (
                <button
                  key={item.variabel.id}
                  type="button"
                  onClick={() => setSelectedIdx(idx)}
                  className={`w-full text-left px-4 py-3 transition-colors flex items-start justify-between gap-3 ${
                    isSelected ? 'bg-blue-50/80' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p
                      className={`text-xs font-semibold ${
                        isSelected ? 'text-[#0B2545]' : 'text-slate-800'
                      }`}
                    >
                      {item.variabel.nomorVariabel}. {item.variabel.namaVariabel}
                    </p>
                    <p className="text-xs text-slate-500 mt-1">
                      {STATUS_PENGISIAN_LABELS[statusKey] ?? statusKey} ·{' '}
                      <span className="tabular-nums">{item.buktiDukung.length} dokumen</span>
                    </p>
                  </div>
                  <span className="font-mono-tabular text-xs font-bold text-slate-700 shrink-0">
                    {p?.tingkatKematangan ? `Tk. ${ROMAN_LEVELS[p.tingkatKematangan]}` : '-'}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Right Form Panel */}
        <div className="lg:col-span-8 space-y-6">
          {/* Verifier Note Alert if returned or has feedback */}
          {currentItem.penilaian?.catatanVerifikator && (
            <div className="p-4 bg-amber-50 border border-amber-200 rounded-lg flex items-start gap-3">
              <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
              <div className="text-sm text-amber-900">
                <p className="font-semibold">
                  Catatan Verifikator Biro Organisasi ({currentItem.penilaian.statusVerifikasi})
                </p>
                <p className="mt-1">{currentItem.penilaian.catatanVerifikator}</p>
              </div>
            </div>
          )}

          {/* Variable Header & Rubric Table */}
          {focusSection === 'penilaian' && (
            <form
              onSubmit={handleSaveVariable}
              className="bg-white border border-slate-200 rounded-lg p-6 space-y-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-2 pb-4 border-b border-slate-200">
                <div>
                  <p className="text-xs font-medium text-blue-700">
                    Variabel {currentItem.variabel.nomorVariabel} dari 11 · Status:{' '}
                    {STATUS_PENGISIAN_LABELS[activeStatus]}
                  </p>
                  <h2 className="text-lg font-bold text-slate-900 mt-1">
                    {currentItem.variabel.namaVariabel}
                  </h2>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                    {currentItem.variabel.deskripsi}
                  </p>
                </div>
                {isVarVerified && (
                  <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                    <CheckCircle2 className="w-4 h-4" />
                    Terverifikasi (Terkunci)
                  </span>
                )}
              </div>

              {/* Tingkat I-V Selection Table */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-2">
                  Pilih Tingkat Kematangan yang Dicapai (Tingkat I–V)
                </label>
                <div className="border border-slate-200 rounded-lg overflow-hidden divide-y divide-slate-200">
                  {currentItem.variabel.indikatorList.map((ind) => {
                    const checked = tingkat === ind.tingkat;
                    return (
                      <label
                        key={ind.id}
                        className={`flex items-start gap-3 p-3.5 cursor-pointer transition-colors ${
                          checked ? 'bg-blue-50/70' : 'hover:bg-slate-50'
                        } ${!canEditVar ? 'opacity-80 cursor-not-allowed' : ''}`}
                      >
                        <input
                          type="radio"
                          name={`tingkat-${currentItem.variabel.id}`}
                          value={ind.tingkat}
                          checked={checked}
                          disabled={!canEditVar}
                          onChange={() => setTingkat(ind.tingkat)}
                          className="mt-1 accent-[#0B2545]"
                        />
                        <div className="flex-1 min-w-0">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-slate-900">
                              Tingkat {ROMAN_LEVELS[ind.tingkat]} — {ind.kualifikasi}
                            </span>
                            <span className="font-mono-tabular text-xs font-semibold text-slate-500 shrink-0">
                              Skor {ind.tingkat}
                            </span>
                          </div>
                          <p className="text-xs text-slate-600 mt-1">{ind.indikator}</p>
                          <p className="text-xs text-slate-500 mt-1">
                            Penjelasan: {ind.penjelasan}
                          </p>
                          <p className="text-xs text-blue-800 mt-1 font-medium">
                            Contoh Bukti Dukung: {ind.dokumenPersyaratan}
                          </p>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Penjelasan Kondisi Kematangan Organisasi Perangkat Daerah
                </label>
                <textarea
                  rows={4}
                  value={penjelasan}
                  disabled={!canEditVar}
                  onChange={(e) => setPenjelasan(e.target.value)}
                  placeholder="Jelaskan kondisi aktual penerapan variabel ini pada Perangkat Daerah Anda sesuai bukti dukung yang dilampirkan..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Keterangan Tambahan (Opsional)
                </label>
                <textarea
                  rows={2}
                  value={keteranganTambahan}
                  disabled={!canEditVar}
                  onChange={(e) => setKeteranganTambahan(e.target.value)}
                  placeholder="Catatan pendukung atau konteks tambahan..."
                  className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 disabled:bg-slate-50"
                />
              </div>

              {canEditVar && (
                <div className="flex items-center justify-between pt-2">
                  <span className="text-xs text-slate-500">
                    Pastikan dokumen bukti dukung di bawah ini telah diunggah sebelum mengirim penilaian.
                  </span>
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                  >
                    <Save className="w-4 h-4" />
                    <span>{saving ? 'Menyimpan...' : 'Simpan Draft Variabel'}</span>
                  </button>
                </div>
              )}
            </form>
          )}

          {/* Evidence Document Upload & List Panel */}
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-5">
            <div className="pb-3 border-b border-slate-200">
              <h3 className="text-sm font-bold text-slate-900">
                Dokumen Bukti Dukung — Variabel {currentItem.variabel.nomorVariabel}:{' '}
                {currentItem.variabel.namaVariabel}
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Format diterima: PDF, DOCX, XLSX, JPG, PNG (maksimal 5 MB per berkas). Dapat
                mengunggah lebih dari satu dokumen.
              </p>
            </div>

            {canEditVar && (
              <form onSubmit={handleUploadDoc} className="bg-slate-50 border border-slate-200 rounded-lg p-4 space-y-3">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Nama Dokumen
                    </label>
                    <input
                      type="text"
                      value={namaDokumen}
                      onChange={(e) => setNamaDokumen(e.target.value)}
                      placeholder="Contoh: Renja Tahun 2026"
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Jenis Dokumen
                    </label>
                    <input
                      type="text"
                      value={jenisDokumen}
                      onChange={(e) => setJenisDokumen(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tanggal Dokumen
                    </label>
                    <input
                      type="date"
                      value={tanggalDokumen}
                      onChange={(e) => setTanggalDokumen(e.target.value)}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Tahun Dokumen
                    </label>
                    <input
                      type="number"
                      value={tahunDokumen}
                      onChange={(e) => setTahunDokumen(Number(e.target.value))}
                      required
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      Pilih Berkas
                    </label>
                    <input
                      type="file"
                      accept=".pdf,.doc,.docx,.xls,.xlsx,.jpg,.jpeg,.png"
                      onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
                      className="w-full text-xs text-slate-600 file:mr-2 file:py-1.5 file:px-3 file:rounded-md file:border file:border-slate-300 file:bg-white file:text-xs file:font-semibold"
                    />
                  </div>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <input
                    type="text"
                    value={keteranganDoc}
                    onChange={(e) => setKeteranganDoc(e.target.value)}
                    placeholder="Keterangan singkat dokumen (opsional)"
                    className="flex-1 min-w-48 px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                  <button
                    type="submit"
                    disabled={uploading}
                    className="px-4 py-2 bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 disabled:opacity-60 whitespace-nowrap"
                  >
                    <FilePlus2 className="w-4 h-4" />
                    <span>{uploading ? 'Mengunggah...' : 'Unggah Bukti Dukung'}</span>
                  </button>
                </div>
              </form>
            )}

            {/* Uploaded Documents List */}
            {currentItem.buktiDukung.length === 0 ? (
              <p className="text-xs text-slate-500 py-4 text-center border border-dashed border-slate-200 rounded-lg">
                Belum ada dokumen bukti dukung yang diunggah untuk variabel ini.
              </p>
            ) : (
              <div className="overflow-x-auto border border-slate-200 rounded-lg">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-semibold">
                      <th className="py-2.5 px-3">Nama Dokumen</th>
                      <th className="py-2.5 px-3">Jenis</th>
                      <th className="py-2.5 px-3">Tanggal / Tahun</th>
                      <th className="py-2.5 px-3">Ukuran</th>
                      <th className="py-2.5 px-3 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {currentItem.buktiDukung.map((doc) => (
                      <tr key={doc.id} className="hover:bg-slate-50">
                        <td className="py-2.5 px-3">
                          <p className="font-semibold text-slate-900">{doc.namaDokumen}</p>
                          <p className="text-slate-500">{doc.fileName}</p>
                        </td>
                        <td className="py-2.5 px-3 text-slate-700">{doc.jenisDokumen}</td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-700">
                          {doc.tanggalDokumen} ({doc.tahunDokumen})
                        </td>
                        <td className="py-2.5 px-3 tabular-nums text-slate-600">
                          {(doc.fileSize / 1024).toFixed(1)} KB
                        </td>
                        <td className="py-2.5 px-3 text-right space-x-2 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={() => setPreviewDoc(doc)}
                            className="inline-flex items-center gap-1 text-blue-700 hover:underline font-medium"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>Pratinjau</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDownloadDoc(doc)}
                            className="inline-flex items-center gap-1 text-slate-700 hover:underline font-medium"
                          >
                            <Download className="w-3.5 h-3.5" />
                            <span>Unduh</span>
                          </button>
                          {canEditVar && (
                            <button
                              type="button"
                              onClick={() => handleDeleteDoc(doc.id)}
                              className="inline-flex items-center gap-1 text-red-600 hover:underline font-medium"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                              <span>Hapus</span>
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      </div>

      <DocumentPreviewModal doc={previewDoc} onClose={() => setPreviewDoc(null)} />
    </div>
  );
}
