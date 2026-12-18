import { useCallback, useEffect, useState } from 'react';
import {
  Activity,
  Award,
  BarChart3,
  Building2,
  CalendarDays,
  ClipboardCheck,
  Download,
  FileCheck2,
  FileText,
  FolderUp,
  History,
  LayoutDashboard,
  ListChecks,
  LogOut,
  Menu,
  MessageSquareWarning,
  Settings,
  Sliders,
  TrendingDown,
  UserCircle,
  Users,
  X,
} from 'lucide-react';
import { onAuthStateChanged } from 'firebase/auth';
import { apiGet, setSessionToken } from './lib/apiClient.ts';
import { auth, logOutFirebase } from './lib/firebase.ts';
import type {
  AccountItem,
  ActivityLogItem,
  AnalyticsResponse,
  AssessmentBundleItem,
  ClassificationBand,
  HasilPenilaianItem,
  MonitoringRow,
  PerangkatDaerahItem,
  PeriodeItem,
  UserProfile,
  VariabelItem,
} from './types/simkopd.ts';
import { GorontaloLogo } from './components/GorontaloLogo.tsx';
import { LoginPage } from './components/LoginPage.tsx';
import { AdminDashboardView } from './components/AdminDashboardView.tsx';
import { PdAndAccountManager } from './components/PdAndAccountManager.tsx';
import { MonitoringAndVerification } from './components/MonitoringAndVerification.tsx';
import { AssessmentWorkspace } from './components/AssessmentWorkspace.tsx';
import { AnalyticsAndGapView } from './components/AnalyticsAndGapView.tsx';
import { ReportsAndAdminTools } from './components/ReportsAndAdminTools.tsx';
import { OperatorPortalViews } from './components/OperatorPortalViews.tsx';

const ADMIN_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'pd', label: 'Data Perangkat Daerah', icon: Building2 },
  { id: 'accounts', label: 'Manajemen Akun', icon: Users },
  { id: 'periode', label: 'Periode Penilaian', icon: CalendarDays },
  { id: 'monitoring', label: 'Monitoring Pengisian', icon: Activity },
  { id: 'verifikasi', label: 'Verifikasi Penilaian', icon: FileCheck2 },
  { id: 'analisis', label: 'Analisis Kematangan', icon: BarChart3 },
  { id: 'gap', label: 'Gap Analysis', icon: TrendingDown },
  { id: 'laporan', label: 'Laporan', icon: FileText },
  { id: 'variabel', label: 'Master Variabel', icon: ListChecks },
  { id: 'riwayat', label: 'Riwayat Aktivitas', icon: History },
  { id: 'pengaturan', label: 'Pengaturan', icon: Settings },
];

const OPERATOR_NAV = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'identitas', label: 'Identitas Perangkat Daerah', icon: Building2 },
  { id: 'penilaian', label: 'Penilaian 11 Variabel', icon: ClipboardCheck },
  { id: 'upload', label: 'Upload Bukti Dukung', icon: FolderUp },
  { id: 'hasil', label: 'Hasil Penilaian', icon: Award },
  { id: 'catatan', label: 'Catatan Verifikasi', icon: MessageSquareWarning },
  { id: 'laporan', label: 'Unduh Laporan', icon: Download },
  { id: 'profil', label: 'Profil Akun', icon: UserCircle },
];

