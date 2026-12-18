import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  KeyRound,
  RefreshCw,
  Save,
  Sliders,
} from 'lucide-react';
import { apiGet, apiPost, apiPut } from '../lib/apiClient.ts';
import {
  API_ENDPOINT_CATALOG,
  SIMKOPD_PRD_MARKDOWN,
  SIMKOPD_PRD_SECTIONS,
  SIMKOPD_SUPABASE_DDL_SQL,
} from '../data/governanceSpecs.ts';
import type { ClassificationBand } from '../types/simkopd.ts';

interface AdminSettingsHubProps {
  bands: ClassificationBand[];
  onRefresh: () => Promise<void>;
}

type SettingsTab = 'klasifikasi' | 'prd' | 'ddl' | 'api' | 'cloud';

interface CloudStatusData {
  dbConnected: boolean;
  seedComplete: boolean;
  runtimePlatform: string;
  sslEnabled: boolean;
  firebaseProjectId: string;
  firebaseAuthDomain: string;
  envStatus: {
    sqlHost: boolean;
    sqlUser: boolean;
    sqlPassword: boolean;
    sqlDbName: boolean;
    sessionSecret: boolean;
    adminPasscode: boolean;
  };
  counts: {
    perangkatDaerah: number;
    profiles: number;
    variabelPenilaian: number;
    indikatorKematangan: number;
    periodePenilaian: number;
    penilaian: number;
    buktiDukung: number;
    hasilPenilaian: number;
    riwayatAktivitas: number;
  };
  lastSyncAt: string;
  lastActivity: string;
  checkedAt: string;
}

function downloadTextFile(content: string, filename: string, mime: string) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const ENV_TEMPLATE_TEXT = `SQL_HOST="aws-0-ap-southeast-1.pooler.supabase.com"
SQL_PORT="5432"
SQL_USER="postgres.<project-ref>"
SQL_PASSWORD="<password-database-anda>"
SQL_DB_NAME="postgres"
SQL_SSL="true"
SESSION_SECRET="<string-acak-panjang>"
ADMIN_PASSCODE=""`;

