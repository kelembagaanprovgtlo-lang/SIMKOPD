import React, { useState } from 'react';
import { FileSpreadsheet, KeyRound, Plus, Search, Trash2, Upload, UserCheck, UserX } from 'lucide-react';
import * as XLSX from 'xlsx';
import { apiDelete, apiPost, apiPut } from '../lib/apiClient.ts';
import type { AccountItem, MonitoringRow, PerangkatDaerahItem } from '../types/simkopd.ts';

interface PdAndAccountManagerProps {
  mode: 'pd' | 'accounts';
  pdList: PerangkatDaerahItem[];
  monitoringRows: MonitoringRow[];
  accounts: AccountItem[];
  onRefresh: () => Promise<void>;
}

export function PdAndAccountManager({
  mode,
  pdList,
  monitoringRows,
  accounts,
  onRefresh,
}: PdAndAccountManagerProps) {
  const [search, setSearch] = useState('');
  const [notice, setNotice] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  // PD form state
  const [editingPd, setEditingPd] = useState<PerangkatDaerahItem | null>(null);
  const [showPdForm, setShowPdForm] = useState(false);
  const [pdForm, setPdForm] = useState({
    kodePd: '',
    namaPd: '',
    kepalaPd: '',
    nipKepalaPd: '',
    namaOperator: '',
    email: '',
    telepon: '',
    alamat: '',
    status: 'aktif' as 'aktif' | 'nonaktif',
  });

  // Account form / modal state
  const [showAccForm, setShowAccForm] = useState(false);
  const [accForm, setAccForm] = useState({
    username: '',
    fullName: '',
    email: '',
    role: 'operator' as 'admin' | 'operator',
    pdId: '',
    password: '',
  });
  const [resetTarget, setResetTarget] = useState<AccountItem | null>(null);
  const [resetPasswordVal, setResetPasswordVal] = useState('');
  const [bulkPassword, setBulkPassword] = useState('');
  const [showBulkModal, setShowBulkModal] = useState(false);

  const monitoringMap = new Map(monitoringRows.map((m) => [m.pdId, m]));
  const accountByPd = new Map(accounts.filter((a) => a.pdId).map((a) => [a.pdId!, a]));

  const filteredPds = pdList.filter(
    (p) =>
      p.namaPd.toLowerCase().includes(search.toLowerCase()) ||
      p.kodePd.toLowerCase().includes(search.toLowerCase()),
  );

  const filteredAccounts = accounts.filter(
    (a) =>
      a.username.toLowerCase().includes(search.toLowerCase()) ||
      a.fullName.toLowerCase().includes(search.toLowerCase()) ||
      a.pdNama.toLowerCase().includes(search.toLowerCase()),
  );

  const openCreatePd = () => {
    setEditingPd(null);
    setPdForm({
      kodePd: `PD-${String(pdList.length + 1).padStart(2, '0')}`,
      namaPd: '',
      kepalaPd: '',
      nipKepalaPd: '',
      namaOperator: '',
      email: '',
      telepon: '',
      alamat: '',
      status: 'aktif',
    });
    setShowPdForm(true);
  };

  const openEditPd = (pd: PerangkatDaerahItem) => {
    setEditingPd(pd);
    setPdForm({
      kodePd: pd.kodePd,
      namaPd: pd.namaPd,
      kepalaPd: pd.kepalaPd,
      nipKepalaPd: pd.nipKepalaPd,
      namaOperator: pd.namaOperator,
      email: pd.email,
      telepon: pd.telepon,
      alamat: pd.alamat,
      status: pd.status,
    });
    setShowPdForm(true);
  };

  const handleSavePd = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      if (editingPd) {
        await apiPut(`/api/pd/${editingPd.id}`, pdForm);
        setNotice(`Data ${pdForm.namaPd} berhasil diperbarui.`);
      } else {
        await apiPost('/api/pd', pdForm);
        setNotice(`Perangkat Daerah ${pdForm.namaPd} berhasil ditambahkan.`);
      }
      setShowPdForm(false);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menyimpan Perangkat Daerah.');
    } finally {
      setBusy(false);
    }
  };

  const handleDeletePd = async (pd: PerangkatDaerahItem) => {
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await apiDelete(`/api/pd/${pd.id}`);
      setNotice(`Perangkat Daerah ${pd.namaPd} dihapus.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal menghapus Perangkat Daerah.');
    } finally {
      setBusy(false);
    }
  };

  const handleExcelImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setNotice('');
    setBusy(true);
    try {
      const buf = await file.arrayBuffer();
      const wb = XLSX.read(buf);
      const sheet = wb.Sheets[wb.SheetNames[0]];
      const rows = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet);
      const res = await apiPost<{ importedCount: number }>('/api/pd/import', { rows });
      setNotice(`Berhasil mengimpor ${res.importedCount} baris Perangkat Daerah dari Excel.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membaca berkas Excel.');
    } finally {
      setBusy(false);
      e.target.value = '';
    }
  };

  const handleDownloadTemplate = () => {
    const sample = pdList.map((p) => ({
      kodePd: p.kodePd,
      namaPd: p.namaPd,
      kepalaPd: p.kepalaPd,
      namaOperator: p.namaOperator,
      email: p.email,
      status: p.status,
    }));
    const ws = XLSX.utils.json_to_sheet(sample);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, 'Template_PD');
    XLSX.writeFile(wb, 'Template_Import_27_PD_SIMKOPD.xlsx');
  };

  const handleCreateAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNotice('');
    setBusy(true);
    try {
      await apiPost('/api/accounts', {
        ...accForm,
        pdId: accForm.role === 'operator' && accForm.pdId ? Number(accForm.pdId) : null,
      });
      setNotice(`Akun ${accForm.username} berhasil dibuat.`);
      setShowAccForm(false);
      setAccForm({ username: '', fullName: '', email: '', role: 'operator', pdId: '', password: '' });
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat akun pengguna.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleAccount = async (acc: AccountItem) => {
    setError('');
    setBusy(true);
    try {
      await apiPut(`/api/accounts/${acc.id}`, { isActive: !acc.isActive });
      setNotice(`Status akun ${acc.username} diperbarui.`);
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengubah status akun.');
    } finally {
      setBusy(false);
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!resetTarget) return;
    setError('');
    setBusy(true);
    try {
      await apiPut(`/api/accounts/${resetTarget.id}`, { password: resetPasswordVal });
      setNotice(`Password akun ${resetTarget.username} berhasil diperbarui.`);
      setResetTarget(null);
      setResetPasswordVal('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memperbarui password.');
    } finally {
      setBusy(false);
    }
  };

  const handleBulkPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiPost<{ updatedCount: number }>('/api/accounts/bulk-password', {
        password: bulkPassword,
        onlyUnset: false,
      });
      setNotice(`Kata sandi ${res.updatedCount} akun operator PD berhasil diperbarui.`);
      setShowBulkModal(false);
      setBulkPassword('');
      await onRefresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal mengatur kata sandi massal.');
    } finally {
      setBusy(false);
    }
  };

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

      {/* Toolbar */}
      <div className="bg-white border border-slate-200 rounded-lg p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-60 max-w-sm">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={mode === 'pd' ? 'Cari kode atau nama PD...' : 'Cari username atau nama PD...'}
            className="w-full pl-9 pr-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {mode === 'pd' ? (
            <>
              <button
                type="button"
                onClick={handleDownloadTemplate}
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <FileSpreadsheet className="w-4 h-4" />
                <span>Unduh Template Excel</span>
              </button>
              <label className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 cursor-pointer whitespace-nowrap">
                <Upload className="w-4 h-4" />
                <span>Impor Excel</span>
                <input
                  type="file"
                  accept=".xlsx,.xls"
                  onChange={handleExcelImport}
                  className="hidden"
                />
              </label>
              <button
                type="button"
                onClick={openCreatePd}
                className="px-4 py-2 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Tambah PD</span>
              </button>
            </>
          ) : (
            <>
              <button
                type="button"
                onClick={() => setShowBulkModal(true)}
                className="px-3.5 py-2 border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <KeyRound className="w-4 h-4" />
                <span>Atur Password Massal 27 PD</span>
              </button>
              <button
                type="button"
                onClick={() => setShowAccForm(true)}
                className="px-4 py-2 bg-[#0B2545] hover:bg-[#13315C] text-white text-xs font-semibold rounded-lg flex items-center gap-1.5 whitespace-nowrap"
              >
                <Plus className="w-4 h-4" />
                <span>Buat Akun Baru</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Data Table */}
      {mode === 'pd' ? (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">No</th>
                  <th className="py-3 px-4">Kode PD</th>
                  <th className="py-3 px-4">Nama Perangkat Daerah</th>
                  <th className="py-3 px-4">Kepala PD</th>
                  <th className="py-3 px-4">Operator</th>
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Status Akun</th>
                  <th className="py-3 px-4">Status Penilaian</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredPds.map((pd, idx) => {
                  const mon = monitoringMap.get(pd.id);
                  const acc = accountByPd.get(pd.id);
                  return (
                    <tr key={pd.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-4 tabular-nums text-slate-500">{idx + 1}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs font-medium text-slate-700">
                        {pd.kodePd}
                      </td>
                      <td className="py-2.5 px-4 font-medium text-slate-900">{pd.namaPd}</td>
                      <td className="py-2.5 px-4 text-slate-600">{pd.kepalaPd || '-'}</td>
                      <td className="py-2.5 px-4 text-slate-600">{pd.namaOperator || '-'}</td>
                      <td className="py-2.5 px-4 font-mono-tabular text-xs text-slate-700">
                        {acc?.username ?? '-'}
                      </td>
                      <td className="py-2.5 px-4 text-xs font-medium">
                        {pd.status === 'aktif' ? (
                          <span className="text-emerald-700">Aktif</span>
                        ) : (
                          <span className="text-red-700">Nonaktif</span>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-xs text-slate-700 capitalize">
                        {mon?.statusFinal ?? 'belum'} ({mon?.progres ?? 0}%)
                      </td>
                      <td className="py-2.5 px-4 text-right space-x-2 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => openEditPd(pd)}
                          className="text-xs font-medium text-blue-700 hover:underline"
                        >
                          Ubah
                        </button>
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleDeletePd(pd)}
                          className="text-xs font-medium text-red-600 hover:underline inline-flex items-center gap-0.5"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-sm">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">Username</th>
                  <th className="py-3 px-4">Nama Lengkap</th>
                  <th className="py-3 px-4">Perangkat Daerah</th>
                  <th className="py-3 px-4">Peran</th>
                  <th className="py-3 px-4">Email</th>
                  <th className="py-3 px-4">Kredensial</th>
                  <th className="py-3 px-4">Status</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredAccounts.map((acc) => (
                  <tr key={acc.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-4 font-mono-tabular font-semibold text-slate-900">
                      {acc.username}
                    </td>
                    <td className="py-2.5 px-4 text-slate-800">{acc.fullName}</td>
                    <td className="py-2.5 px-4 text-slate-600">
                      {acc.pdKode ? `${acc.pdKode} · ` : ''}
                      {acc.pdNama}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium uppercase text-slate-700">
                      {acc.role === 'admin' ? 'Admin Biro' : 'Operator PD'}
                    </td>
                    <td className="py-2.5 px-4 text-xs text-slate-600">{acc.email || '-'}</td>
                    <td className="py-2.5 px-4 text-xs">
                      {acc.hasPassword ? (
                        <span className="text-emerald-700 font-medium">Password Terenkripsi</span>
                      ) : (
                        <span className="text-amber-700 font-medium">Belum Diatur</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-xs font-medium">
                      {acc.isActive ? (
                        <span className="text-emerald-700">Aktif</span>
                      ) : (
                        <span className="text-red-700">Nonaktif</span>
                      )}
                    </td>
                    <td className="py-2.5 px-4 text-right space-x-3 whitespace-nowrap">
                      <button
                        type="button"
                        onClick={() => {
                          setResetTarget(acc);
                          setResetPasswordVal('');
                        }}
                        className="text-xs font-medium text-blue-700 hover:underline inline-flex items-center gap-1"
                      >
                        <KeyRound className="w-3.5 h-3.5" />
                        <span>Atur Password</span>
                      </button>
                      {acc.role !== 'admin' && (
                        <button
                          type="button"
                          disabled={busy}
                          onClick={() => handleToggleAccount(acc)}
                          className="text-xs font-medium text-slate-700 hover:underline inline-flex items-center gap-1"
                        >
                          {acc.isActive ? (
                            <>
                              <UserX className="w-3.5 h-3.5 text-red-600" />
                              <span>Nonaktifkan</span>
                            </>
                          ) : (
                            <>
                              <UserCheck className="w-3.5 h-3.5 text-emerald-600" />
                              <span>Aktifkan</span>
                            </>
                          )}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Modal Form PD */}
      {showPdForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleSavePd}
            className="bg-white border border-slate-200 rounded-xl max-w-lg w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">
              {editingPd ? 'Ubah Data Perangkat Daerah' : 'Tambah Perangkat Daerah'}
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kode PD</label>
                <input
                  type="text"
                  value={pdForm.kodePd}
                  onChange={(e) => setPdForm({ ...pdForm, kodePd: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
                <select
                  value={pdForm.status}
                  onChange={(e) =>
                    setPdForm({ ...pdForm, status: e.target.value as 'aktif' | 'nonaktif' })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="aktif">Aktif</option>
                  <option value="nonaktif">Nonaktif</option>
                </select>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Nama Perangkat Daerah
              </label>
              <input
                type="text"
                value={pdForm.namaPd}
                onChange={(e) => setPdForm({ ...pdForm, namaPd: e.target.value })}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Kepala PD</label>
                <input
                  type="text"
                  value={pdForm.kepalaPd}
                  onChange={(e) => setPdForm({ ...pdForm, kepalaPd: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Nama Operator
                </label>
                <input
                  type="text"
                  value={pdForm.namaOperator}
                  onChange={(e) => setPdForm({ ...pdForm, namaOperator: e.target.value })}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={pdForm.email}
                onChange={(e) => setPdForm({ ...pdForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowPdForm(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm text-slate-700"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-[#0B2545] text-white rounded-lg text-sm font-semibold"
              >
                Simpan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Create Account */}
      {showAccForm && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleCreateAccount}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-lg font-bold text-slate-900">Buat Akun Pengguna Baru</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Username</label>
                <input
                  type="text"
                  value={accForm.username}
                  onChange={(e) => setAccForm({ ...accForm, username: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">Peran</label>
                <select
                  value={accForm.role}
                  onChange={(e) =>
                    setAccForm({ ...accForm, role: e.target.value as 'admin' | 'operator' })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="operator">Operator PD</option>
                  <option value="admin">Admin Biro</option>
                </select>
              </div>
            </div>
            {accForm.role === 'operator' && (
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Perangkat Daerah
                </label>
                <select
                  value={accForm.pdId}
                  onChange={(e) => setAccForm({ ...accForm, pdId: e.target.value })}
                  required
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
                >
                  <option value="">-- Pilih Perangkat Daerah --</option>
                  {pdList.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.kodePd} — {p.namaPd}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Nama Lengkap</label>
              <input
                type="text"
                value={accForm.fullName}
                onChange={(e) => setAccForm({ ...accForm, fullName: e.target.value })}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">Email</label>
              <input
                type="email"
                value={accForm.email}
                onChange={(e) => setAccForm({ ...accForm, email: e.target.value })}
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password (min. 6 karakter)
              </label>
              <input
                type="password"
                value={accForm.password}
                onChange={(e) => setAccForm({ ...accForm, password: e.target.value })}
                minLength={6}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAccForm(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-[#0B2545] text-white rounded-lg text-sm font-semibold"
              >
                Simpan Akun
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Reset Single Password */}
      {resetTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleResetPassword}
            className="bg-white border border-slate-200 rounded-xl max-w-sm w-full p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              Atur Password: {resetTarget.username}
            </h3>
            <p className="text-xs text-slate-500">{resetTarget.pdNama}</p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Baru (minimal 6 karakter)
              </label>
              <input
                type="password"
                value={resetPasswordVal}
                onChange={(e) => setResetPasswordVal(e.target.value)}
                minLength={6}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setResetTarget(null)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-[#0B2545] text-white rounded-lg text-sm font-semibold"
              >
                Simpan Password
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Modal Bulk Password */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 flex items-center justify-center p-4">
          <form
            onSubmit={handleBulkPassword}
            className="bg-white border border-slate-200 rounded-xl max-w-md w-full p-6 space-y-4"
          >
            <h3 className="text-base font-bold text-slate-900">
              Atur Password Massal untuk 27 Akun PD
            </h3>
            <p className="text-xs text-slate-600 leading-relaxed">
              Seluruh akun Operator Perangkat Daerah (pd01–pd27) akan diberi password awal terenkripsi
              sesuai isian di bawah ini. Operator dapat mengubahnya setelah login.
            </p>
            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1">
                Password Massal (minimal 6 karakter)
              </label>
              <input
                type="password"
                value={bulkPassword}
                onChange={(e) => setBulkPassword(e.target.value)}
                minLength={6}
                required
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-lg"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="px-4 py-2 border border-slate-300 rounded-lg text-sm"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={busy}
                className="px-4 py-2 bg-[#0B2545] text-white rounded-lg text-sm font-semibold"
              >
                Terapkan ke 27 PD
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