export default function App() {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [userPd, setUserPd] = useState<PerangkatDaerahItem | null>(null);
  const [booting, setBooting] = useState(true);

  const [activeMenu, setActiveMenu] = useState('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  // Shared domain data
  const [periodes, setPeriodes] = useState<PeriodeItem[]>([]);
  const [selectedPeriodeId, setSelectedPeriodeId] = useState<number>(0);
  const [pdList, setPdList] = useState<PerangkatDaerahItem[]>([]);
  const [accounts, setAccounts] = useState<AccountItem[]>([]);
  const [monitoringRows, setMonitoringRows] = useState<MonitoringRow[]>([]);
  const [analytics, setAnalytics] = useState<AnalyticsResponse | null>(null);
  const [variabels, setVariabels] = useState<VariabelItem[]>([]);
  const [logs, setLogs] = useState<ActivityLogItem[]>([]);
  const [bands, setBands] = useState<ClassificationBand[]>([]);

  // Operator assessment bundle
  const [operatorBundle, setOperatorBundle] = useState<{
    pd: PerangkatDaerahItem;
    periode: PeriodeItem;
    items: AssessmentBundleItem[];
    hasil: HasilPenilaianItem;
  } | null>(null);

  const [inspectPdId, setInspectPdId] = useState<number | null>(null);
  const [dataError, setDataError] = useState('');

  // Restore Firebase Google session if present
  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (fbUser) => {
      if (fbUser && !user) {
        try {
          const me = await apiGet<{ user: UserProfile; pd: PerangkatDaerahItem | null }>(
            '/api/auth/me',
          );
          setUser(me.user);
          setUserPd(me.pd);
        } catch {
          // Not registered or token invalid
        }
      }
      setBooting(false);
    });
    return () => unsub();
  }, []);

  const loadWorkspaceData = useCallback(async () => {
    if (!user) return;
    setDataError('');
    try {
      const [periodesRes, varsRes, settingsRes, pdRes, logsRes] = await Promise.all([
        apiGet<{ periodes: PeriodeItem[] }>('/api/periodes'),
        apiGet<{ variabels: VariabelItem[] }>('/api/variabels'),
        apiGet<{ classificationBands: ClassificationBand[] }>('/api/settings'),
        apiGet<{ perangkatDaerah: PerangkatDaerahItem[] }>('/api/pd'),
        apiGet<{ logs: ActivityLogItem[] }>('/api/logs'),
      ]);

      setPeriodes(periodesRes.periodes);
      setVariabels(varsRes.variabels);
      setBands(settingsRes.classificationBands);
      setPdList(pdRes.perangkatDaerah);
      setLogs(logsRes.logs);

      const activePeriode =
        periodesRes.periodes.find((p) => p.id === selectedPeriodeId) ||
        periodesRes.periodes.find((p) => p.status === 'aktif') ||
        periodesRes.periodes[0];

      const pId = activePeriode?.id ?? 0;
      if (pId && pId !== selectedPeriodeId) {
        setSelectedPeriodeId(pId);
      }

      if (user.role === 'admin') {
        const [accRes, monRes, anaRes] = await Promise.all([
          apiGet<{ accounts: AccountItem[] }>('/api/accounts'),
          apiGet<{ rows: MonitoringRow[] }>(`/api/monitoring?periodeId=${pId}`),
          apiGet<AnalyticsResponse>(`/api/analytics?periodeId=${pId}`),
        ]);
        setAccounts(accRes.accounts);
        setMonitoringRows(monRes.rows);
        setAnalytics(anaRes);
      } else if (user.pdId && pId) {
        const penRes = await apiGet<{
          pd: PerangkatDaerahItem;
          periode: PeriodeItem;
          items: AssessmentBundleItem[];
          hasil: HasilPenilaianItem;
        }>(`/api/penilaian?pdId=${user.pdId}&periodeId=${pId}`);
        setOperatorBundle(penRes);
        setUserPd(penRes.pd);
      }
    } catch (err) {
      setDataError(err instanceof Error ? err.message : 'Gagal memuat data workspace.');
    }
  }, [user, selectedPeriodeId]);

  useEffect(() => {
    if (user) {
      loadWorkspaceData();
    }
  }, [user, loadWorkspaceData]);

  const handleLoginSuccess = (loggedUser: UserProfile, pd: PerangkatDaerahItem | null) => {
    setUser(loggedUser);
    setUserPd(pd);
    setActiveMenu('dashboard');
  };

  const handleLogout = async () => {
    setSessionToken(null);
    await logOutFirebase().catch(() => undefined);
    setUser(null);
    setUserPd(null);
    setOperatorBundle(null);
  };

  if (booting) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center text-sm text-slate-600">
        Memuat SIMKOPD Provinsi Gorontalo...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onLoginSuccess={handleLoginSuccess} />;
  }

  const navItems = user.role === 'admin' ? ADMIN_NAV : OPERATOR_NAV;
  const currentNav = navItems.find((n) => n.id === activeMenu) ?? navItems[0];
  const activePeriode = periodes.find((p) => p.id === selectedPeriodeId) || periodes[0];

  const handleNavigate = (menu: string, pdId?: number) => {
    setActiveMenu(menu);
    if (pdId) setInspectPdId(pdId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="min-h-screen bg-[#F4F6F9] flex">
      {/* Desktop Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-40 w-64 bg-[#0B2545] text-white flex flex-col transition-transform duration-200 lg:static lg:translate-x-0 no-print ${
          mobileMenuOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <GorontaloLogo className="w-10 h-10 shrink-0" />
            <div className="min-w-0">
              <p className="text-[11px] font-medium text-[#E2B842] truncate">
                Pemprov Gorontalo
              </p>
              <p className="text-base font-bold tracking-tight text-white truncate">SIMKOPD</p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setMobileMenuOpen(false)}
            className="lg:hidden p-1 text-slate-300 hover:text-white"
            aria-label="Tutup menu"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="px-5 py-3 border-b border-white/10 text-xs">
          <p className="text-slate-400">
            {user.role === 'admin' ? 'Administrator Biro Organisasi' : 'Operator Perangkat Daerah'}
          </p>
          <p className="font-semibold text-white truncate mt-0.5">
            {user.role === 'admin' ? user.fullName : userPd?.namaPd ?? user.fullName}
          </p>
        </div>

        <nav className="flex-1 overflow-y-auto py-3 px-3 space-y-0.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeMenu === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavigate(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-colors text-left ${
                  active
                    ? 'bg-white/15 text-white font-semibold'
                    : 'text-slate-300 hover:bg-white/10 hover:text-white'
                }`}
              >
                <Icon className={`w-4 h-4 shrink-0 ${active ? 'text-[#E2B842]' : 'text-slate-400'}`} />
                <span className="truncate">{item.label}</span>
              </button>
            );
          })}
        </nav>

        <div className="p-3 border-t border-white/10">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4" />
            <span>Keluar Aplikasi</span>
          </button>
        </div>
      </aside>

      {/* Mobile overlay */}
      {mobileMenuOpen && (
        <div
          className="fixed inset-0 z-30 bg-slate-900/50 lg:hidden"
          onClick={() => setMobileMenuOpen(false)}
        />
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar Contract */}
        <header className="bg-white border-b border-slate-200 px-4 lg:px-8 py-3.5 flex items-center justify-between gap-4 no-print">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              className="lg:hidden p-2 border border-slate-200 rounded-lg text-slate-700"
              aria-label="Buka menu"
            >
              <Menu className="w-4 h-4" />
            </button>
            <div className="min-w-0">
              <p className="text-xs text-slate-500 truncate">
                SIMKOPD · Biro Organisasi Setda Provinsi Gorontalo
              </p>
              <h1 className="text-base lg:text-lg font-bold text-slate-900 truncate">
                {currentNav.label}
              </h1>
            </div>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {periodes.length > 0 && (
              <select
                value={selectedPeriodeId}
                onChange={(e) => setSelectedPeriodeId(Number(e.target.value))}
                aria-label="Pilih Periode Penilaian"
                className="px-3 py-1.5 text-xs font-medium border border-slate-300 rounded-lg bg-white text-slate-800 max-w-52 truncate"
              >
                {periodes.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.tahun} — {p.namaPeriode} ({p.status})
                  </option>
                ))}
              </select>
            )}
          </div>
        </header>

        {/* Viewport Body */}
        <main className="flex-1 p-4 lg:p-8 max-w-7xl w-full mx-auto">
          {dataError && (
            <div className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">
              {dataError}
            </div>
          )}

          {user.role === 'admin' ? (
            <>
              {activeMenu === 'dashboard' && (
                <AdminDashboardView
                  monitoringRows={monitoringRows}
                  analytics={analytics}
                  onNavigate={handleNavigate}
                />
              )}
              {(activeMenu === 'pd' || activeMenu === 'accounts') && (
                <PdAndAccountManager
                  mode={activeMenu === 'pd' ? 'pd' : 'accounts'}
                  pdList={pdList}
                  monitoringRows={monitoringRows}
                  accounts={accounts}
                  onRefresh={loadWorkspaceData}
                />
              )}
              {(activeMenu === 'monitoring' || activeMenu === 'verifikasi') && (
                <MonitoringAndVerification
                  mode={activeMenu === 'monitoring' ? 'monitoring' : 'verifikasi'}
                  periodeId={selectedPeriodeId}
                  monitoringRows={monitoringRows}
                  initialPdId={inspectPdId}
                  onRefresh={loadWorkspaceData}
                />
              )}
              {(activeMenu === 'analisis' || activeMenu === 'gap') && (
                <AnalyticsAndGapView
                  mode={activeMenu === 'analisis' ? 'analisis' : 'gap'}
                  analytics={analytics}
                  monitoringRows={monitoringRows}
                />
              )}
              {(activeMenu === 'laporan' ||
                activeMenu === 'periode' ||
                activeMenu === 'variabel' ||
                activeMenu === 'riwayat' ||
                activeMenu === 'pengaturan') && (
                <ReportsAndAdminTools
                  section={activeMenu}
                  periodes={periodes}
                  activePeriode={activePeriode}
                  pdList={pdList}
                  monitoringRows={monitoringRows}
                  analytics={analytics}
                  variabels={variabels}
                  logs={logs}
                  bands={bands}
                  onRefresh={loadWorkspaceData}
                />
              )}
            </>
          ) : (
            <>
              {(activeMenu === 'dashboard' ||
                activeMenu === 'identitas' ||
                activeMenu === 'hasil' ||
                activeMenu === 'catatan' ||
                activeMenu === 'laporan' ||
                activeMenu === 'profil') && (
                <OperatorPortalViews
                  section={activeMenu}
                  user={user}
                  pd={operatorBundle?.pd ?? userPd ?? undefined}
                  periode={operatorBundle?.periode ?? activePeriode}
                  items={operatorBundle?.items ?? []}
                  hasil={operatorBundle?.hasil}
                  onRefresh={loadWorkspaceData}
                  onNavigate={handleNavigate}
                />
              )}
              {(activeMenu === 'penilaian' || activeMenu === 'upload') && (
                <AssessmentWorkspace
                  pd={operatorBundle?.pd ?? userPd ?? undefined}
                  periode={operatorBundle?.periode ?? activePeriode}
                  items={operatorBundle?.items ?? []}
                  hasil={operatorBundle?.hasil}
                  focusSection={activeMenu === 'upload' ? 'upload' : 'penilaian'}
                  onRefresh={loadWorkspaceData}
                />
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
