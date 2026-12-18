import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsResponse, MonitoringRow } from '../types/simkopd.ts';

interface AnalyticsAndGapViewProps {
  mode: 'analisis' | 'gap';
  analytics: AnalyticsResponse | null;
  monitoringRows: MonitoringRow[];
}

export function AnalyticsAndGapView({
  mode,
  analytics,
  monitoringRows,
}: AnalyticsAndGapViewProps) {
  const vars = analytics?.variableAnalysis ?? [];

  const stackedData = vars.map((v) => ({
    label: `V${v.nomorVariabel}`,
    nama: v.namaVariabel,
    'Tk. I': v.levelCounts[1] || 0,
    'Tk. II': v.levelCounts[2] || 0,
    'Tk. III': v.levelCounts[3] || 0,
    'Tk. IV': v.levelCounts[4] || 0,
    'Tk. V': v.levelCounts[5] || 0,
  }));

  const sortedByWeakest = [...vars].sort((a, b) => a.avgOfficial - b.avgOfficial);
  const lowestVars = sortedByWeakest.filter((v) => v.verifiedCount > 0).slice(0, 4);
  const highVars = vars.filter((v) => v.highLevelCount > 0);
  const lowVars = vars.filter((v) => v.lowLevelCount > 0);

  if (mode === 'analisis') {
    return (
      <div className="space-y-6">
        <div className="bg-white border border-slate-200 rounded-lg p-6">
          <div className="mb-4">
            <h3 className="text-base font-bold text-slate-900">
              Distribusi Tingkat Kematangan per Variabel (11 Variabel)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Jumlah Perangkat Daerah terverifikasi pada masing-masing tingkat kematangan I–V.
            </p>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={stackedData} margin={{ left: -12, right: 12 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend wrapperStyle={{ fontSize: 12 }} />
                <Bar dataKey="Tk. I" stackId="a" fill="#dc2626" />
                <Bar dataKey="Tk. II" stackId="a" fill="#ea580c" />
                <Bar dataKey="Tk. III" stackId="a" fill="#d97706" />
                <Bar dataKey="Tk. IV" stackId="a" fill="#2563eb" />
                <Bar dataKey="Tk. V" stackId="a" fill="#16a34a" />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h3 className="text-sm font-bold text-slate-900">
              Matriks Analisis 11 Variabel Pemerintah Provinsi Gorontalo
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                  <th className="py-3 px-4">No</th>
                  <th className="py-3 px-4">Variabel Penilaian</th>
                  <th className="py-3 px-3 text-right">Terverifikasi</th>
                  <th className="py-3 px-3 text-right">Rata-rata</th>
                  <th className="py-3 px-3 text-right">Tk. I</th>
                  <th className="py-3 px-3 text-right">Tk. II</th>
                  <th className="py-3 px-3 text-right">Tk. III</th>
                  <th className="py-3 px-3 text-right">Tk. IV</th>
                  <th className="py-3 px-3 text-right">Tk. V</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {vars.map((v) => (
                  <tr key={v.variabelId} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 tabular-nums text-slate-500">{v.nomorVariabel}</td>
                    <td className="py-2.5 px-4 font-medium text-slate-900">{v.namaVariabel}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.verifiedCount} PD</td>
                    <td className="py-2.5 px-3 text-right tabular-nums font-bold text-[#0B2545]">
                      {v.avgOfficial.toFixed(2)}
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.levelCounts[1] || 0}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.levelCounts[2] || 0}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.levelCounts[3] || 0}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.levelCounts[4] || 0}</td>
                    <td className="py-2.5 px-3 text-right tabular-nums">{v.levelCounts[5] || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    );
  }

  // MODE: GAP ANALYSIS & REKOMENDASI PEMBINAAN
  return (
    <div className="space-y-6">
      {/* Highlights */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h4 className="text-xs font-semibold text-red-700 mb-2">
            Variabel Tingkat Kematangan Terendah
          </h4>
          {lowestVars.length === 0 ? (
            <p className="text-xs text-slate-500">
              Menunggu penilaian terverifikasi untuk memetakan kesenjangan.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {lowestVars.map((v) => (
                <li key={v.variabelId} className="flex items-start justify-between gap-2">
                  <span className="text-slate-800 font-medium">
                    {v.nomorVariabel}. {v.namaVariabel}
                  </span>
                  <span className="font-mono-tabular font-bold text-red-700 shrink-0">
                    {v.avgOfficial.toFixed(2)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h4 className="text-xs font-semibold text-amber-700 mb-2">
            Variabel Masih pada Tingkat I & II
          </h4>
          {lowVars.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada variabel terverifikasi di Tingkat I–II.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {lowVars.map((v) => (
                <li key={v.variabelId} className="flex items-start justify-between gap-2">
                  <span className="text-slate-800">{v.namaVariabel}</span>
                  <span className="font-mono-tabular font-semibold text-amber-700 shrink-0">
                    {v.lowLevelCount} PD
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h4 className="text-xs font-semibold text-emerald-700 mb-2">
            Variabel Sudah Mencapai Tingkat IV & V
          </h4>
          {highVars.length === 0 ? (
            <p className="text-xs text-slate-500">
              Belum ada variabel terverifikasi yang mencapai Tingkat IV–V.
            </p>
          ) : (
            <ul className="space-y-2 text-xs">
              {highVars.map((v) => (
                <li key={v.variabelId} className="flex items-start justify-between gap-2">
                  <span className="text-slate-800">{v.namaVariabel}</span>
                  <span className="font-mono-tabular font-semibold text-emerald-700 shrink-0">
                    {v.highLevelCount} PD
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      {/* Recommendations Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200">
          <h3 className="text-sm font-bold text-slate-900">
            Prioritas Perbaikan Kelembagaan & Rekomendasi Pembinaan Biro Organisasi
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Rekomendasi awal disusun otomatis berdasarkan capaian tingkat kematangan terverifikasi
            sebagai bahan penelaahan Biro Organisasi.
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 font-semibold text-slate-600">
                <th className="py-3 px-4">No</th>
                <th className="py-3 px-4">Variabel</th>
                <th className="py-3 px-4 text-right">Rata-rata Skor</th>
                <th className="py-3 px-4 text-right">PD di Tk. I–II</th>
                <th className="py-3 px-4">Rekomendasi Pembinaan Awal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sortedByWeakest.map((v) => (
                <tr key={v.variabelId} className="hover:bg-slate-50">
                  <td className="py-2.5 px-4 tabular-nums text-slate-500">{v.nomorVariabel}</td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{v.namaVariabel}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold">
                    {v.avgOfficial > 0 ? v.avgOfficial.toFixed(2) : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-red-700 font-medium">
                    {v.lowLevelCount} PD
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">{v.rekomendasi}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* PD needing priority coaching */}
      <div className="bg-white border border-slate-200 rounded-lg p-5">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          Daftar Perangkat Daerah Memerlukan Pembinaan Prioritas (Staging Tingkat I–II)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {monitoringRows
            .filter((r) => r.statusFinal === 'selesai' && r.levelStaging > 0 && r.levelStaging <= 2)
            .map((r) => (
              <div key={r.pdId} className="p-3 border border-slate-200 rounded-lg bg-slate-50">
                <p className="font-semibold text-slate-900">{r.namaPd}</p>
                <p className="text-slate-600 mt-1">
                  Skor Resmi: <strong className="tabular-nums">{r.skorTotal}</strong> ({r.kategoriSkor})
                  · Staging: <strong>Tingkat {r.levelStaging === 1 ? 'I' : 'II'}</strong>
                </p>
              </div>
            ))}
          {monitoringRows.filter(
            (r) => r.statusFinal === 'selesai' && r.levelStaging > 0 && r.levelStaging <= 2,
          ).length === 0 && (
            <p className="text-slate-500 col-span-full">
              Belum ada PD berstatus selesai dengan level staging Tingkat I atau II.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
