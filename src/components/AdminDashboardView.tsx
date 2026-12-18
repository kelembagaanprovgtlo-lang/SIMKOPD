import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import type { AnalyticsResponse, MonitoringRow } from '../types/simkopd.ts';
import { ROMAN_LEVELS } from '../types/simkopd.ts';

interface AdminDashboardViewProps {
  monitoringRows: MonitoringRow[];
  analytics: AnalyticsResponse | null;
  onNavigate: (menu: string, pdId?: number) => void;
}

const PROGRESS_COLORS = ['#94a3b8', '#3b82f6', '#6366f1', '#0284c7', '#d97706', '#16a34a'];

export function AdminDashboardView({
  monitoringRows,
  analytics,
  onNavigate,
}: AdminDashboardViewProps) {
  const statusCounts = analytics?.statusCounts ?? {
    belum: monitoringRows.filter((r) => r.statusFinal === 'belum').length,
    proses: monitoringRows.filter((r) => r.statusFinal === 'proses').length,
    dikirim: monitoringRows.filter((r) => r.statusFinal === 'dikirim').length,
    verifikasi: monitoringRows.filter((r) => r.statusFinal === 'verifikasi').length,
    perbaikan: monitoringRows.filter((r) => r.statusFinal === 'perbaikan').length,
    selesai: monitoringRows.filter((r) => r.statusFinal === 'selesai').length,
  };

  const progressChartData = [
    { name: 'Belum Mengisi', value: statusCounts.belum },
    { name: 'Sedang Mengisi', value: statusCounts.proses },
    { name: 'Sudah Mengirim', value: statusCounts.dikirim },
    { name: 'Dalam Verifikasi', value: statusCounts.verifikasi },
    { name: 'Dikembalikan', value: statusCounts.perbaikan },
    { name: 'Selesai Diverifikasi', value: statusCounts.selesai },
  ];

  const variableChartData = (analytics?.variableAnalysis ?? []).map((v) => ({
    label: `V${v.nomorVariabel}`,
    fullName: v.namaVariabel,
    rataResmi: v.avgOfficial,
    rataSementara: v.avgFilled,
  }));

  const rankingData = [...monitoringRows]
    .sort((a, b) => (b.skorTotal || b.skorSementara) - (a.skorTotal || a.skorSementara))
    .slice(0, 12)
    .map((r) => ({
      kode: r.kodePd,
      nama: r.namaPd.length > 26 ? `${r.namaPd.slice(0, 26)}…` : r.namaPd,
      skorResmi: r.statusFinal === 'selesai' ? r.skorTotal : 0,
      skorSementara: r.skorSementara,
    }));

  const kpis = [
    { label: 'Total Perangkat Daerah', value: analytics?.totalPd ?? monitoringRows.length, tone: 'text-slate-900' },
    { label: 'Belum Mengisi', value: statusCounts.belum, tone: 'text-slate-600' },
    { label: 'Sedang Mengisi', value: statusCounts.proses, tone: 'text-blue-700' },
    { label: 'Sudah Mengirim', value: statusCounts.dikirim, tone: 'text-indigo-700' },
    { label: 'Dalam Verifikasi', value: statusCounts.verifikasi, tone: 'text-sky-700' },
    { label: 'Dikembalikan', value: statusCounts.perbaikan, tone: 'text-amber-700' },
    { label: 'Selesai Diverifikasi', value: statusCounts.selesai, tone: 'text-emerald-700' },
    {
      label: 'Rata-rata Skor Resmi',
      value: analytics?.avgTotalScore ? analytics.avgTotalScore.toFixed(1) : '0.0',
      tone: 'text-[#0B2545]',
    },
  ];

  return (
    <div className="space-y-6">
      {/* KPI Summary Grid */}
      <div className="grid grid-cols-2 sm:grid-cols-4 xl:grid-cols-8 gap-3">
        {kpis.map((k) => (
          <div
            key={k.label}
            className="bg-white border border-slate-200 rounded-lg p-4 flex flex-col justify-between"
          >
            <span className="text-xs text-slate-500 leading-snug">{k.label}</span>
            <span className={`text-2xl font-bold mt-2 tabular-nums ${k.tone}`}>{k.value}</span>
          </div>
        ))}
      </div>

      {/* Charts Row 1: Progres Pengisian, Distribusi Skor, Distribusi Level Staging */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              1. Persentase Progres Pengisian 27 PD
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('monitoring')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Lihat Tabel
            </button>
          </div>
          <div className="h-60">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={progressChartData}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={48}
                  outerRadius={80}
                  paddingAngle={2}
                >
                  {progressChartData.map((_, idx) => (
                    <Cell key={idx} fill={PROGRESS_COLORS[idx % PROGRESS_COLORS.length]} />
                  ))}
                </Pie>
                <Tooltip />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2 text-xs text-slate-600">
            {progressChartData.map((item, idx) => (
              <div key={item.name} className="flex items-center justify-between">
                <span className="truncate">{item.name}</span>
                <span
                  className="font-semibold tabular-nums"
                  style={{ color: PROGRESS_COLORS[idx % PROGRESS_COLORS.length] }}
                >
                  {item.value}
                </span>
              </div>
            ))}
          </div>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            2. Distribusi Kategori Skor Kematangan
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.categoryCounts ?? []} margin={{ left: -16, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="kategori" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Jumlah PD" radius={[4, 4, 0, 0]}>
                  {(analytics?.categoryCounts ?? []).map((entry, idx) => (
                    <Cell key={idx} fill={entry.color || '#2563eb'} />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Hanya menghitung PD dengan 11 variabel terverifikasi resmi.
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-lg p-5">
          <h3 className="text-sm font-semibold text-slate-900 mb-4">
            3. Distribusi Level Kematangan (Staging Area)
          </h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={analytics?.stagingCounts ?? []} margin={{ left: -16, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="level" tick={{ fontSize: 11 }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="jumlah" name="Jumlah PD" fill="#0B2545" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <p className="text-xs text-slate-500 mt-2">
            Level staging ditentukan berdasarkan nilai terendah dari 11 variabel.
          </p>
        </div>
      </div>

      {/* Charts Row 2: 11 Variable Comparison + Ranking Antar-PD */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-5 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              4. Perbandingan Skor 11 Variabel
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('analisis')}
              className="text-xs font-medium text-blue-700 hover:underline whitespace-nowrap"
            >
              Analisis Detail
            </button>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <RadarChart data={variableChartData}>
                <PolarGrid stroke="#cbd5e1" />
                <PolarAngleAxis dataKey="label" tick={{ fontSize: 11 }} />
                <PolarRadiusAxis domain={[0, 5]} tick={{ fontSize: 10 }} />
                <Radar
                  name="Rata-rata Resmi"
                  dataKey="rataResmi"
                  stroke="#0B2545"
                  fill="#0B2545"
                  fillOpacity={0.28}
                />
                <Radar
                  name="Rata-rata Pengisian"
                  dataKey="rataSementara"
                  stroke="#C59B27"
                  fill="#C59B27"
                  fillOpacity={0.18}
                />
                <Tooltip />
              </RadarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="lg:col-span-7 bg-white border border-slate-200 rounded-lg p-5">
          <div className="flex items-center justify-between mb-4">
            <h3 className="text-sm font-semibold text-slate-900">
              5. Peringkat Kematangan Organisasi Antar-PD
            </h3>
            <span className="text-xs text-slate-500">Skor Resmi vs Skor Sementara (Maks. 55)</span>
          </div>
          <div className="h-80">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={rankingData}
                layout="vertical"
                margin={{ left: 10, right: 16, top: 4, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis type="number" domain={[0, 55]} tick={{ fontSize: 11 }} />
                <YAxis type="category" dataKey="kode" width={54} tick={{ fontSize: 11 }} />
                <Tooltip />
                <Bar dataKey="skorResmi" name="Skor Resmi" fill="#0B2545" radius={[0, 3, 3, 0]} />
                <Bar
                  dataKey="skorSementara"
                  name="Skor Sementara"
                  fill="#93c5fd"
                  radius={[0, 3, 3, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Quick Pending Verification Table */}
      <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
        <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
          <div>
            <h3 className="text-sm font-semibold text-slate-900">
              Antrean Verifikasi & Monitoring Cepat
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Klik baris perangkat daerah untuk memeriksa dokumen bukti dukung dan menetapkan hasil verifikasi.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('verifikasi')}
            className="px-3.5 py-2 bg-[#0B2545] text-white text-xs font-semibold rounded-lg hover:bg-[#13315C] whitespace-nowrap shrink-0"
          >
            Buka Menu Verifikasi
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                <th className="py-2.5 px-4">Kode</th>
                <th className="py-2.5 px-4">Perangkat Daerah</th>
                <th className="py-2.5 px-4 text-right">Progres</th>
                <th className="py-2.5 px-4 text-right">Skor Resmi</th>
                <th className="py-2.5 px-4">Kategori</th>
                <th className="py-2.5 px-4">Level Staging</th>
                <th className="py-2.5 px-4">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {monitoringRows.slice(0, 8).map((row) => (
                <tr
                  key={row.pdId}
                  onClick={() => onNavigate('verifikasi', row.pdId)}
                  className="hover:bg-blue-50/40 cursor-pointer transition-colors"
                >
                  <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-600">
                    {row.kodePd}
                  </td>
                  <td className="py-2.5 px-4 font-medium text-slate-900">{row.namaPd}</td>
                  <td className="py-2.5 px-4 text-right tabular-nums text-slate-700">
                    {row.progres}%
                  </td>
                  <td className="py-2.5 px-4 text-right tabular-nums font-semibold text-slate-900">
                    {row.statusFinal === 'selesai' ? row.skorTotal : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-slate-700">
                    {row.statusFinal === 'selesai' ? row.kategoriSkor : '-'}
                  </td>
                  <td className="py-2.5 px-4 tabular-nums text-slate-700">
                    {row.statusFinal === 'selesai' && row.levelStaging > 0
                      ? `Tingkat ${ROMAN_LEVELS[row.levelStaging]}`
                      : '-'}
                  </td>
                  <td className="py-2.5 px-4 text-xs font-medium capitalize text-slate-700">
                    {row.statusFinal}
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
