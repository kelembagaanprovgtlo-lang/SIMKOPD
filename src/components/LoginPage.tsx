import React, { useEffect, useState } from 'react';
import { Lock, LogIn, ShieldCheck, User } from 'lucide-react';
import { apiGet, apiPost, setSessionToken } from '../lib/apiClient.ts';
import { signInWithGoogle } from '../lib/firebase.ts';
import type { PerangkatDaerahItem, UserProfile } from '../types/simkopd.ts';
import { GorontaloLogo } from './GorontaloLogo.tsx';

interface LoginPageProps {
  onLoginSuccess: (user: UserProfile, pd: PerangkatDaerahItem | null) => void;
}

export function LoginPage({ onLoginSuccess }: LoginPageProps) {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const [adminClaimed, setAdminClaimed] = useState<boolean | null>(null);
  const [claimMode, setClaimMode] = useState(false);
  const [claimName, setClaimName] = useState('Administrator Biro Organisasi');
  const [claimPassword, setClaimPassword] = useState('');

  useEffect(() => {
    apiGet<{ adminClaimed: boolean }>('/api/auth/bootstrap-status', false)
      .then((res) => setAdminClaimed(res.adminClaimed))
      .catch(() => setAdminClaimed(true));
  }, []);

  const handleUsernameLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiPost<{
        token: string;
        user: UserProfile;
        pd: PerangkatDaerahItem | null;
      }>('/api/auth/login', { username, password }, false);
      setSessionToken(res.token);
      onLoginSuccess(res.user, res.pd);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal masuk ke sistem.');
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError('');
    setLoading(true);
    try {
      await signInWithGoogle();
      setSessionToken(null); // use Firebase ID token via auth.currentUser
      const res = await apiPost<{
        user: UserProfile;
        pd: PerangkatDaerahItem | null;
      }>('/api/auth/google-sync', {}, true);
      onLoginSuccess(res.user, res.pd);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Autentikasi Google gagal.');
    } finally {
      setLoading(false);
    }
  };

  const handleClaimAdmin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setLoading(true);
    try {
      const res = await apiPost<{
        token: string;
        user: UserProfile;
        pd: PerangkatDaerahItem | null;
      }>('/api/auth/claim-admin', { fullName: claimName, password: claimPassword }, false);
      setSessionToken(res.token);
      onLoginSuccess(res.user, res.pd);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Aktivasi admin gagal.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4 lg:p-8">
      <div className="w-full max-w-5xl bg-white border border-slate-200 rounded-xl overflow-hidden grid grid-cols-1 lg:grid-cols-12 shadow-sm">
        {/* Left Institutional Panel */}
        <div className="lg:col-span-5 bg-[#0B2545] text-white p-8 lg:p-10 flex flex-col justify-between relative">
          <div>
            <div className="flex items-center gap-4 mb-8">
              <GorontaloLogo className="w-14 h-14 shrink-0" />
              <div>
                <p className="text-xs font-medium text-[#E2B842] tracking-wide">
                  Pemerintah Provinsi Gorontalo
                </p>
                <h1 className="text-2xl font-bold tracking-tight text-white">SIMKOPD</h1>
              </div>
            </div>

            <h2 className="text-xl font-semibold leading-snug text-white mb-3 text-balance">
              Sistem Informasi Penilaian Kematangan Organisasi Perangkat Daerah
            </h2>
            <p className="text-sm text-slate-300 leading-relaxed">
              Platform resmi Biro Organisasi Sekretariat Daerah Provinsi Gorontalo untuk evaluasi
              kelembagaan, verifikasi bukti dukung, dan pemetaan tingkat kematangan 27 Perangkat
              Daerah berdasarkan 11 variabel strategis.
            </p>
          </div>

          <div className="mt-10 pt-6 border-t border-white/15 space-y-3 text-xs text-slate-300">
            <div className="flex justify-between">
              <span>Unit Pengelola</span>
              <span className="font-medium text-white">Biro Organisasi Setda</span>
            </div>
            <div className="flex justify-between">
              <span>Cakupan Entitas</span>
              <span className="font-medium text-white tabular-nums">27 Perangkat Daerah</span>
            </div>
            <div className="flex justify-between">
              <span>Instrumen Evaluasi</span>
              <span className="font-medium text-white tabular-nums">11 Variabel · Tingkat I–V</span>
            </div>
          </div>
        </div>

        {/* Right Login Form */}
        <div className="lg:col-span-7 p-8 lg:p-12 flex flex-col justify-center bg-white">
          <div className="max-w-md w-full mx-auto">
            <div className="mb-7">
              <p className="text-xs font-medium text-blue-700 mb-1">
                Biro Organisasi Setda Provinsi Gorontalo
              </p>
              <h2 className="text-2xl font-bold text-slate-900 tracking-tight">
                {claimMode ? 'Aktivasi Akun Administrator' : 'Masuk ke Portal SIMKOPD'}
              </h2>
              <p className="text-sm text-slate-500 mt-1">
                {claimMode
                  ? 'Tetapkan kata sandi awal untuk akun Administrator Biro Organisasi (username: admin).'
                  : 'Gunakan akun Perangkat Daerah atau Administrator yang telah terdaftar.'}
              </p>
            </div>

            {error && (
              <div
                role="alert"
                className="mb-5 p-3.5 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700"
              >
                {error}
              </div>
            )}

            {claimMode ? (
              <form onSubmit={handleClaimAdmin} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Nama Administrator
                  </label>
                  <input
                    type="text"
                    value={claimName}
                    onChange={(e) => setClaimName(e.target.value)}
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-slate-700 mb-1.5">
                    Kata Sandi Baru Administrator
                  </label>
                  <input
                    type="password"
                    value={claimPassword}
                    onChange={(e) => setClaimPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    minLength={6}
                    required
                    className="w-full px-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                  />
                </div>
                <div className="flex items-center gap-3 pt-2">
                  <button
                    type="submit"
                    disabled={loading}
                    className="flex-1 py-2.5 px-4 bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold rounded-lg transition-colors disabled:opacity-60"
                  >
                    {loading ? 'Memproses...' : 'Aktifkan & Masuk'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setClaimMode(false)}
                    className="py-2.5 px-4 border border-slate-300 text-slate-700 text-sm font-medium rounded-lg hover:bg-slate-50"
                  >
                    Kembali
                  </button>
                </div>
              </form>
            ) : (
              <>
                <form onSubmit={handleUsernameLogin} className="space-y-4">
                  <div>
                    <label
                      htmlFor="login-username"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Username
                    </label>
                    <div className="relative">
                      <User className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-username"
                        type="text"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="admin atau pd01–pd27"
                        autoComplete="username"
                        required
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="login-password"
                      className="block text-sm font-medium text-slate-700 mb-1.5"
                    >
                      Password
                    </label>
                    <div className="relative">
                      <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
                      <input
                        id="login-password"
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Masukkan password akun"
                        autoComplete="current-password"
                        required
                        className="w-full pl-10 pr-3.5 py-2.5 text-sm border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-600 focus:border-blue-600"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={loading}
                    className="w-full py-2.5 px-4 bg-[#0B2545] hover:bg-[#13315C] text-white text-sm font-semibold rounded-lg transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
                  >
                    <LogIn className="w-4 h-4" />
                    <span>{loading ? 'Memverifikasi...' : 'Login'}</span>
                  </button>
                </form>

                <div className="my-5 flex items-center gap-3">
                  <div className="flex-1 h-px bg-slate-200" />
                  <span className="text-xs text-slate-400">atau autentikasi Biro Organisasi</span>
                  <div className="flex-1 h-px bg-slate-200" />
                </div>

                <button
                  type="button"
                  onClick={handleGoogleLogin}
                  disabled={loading}
                  className="w-full py-2.5 px-4 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-sm font-medium rounded-lg transition-colors flex items-center justify-center gap-2.5 disabled:opacity-60"
                >
                  <ShieldCheck className="w-4 h-4 text-[#0B2545]" />
                  <span>Masuk dengan Akun Google</span>
                </button>

                {adminClaimed === false && (
                  <div className="mt-5 p-4 bg-blue-50 border border-blue-200 rounded-lg flex items-center justify-between gap-3">
                    <div className="text-xs text-slate-700">
                      <p className="font-semibold text-slate-900">Pengaturan Awal Administrator</p>
                      <p className="mt-0.5">
                        Password lokal admin belum ditetapkan. Anda dapat mengaktifkannya sekarang.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setClaimMode(true)}
                      className="px-3 py-1.5 bg-blue-700 text-white text-xs font-semibold rounded-md hover:bg-blue-800 whitespace-nowrap shrink-0"
                    >
                      Aktivasi Admin
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