export function AdminSettingsHub({ bands, onRefresh }: AdminSettingsHubProps) {
  const [activeTab, setActiveTab] = useState<SettingsTab>('klasifikasi');
  const [localBands, setLocalBands] = useState<ClassificationBand[]>(bands);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [cloudStatus, setCloudStatus] = useState<CloudStatusData | null>(null);
  const [loadingCloud, setLoadingCloud] = useState(false);

  useEffect(() => {
    setLocalBands(bands);
  }, [bands]);

  const loadCloudStatus = async () => {
    setLoadingCloud(true);
    setError('');
    try {
      const res = await apiGet<CloudStatusData>('/api/settings/cloud-status');
      setCloudStatus(res);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memuat status sinkronisasi cloud.');
    } finally {
      setLoadingCloud(false);
    }
  };

  useEffect(() => {
    if ((activeTab === 'cloud' || activeTab === 'api') && !cloudStatus) {
      loadCloudStatus();
    }
  }, [activeTab]);

  const handleCopy = async (key: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      setError('Gagal menyalin teks ke clipboard.');
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiPut('/api/settings', { classificationBands: localBands });
      setNotice('Konfigurasi rentang klasifikasi kematangan berhasil disimpan.');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan pengaturan.');
    } finally {
      setBusy(false);
    }
  };

  const handleSyncSeed = async () => {
    setBusy(true);
    setError('');
    setNotice('');
    try {
      await apiPost('/api/settings/sync-seed', {});
      await loadCloudStatus();
      await onRefresh();
      setNotice('Data master 27 PD, 11 variabel, dan 55 indikator berhasil disinkronkan.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyinkronkan data master.');
    } finally {
      setBusy(false);
    }
  };

  const tabs: Array<{ id: SettingsTab; label: string; icon: React.ComponentType<{ className?: string }> }> = [
    { id: 'klasifikasi', label: 'Klasifikasi Skor', icon: Sliders },
    { id: 'prd', label: 'PRD Lengkap', icon: BookOpen },
    { id: 'ddl', label: 'Skema PostgreSQL / Supabase DDL (RLS)', icon: Database },
    { id: 'api', label: 'Kredensial API', icon: KeyRound },
    { id: 'cloud', label: 'Status Sinkronisasi Cloud', icon: Cloud },
  ];

  return (
    <div className="space-y-5">
      {/* Sub-navigation Tabs */}
      <div className="bg-slate-200/70 p-1 rounded-lg flex items-center gap-1 overflow-x-auto">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => {
                setActiveTab(tab.id);
                setNotice('');
                setError('');
              }}
              className={`px-3.5 py-2 text-xs font-semibold rounded-md transition-colors flex items-center gap-2 whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white text-[#0B2545] shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {notice && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800">
          {notice}
        </div>
      )}
      {error && (
        <div className="p-3.5 bg-red-50 border border-red-200 rounded-lg text-xs text-red-700">
          {error}
        </div>
      )}

      {/* TAB 1: KLASIFIKASI SKOR */}
      {activeTab === 'klasifikasi' && (
        <form
          onSubmit={handleSaveSettings}
          className="bg-white border border-slate-200 rounded-lg p-6 space-y-5 max-w-2xl"
        >
          <div>
            <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Sliders className="w-4 h-4 text-[#0B2545]" />
              <span>Konfigurasi Batas Rentang Klasifikasi Skor (11–55)</span>
            </h3>
            <p className="text-xs text-slate-500 mt-1">
              Karena skor 11 variabel berupa bilangan bulat (11–55), tetapkan batas bawah dan
              batas atas secara presisi agar tidak terjadi tumpang tindih nilai.
            </p>
          </div>

          <div className="space-y-3">
            {localBands.map((band, idx) => (
              <div key={band.key} className="grid grid-cols-3 gap-3 items-center">
                <span className="text-sm font-semibold text-slate-900">{band.key}</span>
                <div>
                  <label className="block text-[11px] text-slate-500">Skor Min</label>
                  <input
                    type="number"
                    value={band.min}
                    onChange={(e) => {
                      const copy = [...localBands];
                      copy[idx] = { ...band, min: Number(e.target.value) };
                      setLocalBands(copy);
                    }}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] text-slate-500">Skor Maks</label>
                  <input
                    type="number"
                    value={band.max}
                    onChange={(e) => {
                      const copy = [...localBands];
                      copy[idx] = { ...band, max: Number(e.target.value) };
                      setLocalBands(copy);
                    }}
                    className="w-full px-3 py-1.5 text-sm border border-slate-300 rounded-lg tabular-nums"
                  />
                </div>
              </div>
            ))}
          </div>

          <button
            type="submit"
            disabled={busy}
            className="px-4 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
          >
            <Save className="w-4 h-4" />
            <span>Simpan Konfigurasi</span>
          </button>
        </form>
      )}

      {/* TAB 2: PRD LENGKAP */}
      {activeTab === 'prd' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Product Requirements Document (PRD) — SIMKOPD
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Dokumen spesifikasi fungsional resmi Biro Organisasi Setda Provinsi Gorontalo (27 PD · 11 Variabel).
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('prd', SIMKOPD_PRD_MARKDOWN)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                {copiedKey === 'prd' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'prd' ? 'Tersalin' : 'Salin PRD'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    SIMKOPD_PRD_MARKDOWN,
                    'PRD_SIMKOPD_Provinsi_Gorontalo.md',
                    'text/markdown;charset=utf-8',
                  )
                }
                className="px-3 py-1.5 bg-[#0B2545] text-white rounded-lg text-xs font-semibold hover:bg-[#13315C] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh PRD (.md)</span>
              </button>
            </div>
          </div>

          <div className="divide-y divide-slate-200">
            {SIMKOPD_PRD_SECTIONS.map((sec) => (
              <div key={sec.kode} className="p-6 space-y-2.5">
                <h4 className="text-sm font-bold text-slate-900">
                  {sec.kode}. {sec.judul}
                </h4>
                <p className="text-xs text-slate-600 leading-relaxed">{sec.ringkasan}</p>
                <ul className="space-y-1.5 pt-1 text-xs text-slate-700 list-disc pl-5">
                  {sec.poin.map((pt, i) => (
                    <li key={i} className="leading-relaxed">
                      {pt}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 3: SKEMA POSTGRESQL / SUPABASE DDL (RLS) */}
      {activeTab === 'ddl' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Skema PostgreSQL & Kebijakan Row Level Security (RLS) Supabase
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Mencakup 10 tabel relasional, indeks unik, fungsi helper RBAC, dan kebijakan RLS per Perangkat Daerah.
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => handleCopy('ddl', SIMKOPD_SUPABASE_DDL_SQL)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                {copiedKey === 'ddl' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'ddl' ? 'SQL Tersalin' : 'Salin SQL'}</span>
              </button>
              <button
                type="button"
                onClick={() =>
                  downloadTextFile(
                    SIMKOPD_SUPABASE_DDL_SQL,
                    'simkopd_supabase_ddl_rls.sql',
                    'application/sql;charset=utf-8',
                  )
                }
                className="px-3 py-1.5 bg-[#0B2545] text-white rounded-lg text-xs font-semibold hover:bg-[#13315C] flex items-center gap-1.5"
              >
                <Download className="w-3.5 h-3.5" />
                <span>Unduh .SQL</span>
              </button>
            </div>
          </div>

          <div className="p-5 bg-slate-950 text-slate-100 overflow-x-auto max-h-[68vh]">
            <pre className="font-mono-tabular text-xs leading-relaxed whitespace-pre">
              {SIMKOPD_SUPABASE_DDL_SQL}
            </pre>
          </div>
        </div>
      )}

      {/* TAB 4: KREDENSIAL API */}
      {activeTab === 'api' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-6 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-slate-900">
                  Kredensial Integrasi & Status Environment Server
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Demi keamanan, nilai rahasia seperti password database dan kunci penandatanganan
                  token tidak pernah ditampilkan di browser.
                </p>
              </div>
              <button
                type="button"
                onClick={() => handleCopy('env', ENV_TEMPLATE_TEXT)}
                className="px-3 py-1.5 border border-slate-300 rounded-lg text-xs font-semibold text-slate-700 hover:bg-slate-50 flex items-center gap-1.5"
              >
                {copiedKey === 'env' ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey === 'env' ? 'Template Tersalin' : 'Salin Template .env'}</span>
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                <p className="font-bold text-slate-900">Identitas Publik Autentikasi</p>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">API Base Path</span>
                  <span className="font-mono-tabular font-semibold text-slate-900">/api</span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Firebase Project ID</span>
                  <span className="font-mono-tabular text-slate-900">
                    {cloudStatus?.firebaseProjectId ?? '-'}
                  </span>
                </div>
                <div className="flex justify-between gap-2">
                  <span className="text-slate-500">Auth Domain</span>
                  <span className="font-mono-tabular text-slate-900">
                    {cloudStatus?.firebaseAuthDomain ?? '-'}
                  </span>
                </div>
              </div>

              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg space-y-2 text-xs">
                <p className="font-bold text-slate-900">Kesiapan Variabel Environment Server</p>
                {[
                  { label: 'SQL_HOST', ok: cloudStatus?.envStatus.sqlHost },
                  { label: 'SQL_USER', ok: cloudStatus?.envStatus.sqlUser },
                  { label: 'SQL_PASSWORD', ok: cloudStatus?.envStatus.sqlPassword },
                  { label: 'SQL_DB_NAME', ok: cloudStatus?.envStatus.sqlDbName },
                  { label: 'SESSION_SECRET', ok: cloudStatus?.envStatus.sessionSecret },
                  { label: 'ADMIN_PASSCODE (Opsional)', ok: cloudStatus?.envStatus.adminPasscode },
                ].map((item) => (
                  <div key={item.label} className="flex justify-between gap-2">
                    <span className="font-mono-tabular text-slate-700">{item.label}</span>
                    <span
                      className={`font-semibold ${
                        item.ok ? 'text-emerald-700' : 'text-slate-500'
                      }`}
                    >
                      {item.ok ? 'Terkonfigurasi' : 'Default / Belum Diatur'}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200">
              <h4 className="text-sm font-bold text-slate-900">Katalog Endpoint API SIMKOPD</h4>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                    <th className="py-2.5 px-4">Method</th>
                    <th className="py-2.5 px-4">Endpoint</th>
                    <th className="py-2.5 px-4">Hak Akses</th>
                    <th className="py-2.5 px-4">Fungsi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {API_ENDPOINT_CATALOG.map((ep) => (
                    <tr key={ep.path}>
                      <td className="py-2 px-4 font-mono-tabular font-semibold text-[#0B2545]">
                        {ep.method}
                      </td>
                      <td className="py-2 px-4 font-mono-tabular text-slate-900">{ep.path}</td>
                      <td className="py-2 px-4 text-slate-600">{ep.akses}</td>
                      <td className="py-2 px-4 text-slate-700">{ep.fungsi}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: STATUS SINKRONISASI CLOUD */}
      {activeTab === 'cloud' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-6 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Status Sinkronisasi Database & Layanan Cloud
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                {cloudStatus
                  ? `Pemeriksaan terakhir: ${new Date(cloudStatus.checkedAt).toLocaleString('id-ID')} · Runtime: ${cloudStatus.runtimePlatform}`
                  : 'Memuat status layanan cloud...'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={loadingCloud}
                onClick={loadCloudStatus}
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loadingCloud ? 'animate-spin' : ''}`} />
                <span>Periksa Status</span>
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={handleSyncSeed}
                className="px-4 py-2 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5"
              >
                <Cloud className="w-3.5 h-3.5" />
                <span>{busy ? 'Menyinkronkan...' : 'Sinkronkan Data Master'}</span>
              </button>
            </div>
          </div>

          {cloudStatus && (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Koneksi PostgreSQL</p>
                  <p className="text-lg font-bold text-emerald-700 mt-1">
                    {cloudStatus.dbConnected ? 'Terhubung' : 'Terputus'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1">
                    SSL Eksternal: {cloudStatus.sslEnabled ? 'Aktif' : 'Unix Socket / Lokal'}
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Data Master SIMKOPD</p>
                  <p className="text-lg font-bold text-slate-900 mt-1">
                    {cloudStatus.seedComplete ? 'Lengkap & Tersinkron' : 'Belum Lengkap'}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {cloudStatus.counts.perangkatDaerah}/27 PD · {cloudStatus.counts.variabelPenilaian}/11 Variabel
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Total Penilaian & Bukti</p>
                  <p className="text-lg font-bold text-[#0B2545] mt-1 tabular-nums">
                    {cloudStatus.counts.penilaian} Variabel · {cloudStatus.counts.buktiDukung} Berkas
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {cloudStatus.counts.hasilPenilaian} Rekap PD
                  </p>
                </div>
                <div className="bg-white border border-slate-200 rounded-lg p-4">
                  <p className="text-xs text-slate-500">Aktivitas Terakhir</p>
                  <p className="text-sm font-bold text-slate-900 mt-1 truncate">
                    {cloudStatus.lastActivity}
                  </p>
                  <p className="text-xs text-slate-500 mt-1 tabular-nums">
                    {new Date(cloudStatus.lastSyncAt).toLocaleString('id-ID')}
                  </p>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
                <div className="px-5 py-3.5 border-b border-slate-200">
                  <h4 className="text-sm font-bold text-slate-900">
                    Rekapitulasi Baris Tabel Database PostgreSQL
                  </h4>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                        <th className="py-2.5 px-4">Nama Tabel</th>
                        <th className="py-2.5 px-4 text-right">Jumlah Data</th>
                        <th className="py-2.5 px-4">Keterangan</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {[
                        { nama: 'perangkat_daerah', total: cloudStatus.counts.perangkatDaerah, ket: 'Target master: 27 Perangkat Daerah' },
                        { nama: 'profiles', total: cloudStatus.counts.profiles, ket: 'Akun Administrator & 27 Operator PD' },
                        { nama: 'variabel_penilaian', total: cloudStatus.counts.variabelPenilaian, ket: 'Target master: 11 Variabel' },
                        { nama: 'indikator_kematangan', total: cloudStatus.counts.indikatorKematangan, ket: 'Target master: 55 Indikator (Tingkat I–V)' },
                        { nama: 'periode_penilaian', total: cloudStatus.counts.periodePenilaian, ket: 'Periode evaluasi aktif/terkunci' },
                        { nama: 'penilaian', total: cloudStatus.counts.penilaian, ket: 'Isian penilaian per PD dan variabel' },
                        { nama: 'bukti_dukung', total: cloudStatus.counts.buktiDukung, ket: 'Dokumen bukti dukung tersimpan' },
                        { nama: 'hasil_penilaian', total: cloudStatus.counts.hasilPenilaian, ket: 'Rekap skor & level staging area' },
                        { nama: 'riwayat_aktivitas', total: cloudStatus.counts.riwayatAktivitas, ket: 'Catatan audit perubahan data' },
                      ].map((row) => (
                        <tr key={row.nama}>
                          <td className="py-2 px-4 font-mono-tabular font-semibold text-slate-900">
                            {row.nama}
                          </td>
                          <td className="py-2 px-4 text-right font-mono-tabular font-bold text-[#0B2545]">
                            {row.total}
                          </td>
                          <td className="py-2 px-4 text-slate-600">{row.ket}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}
