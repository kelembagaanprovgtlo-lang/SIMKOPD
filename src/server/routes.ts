import crypto from 'node:crypto';
import express, { type Router } from 'express';
import multer from 'multer';
import { and, asc, desc, eq, inArray, sql } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  buktiDukung,
  hasilPenilaian,
  indikatorKematangan,
  pengaturanAplikasi,
  penilaian,
  perangkatDaerah,
  periodePenilaian,
  profiles,
  riwayatAktivitas,
  variabelPenilaian,
} from '../db/schema.ts';
import {
  assertPdAccess,
  hashPassword,
  requireAdmin,
  requireAuth,
  signSessionToken,
  verifyPassword,
  type AuthRequest,
} from './auth.ts';
import {
  classifyScore,
  getClassificationConfig,
  recalculatePdResult,
  type ClassificationBand,
} from './scoring.ts';
import { ensureSeeded, RECOMMENDATIONS_BY_LEVEL } from './seedData.ts';
import firebaseConfig from '../../firebase-applet-config.json';

const ALLOWED_MIME_TYPES = new Set([
  'application/pdf',
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
  'application/msword',
  'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  'application/vnd.ms-excel',
  'image/jpeg',
  'image/png',
]);

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB max per file
});

async function logActivity(params: {
  userId?: number | null;
  userName: string;
  pdId?: number | null;
  aktivitas: string;
  keterangan: string;
}) {
  try {
    await db.insert(riwayatAktivitas).values({
      userId: params.userId ?? null,
      userName: params.userName,
      pdId: params.pdId ?? null,
      aktivitas: params.aktivitas,
      keterangan: params.keterangan,
    });
  } catch (err) {
    console.error('Failed to write activity log:', err);
  }
}

export function createApiRouter(): Router {
  const router = express.Router();

  // =========================================================================
  // 1. AUTHENTICATION & BOOTSTRAP
  // =========================================================================
  router.get('/auth/bootstrap-status', async (_req, res) => {
    try {
      const [adminProfile] = await db
        .select({
          id: profiles.id,
          hasPassword: profiles.passwordHash,
        })
        .from(profiles)
        .where(eq(profiles.username, 'admin'));

      const envPasscodeSet = Boolean(process.env['ADMIN_PASSCODE']?.trim());
      const adminClaimed = Boolean(adminProfile?.hasPassword) || envPasscodeSet;

      res.json({
        adminClaimed,
        envPasscodeSet,
      });
    } catch (err) {
      console.error('Bootstrap status error:', err);
      res.status(500).json({ error: 'Gagal memeriksa status sistem.' });
    }
  });

  router.post('/auth/claim-admin', async (req, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      const fullName =
        typeof req.body?.fullName === 'string' && req.body.fullName.trim()
          ? req.body.fullName.trim()
          : 'Administrator Biro Organisasi';

      if (password.length < 6) {
        res.status(400).json({ error: 'Kata sandi minimal 6 karakter.' });
        return;
      }

      if (process.env['ADMIN_PASSCODE']?.trim()) {
        res.status(403).json({ error: 'Kata sandi admin sudah ditetapkan melalui environment.' });
        return;
      }

      const [adminProfile] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.username, 'admin'));

      if (adminProfile && adminProfile.passwordHash) {
        res.status(409).json({ error: 'Akun Administrator sudah diaktifkan sebelumnya.' });
        return;
      }

      const passwordHash = hashPassword(password);
      let updatedAdmin = adminProfile;

      if (adminProfile) {
        const [updated] = await db
          .update(profiles)
          .set({ passwordHash, fullName, isActive: true })
          .where(eq(profiles.id, adminProfile.id))
          .returning();
        updatedAdmin = updated;
      } else {
        const [inserted] = await db
          .insert(profiles)
          .values({
            username: 'admin',
            passwordHash,
            fullName,
            email: 'kelembagaan.provgtlo@gmail.com',
            role: 'admin',
            pdId: null,
            isActive: true,
          })
          .returning();
        updatedAdmin = inserted;
      }

      const token = signSessionToken({
        profileId: updatedAdmin.id,
        role: 'admin',
        pdId: null,
      });

      await logActivity({
        userId: updatedAdmin.id,
        userName: updatedAdmin.fullName,
        aktivitas: 'Aktivasi Akun Admin',
        keterangan: 'Aktivasi awal akun Administrator Biro Organisasi berhasil dilakukan.',
      });

      res.json({
        token,
        user: {
          id: updatedAdmin.id,
          username: updatedAdmin.username,
          fullName: updatedAdmin.fullName,
          email: updatedAdmin.email,
          role: 'admin',
          pdId: null,
        },
        pd: null,
      });
    } catch (err) {
      console.error('Claim admin error:', err);
      res.status(500).json({ error: 'Gagal mengaktifkan akun Administrator.' });
    }
  });

  router.post('/auth/login', async (req, res) => {
    try {
      const username =
        typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';

      if (!username || !password) {
        res.status(400).json({ error: 'Username dan password wajib diisi.' });
        return;
      }

      const [user] = await db.select().from(profiles).where(eq(profiles.username, username));
      if (!user) {
        res.status(401).json({ error: 'Username atau password salah.' });
        return;
      }

      if (!user.isActive) {
        res.status(403).json({ error: 'Akun ini dinonaktifkan. Hubungi Biro Organisasi.' });
        return;
      }

      let authenticated = false;
      const envAdminPass = process.env['ADMIN_PASSCODE']?.trim();
      if (user.role === 'admin' && envAdminPass) {
        const a = Buffer.from(password);
        const b = Buffer.from(envAdminPass);
        authenticated = a.length === b.length && crypto.timingSafeEqual(a, b);
      } else if (user.passwordHash) {
        authenticated = verifyPassword(password, user.passwordHash);
      } else {
        res.status(401).json({
          error:
            user.role === 'admin'
              ? 'Akun admin belum memiliki kata sandi. Gunakan tombol Aktivasi Admin atau Masuk dengan Google.'
              : 'Password untuk akun PD ini belum diatur oleh Admin Biro Organisasi.',
        });
        return;
      }

      if (!authenticated) {
        res.status(401).json({ error: 'Username atau password salah.' });
        return;
      }

      let pd = null;
      if (user.pdId) {
        const [pdRow] = await db
          .select()
          .from(perangkatDaerah)
          .where(eq(perangkatDaerah.id, user.pdId));
        if (!pdRow || pdRow.status !== 'aktif') {
          res.status(403).json({ error: 'Status Perangkat Daerah tidak aktif.' });
          return;
        }
        pd = pdRow;
      }

      const role = user.role === 'admin' ? 'admin' : 'operator';
      const token = signSessionToken({
        profileId: user.id,
        role,
        pdId: user.pdId,
      });

      await logActivity({
        userId: user.id,
        userName: user.fullName,
        pdId: user.pdId,
        aktivitas: 'Login Sistem',
        keterangan: `Pengguna ${user.username} berhasil masuk ke SIMKOPD.`,
      });

      res.json({
        token,
        user: {
          id: user.id,
          username: user.username,
          fullName: user.fullName,
          email: user.email,
          role,
          pdId: user.pdId,
        },
        pd,
      });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Terjadi kesalahan saat memproses login.' });
    }
  });

  router.post('/auth/google-sync', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      let pd = null;
      if (profile.pdId) {
        const [pdRow] = await db
          .select()
          .from(perangkatDaerah)
          .where(eq(perangkatDaerah.id, profile.pdId));
        pd = pdRow ?? null;
      }

      await logActivity({
        userId: profile.id,
        userName: profile.fullName,
        pdId: profile.pdId,
        aktivitas: 'Login Google',
        keterangan: `Autentikasi Google (${profile.email}) berhasil.`,
      });

      res.json({ user: profile, pd });
    } catch (err) {
      console.error('Google sync error:', err);
      res.status(500).json({ error: 'Gagal sinkronisasi akun Google.' });
    }
  });

  router.get('/auth/me', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      let pd = null;
      if (profile.pdId) {
        const [pdRow] = await db
          .select()
          .from(perangkatDaerah)
          .where(eq(perangkatDaerah.id, profile.pdId));
        pd = pdRow ?? null;
      }
      res.json({ user: profile, pd });
    } catch (err) {
      console.error('Get me error:', err);
      res.status(500).json({ error: 'Gagal memuat profil pengguna.' });
    }
  });

  router.post('/auth/change-password', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      const currentPassword =
        typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
      const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword.trim() : '';

      if (newPassword.length < 6) {
        res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
        return;
      }

      const [dbUser] = await db.select().from(profiles).where(eq(profiles.id, profile.id));
      if (!dbUser) {
        res.status(404).json({ error: 'Profil tidak ditemukan.' });
        return;
      }

      if (dbUser.passwordHash && !verifyPassword(currentPassword, dbUser.passwordHash)) {
        res.status(400).json({ error: 'Kata sandi lama tidak sesuai.' });
        return;
      }

      await db
        .update(profiles)
        .set({ passwordHash: hashPassword(newPassword) })
        .where(eq(profiles.id, profile.id));

      await logActivity({
        userId: profile.id,
        userName: profile.fullName,
        pdId: profile.pdId,
        aktivitas: 'Ubah Kata Sandi',
        keterangan: `Pengguna ${profile.username} memperbarui kata sandi akun.`,
      });

      res.json({ ok: true, message: 'Kata sandi berhasil diperbarui.' });
    } catch (err) {
      console.error('Change password error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kata sandi.' });
    }
  });

  // =========================================================================
  // 2. PERANGKAT DAERAH & MANAJEMEN AKUN
  // =========================================================================
  router.get('/pd', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      if (profile.role === 'admin') {
        const list = await db
          .select()
          .from(perangkatDaerah)
          .orderBy(asc(perangkatDaerah.kodePd));
        res.json({ perangkatDaerah: list });
        return;
      }
      if (!profile.pdId) {
        res.json({ perangkatDaerah: [] });
        return;
      }
      const list = await db
        .select()
        .from(perangkatDaerah)
        .where(eq(perangkatDaerah.id, profile.pdId));
      res.json({ perangkatDaerah: list });
    } catch (err) {
      console.error('Fetch PD error:', err);
      res.status(500).json({ error: 'Gagal memuat data Perangkat Daerah.' });
    }
  });

  router.post('/pd', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const kodePd = typeof req.body?.kodePd === 'string' ? req.body.kodePd.trim() : '';
      const namaPd = typeof req.body?.namaPd === 'string' ? req.body.namaPd.trim() : '';
      if (!kodePd || !namaPd) {
        res.status(400).json({ error: 'Kode PD dan Nama PD wajib diisi.' });
        return;
      }
      const [inserted] = await db
        .insert(perangkatDaerah)
        .values({
          kodePd,
          namaPd,
          kepalaPd: String(req.body?.kepalaPd ?? '').trim(),
          nipKepalaPd: String(req.body?.nipKepalaPd ?? '').trim(),
          namaOperator: String(req.body?.namaOperator ?? '').trim(),
          email: String(req.body?.email ?? '').trim(),
          telepon: String(req.body?.telepon ?? '').trim(),
          alamat: String(req.body?.alamat ?? '').trim(),
          status: req.body?.status === 'nonaktif' ? 'nonaktif' : 'aktif',
        })
        .returning();

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: inserted.id,
        aktivitas: 'Tambah Perangkat Daerah',
        keterangan: `Menambahkan PD ${inserted.kodePd} - ${inserted.namaPd}.`,
      });

      res.status(201).json({ perangkatDaerah: inserted });
    } catch (err) {
      console.error('Create PD error:', err);
      res.status(500).json({ error: 'Gagal menambahkan Perangkat Daerah. Pastikan Kode PD unik.' });
    }
  });

  router.post('/pd/import', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const rows = Array.isArray(req.body?.rows) ? req.body.rows : [];
      if (rows.length === 0) {
        res.status(400).json({ error: 'Tidak ada data Excel yang dikirimkan.' });
        return;
      }

      let importedCount = 0;
      for (const item of rows) {
        const kodePd = String(item?.kodePd ?? item?.kode_pd ?? '').trim();
        const namaPd = String(item?.namaPd ?? item?.nama_pd ?? '').trim();
        if (!kodePd || !namaPd) continue;

        await db
          .insert(perangkatDaerah)
          .values({
            kodePd,
            namaPd,
            kepalaPd: String(item?.kepalaPd ?? item?.kepala_pd ?? '').trim(),
            nipKepalaPd: String(item?.nipKepalaPd ?? item?.nip_kepala_pd ?? '').trim(),
            namaOperator: String(item?.namaOperator ?? item?.nama_operator ?? '').trim(),
            email: String(item?.email ?? '').trim(),
            telepon: String(item?.telepon ?? '').trim(),
            alamat: String(item?.alamat ?? '').trim(),
            status: String(item?.status ?? 'aktif').toLowerCase() === 'nonaktif' ? 'nonaktif' : 'aktif',
          })
          .onConflictDoUpdate({
            target: perangkatDaerah.kodePd,
            set: {
              namaPd,
              kepalaPd: String(item?.kepalaPd ?? item?.kepala_pd ?? '').trim(),
              namaOperator: String(item?.namaOperator ?? item?.nama_operator ?? '').trim(),
              email: String(item?.email ?? '').trim(),
            },
          });
        importedCount++;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Impor Excel PD',
        keterangan: `Mengimpor/memperbarui ${importedCount} data Perangkat Daerah dari Excel.`,
      });

      res.json({ importedCount });
    } catch (err) {
      console.error('Import PD error:', err);
      res.status(500).json({ error: 'Gagal mengimpor data Perangkat Daerah.' });
    }
  });

  router.put('/pd/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      if (!Number.isInteger(id) || id <= 0) {
        res.status(400).json({ error: 'ID Perangkat Daerah tidak valid.' });
        return;
      }

      if (!assertPdAccess(req.profile!, id)) {
        res.status(403).json({ error: 'Anda tidak memiliki akses ke Perangkat Daerah ini.' });
        return;
      }

      const updateFields: Record<string, unknown> = {
        kepalaPd: String(req.body?.kepalaPd ?? '').trim(),
        nipKepalaPd: String(req.body?.nipKepalaPd ?? '').trim(),
        namaOperator: String(req.body?.namaOperator ?? '').trim(),
        email: String(req.body?.email ?? '').trim(),
        telepon: String(req.body?.telepon ?? '').trim(),
        alamat: String(req.body?.alamat ?? '').trim(),
      };

      if (req.profile!.role === 'admin') {
        if (typeof req.body?.namaPd === 'string' && req.body.namaPd.trim()) {
          updateFields['namaPd'] = req.body.namaPd.trim();
        }
        if (typeof req.body?.kodePd === 'string' && req.body.kodePd.trim()) {
          updateFields['kodePd'] = req.body.kodePd.trim();
        }
        if (req.body?.status === 'aktif' || req.body?.status === 'nonaktif') {
          updateFields['status'] = req.body.status;
        }
      }

      const [updated] = await db
        .update(perangkatDaerah)
        .set(updateFields)
        .where(eq(perangkatDaerah.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Perangkat Daerah tidak ditemukan.' });
        return;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: id,
        aktivitas: 'Perbarui Identitas PD',
        keterangan: `Memperbarui data identitas ${updated.namaPd}.`,
      });

      res.json({ perangkatDaerah: updated });
    } catch (err) {
      console.error('Update PD error:', err);
      res.status(500).json({ error: 'Gagal memperbarui data Perangkat Daerah.' });
    }
  });

  router.delete('/pd/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const [deleted] = await db
        .delete(perangkatDaerah)
        .where(eq(perangkatDaerah.id, id))
        .returning();

      if (!deleted) {
        res.status(404).json({ error: 'Perangkat Daerah tidak ditemukan.' });
        return;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Hapus Perangkat Daerah',
        keterangan: `Menghapus PD ${deleted.kodePd} - ${deleted.namaPd}.`,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Delete PD error:', err);
      res.status(500).json({ error: 'Gagal menghapus Perangkat Daerah.' });
    }
  });

  router.get('/accounts', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const allProfiles = await db
        .select({
          id: profiles.id,
          username: profiles.username,
          fullName: profiles.fullName,
          email: profiles.email,
          role: profiles.role,
          pdId: profiles.pdId,
          isActive: profiles.isActive,
          hasPassword: profiles.passwordHash,
          uid: profiles.uid,
          createdAt: profiles.createdAt,
        })
        .from(profiles)
        .orderBy(asc(profiles.role), asc(profiles.username));

      const allPds = await db.select().from(perangkatDaerah);
      const pdById = new Map(allPds.map((p) => [p.id, p]));

      const accounts = allProfiles.map((p) => ({
        id: p.id,
        username: p.username,
        fullName: p.fullName,
        email: p.email,
        role: p.role,
        pdId: p.pdId,
        pdKode: p.pdId ? pdById.get(p.pdId)?.kodePd ?? '' : '',
        pdNama: p.pdId ? pdById.get(p.pdId)?.namaPd ?? '' : 'Biro Organisasi Setda',
        isActive: p.isActive,
        hasPassword: Boolean(p.hasPassword),
        hasGoogleLinked: Boolean(p.uid),
        createdAt: p.createdAt,
      }));

      res.json({ accounts });
    } catch (err) {
      console.error('List accounts error:', err);
      res.status(500).json({ error: 'Gagal memuat daftar akun pengguna.' });
    }
  });

  router.post('/accounts', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const username =
        typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '';
      const fullName = typeof req.body?.fullName === 'string' ? req.body.fullName.trim() : '';
      const email = typeof req.body?.email === 'string' ? req.body.email.trim().toLowerCase() : '';
      const password = typeof req.body?.password === 'string' ? req.body.password : '';
      const role = req.body?.role === 'admin' ? 'admin' : 'operator';
      const pdId = req.body?.pdId ? Number(req.body.pdId) : null;

      if (!username || !fullName || password.length < 6) {
        res.status(400).json({
          error: 'Username, nama lengkap, dan kata sandi (min. 6 karakter) wajib diisi.',
        });
        return;
      }

      const [inserted] = await db
        .insert(profiles)
        .values({
          username,
          fullName,
          email,
          role,
          pdId: role === 'operator' ? pdId : null,
          passwordHash: hashPassword(password),
          isActive: true,
        })
        .returning();

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: inserted.pdId,
        aktivitas: 'Buat Akun Pengguna',
        keterangan: `Membuat akun ${inserted.username} (${inserted.role}).`,
      });

      res.status(201).json({
        account: {
          id: inserted.id,
          username: inserted.username,
          fullName: inserted.fullName,
          email: inserted.email,
          role: inserted.role,
          pdId: inserted.pdId,
          isActive: inserted.isActive,
          hasPassword: true,
        },
      });
    } catch (err) {
      console.error('Create account error:', err);
      res.status(500).json({ error: 'Gagal membuat akun. Pastikan username belum digunakan.' });
    }
  });

  router.put('/accounts/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const updateSet: Record<string, unknown> = {};

      if (typeof req.body?.username === 'string' && req.body.username.trim()) {
        updateSet['username'] = req.body.username.trim().toLowerCase();
      }
      if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
        updateSet['fullName'] = req.body.fullName.trim();
      }
      if (typeof req.body?.email === 'string') {
        updateSet['email'] = req.body.email.trim().toLowerCase();
      }
      if (typeof req.body?.isActive === 'boolean') {
        updateSet['isActive'] = req.body.isActive;
      }
      if (typeof req.body?.password === 'string' && req.body.password.trim().length > 0) {
        if (req.body.password.trim().length < 6) {
          res.status(400).json({ error: 'Kata sandi baru minimal 6 karakter.' });
          return;
        }
        updateSet['passwordHash'] = hashPassword(req.body.password.trim());
      }

      const [updated] = await db
        .update(profiles)
        .set(updateSet)
        .where(eq(profiles.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Akun tidak ditemukan.' });
        return;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: updated.pdId,
        aktivitas: 'Kelola Akun',
        keterangan: `Memperbarui akun ${updated.username} (Aktif: ${updated.isActive ? 'Ya' : 'Tidak'}).`,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Update account error:', err);
      res.status(500).json({ error: 'Gagal memperbarui akun pengguna.' });
    }
  });

  router.post('/accounts/bulk-password', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const password = typeof req.body?.password === 'string' ? req.body.password.trim() : '';
      const onlyUnset = Boolean(req.body?.onlyUnset);

      if (password.length < 6) {
        res.status(400).json({ error: 'Kata sandi massal minimal 6 karakter.' });
        return;
      }

      const operatorAccounts = await db
        .select()
        .from(profiles)
        .where(eq(profiles.role, 'operator'));

      let updatedCount = 0;
      for (const acc of operatorAccounts) {
        if (onlyUnset && acc.passwordHash) continue;
        await db
          .update(profiles)
          .set({ passwordHash: hashPassword(password) })
          .where(eq(profiles.id, acc.id));
        updatedCount++;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Atur Kata Sandi Massal',
        keterangan: `Mengatur kata sandi untuk ${updatedCount} akun operator Perangkat Daerah.`,
      });

      res.json({ updatedCount });
    } catch (err) {
      console.error('Bulk password error:', err);
      res.status(500).json({ error: 'Gagal memperbarui kata sandi massal.' });
    }
  });

  // =========================================================================
  // 3. PERIODE PENILAIAN
  // =========================================================================
  router.get('/periodes', requireAuth, async (_req, res) => {
    try {
      const list = await db
        .select()
        .from(periodePenilaian)
        .orderBy(desc(periodePenilaian.tahun), desc(periodePenilaian.id));
      res.json({ periodes: list });
    } catch (err) {
      console.error('List periodes error:', err);
      res.status(500).json({ error: 'Gagal memuat periode penilaian.' });
    }
  });

  router.post('/periodes', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const namaPeriode = String(req.body?.namaPeriode ?? '').trim();
      const tahun = Number(req.body?.tahun);
      const tanggalMulai = String(req.body?.tanggalMulai ?? '').trim();
      const tanggalAkhir = String(req.body?.tanggalAkhir ?? '').trim();
      const status =
        req.body?.status === 'terkunci' || req.body?.status === 'draft' ? req.body.status : 'aktif';

      if (!namaPeriode || !Number.isInteger(tahun) || !tanggalMulai || !tanggalAkhir) {
        res.status(400).json({ error: 'Seluruh kolom periode wajib diisi dengan benar.' });
        return;
      }

      const [inserted] = await db
        .insert(periodePenilaian)
        .values({ namaPeriode, tahun, tanggalMulai, tanggalAkhir, status })
        .returning();

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Tambah Periode Penilaian',
        keterangan: `Membuat periode ${inserted.namaPeriode} (${inserted.tahun}).`,
      });

      res.status(201).json({ periode: inserted });
    } catch (err) {
      console.error('Create periode error:', err);
      res.status(500).json({ error: 'Gagal menambahkan periode penilaian.' });
    }
  });

  router.put('/periodes/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const updateSet: Record<string, unknown> = {};
      if (typeof req.body?.namaPeriode === 'string' && req.body.namaPeriode.trim()) {
        updateSet['namaPeriode'] = req.body.namaPeriode.trim();
      }
      if (Number.isInteger(Number(req.body?.tahun))) {
        updateSet['tahun'] = Number(req.body.tahun);
      }
      if (typeof req.body?.tanggalMulai === 'string' && req.body.tanggalMulai.trim()) {
        updateSet['tanggalMulai'] = req.body.tanggalMulai.trim();
      }
      if (typeof req.body?.tanggalAkhir === 'string' && req.body.tanggalAkhir.trim()) {
        updateSet['tanggalAkhir'] = req.body.tanggalAkhir.trim();
      }
      if (['draft', 'aktif', 'terkunci'].includes(String(req.body?.status))) {
        updateSet['status'] = req.body.status;
      }

      const [updated] = await db
        .update(periodePenilaian)
        .set(updateSet)
        .where(eq(periodePenilaian.id, id))
        .returning();

      if (!updated) {
        res.status(404).json({ error: 'Periode penilaian tidak ditemukan.' });
        return;
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Perbarui Periode Penilaian',
        keterangan: `Mengubah periode ${updated.namaPeriode} menjadi status ${updated.status}.`,
      });

      res.json({ periode: updated });
    } catch (err) {
      console.error('Update periode error:', err);
      res.status(500).json({ error: 'Gagal memperbarui periode penilaian.' });
    }
  });

  // =========================================================================
  // 4. MASTER VARIABEL & INDIKATOR
  // =========================================================================
  router.get('/variabels', requireAuth, async (_req, res) => {
    try {
      const vars = await db
        .select()
        .from(variabelPenilaian)
        .orderBy(asc(variabelPenilaian.urutan));
      const inds = await db
        .select()
        .from(indikatorKematangan)
        .orderBy(asc(indikatorKematangan.tingkat));

      const indByVar = new Map<number, typeof inds>();
      for (const ind of inds) {
        const list = indByVar.get(ind.variabelId) ?? [];
        list.push(ind);
        indByVar.set(ind.variabelId, list);
      }

      res.json({
        variabels: vars.map((v) => ({
          ...v,
          indikatorList: indByVar.get(v.id) ?? [],
        })),
      });
    } catch (err) {
      console.error('Get variabels error:', err);
      res.status(500).json({ error: 'Gagal memuat master 11 variabel.' });
    }
  });

  router.put('/variabels/:id', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const namaVariabel = String(req.body?.namaVariabel ?? '').trim();
      const deskripsi = String(req.body?.deskripsi ?? '').trim();

      if (!namaVariabel) {
        res.status(400).json({ error: 'Nama variabel wajib diisi.' });
        return;
      }

      const [updatedVar] = await db
        .update(variabelPenilaian)
        .set({ namaVariabel, deskripsi })
        .where(eq(variabelPenilaian.id, id))
        .returning();

      if (!updatedVar) {
        res.status(404).json({ error: 'Variabel tidak ditemukan.' });
        return;
      }

      if (Array.isArray(req.body?.indikatorList)) {
        for (const ind of req.body.indikatorList) {
          const tingkat = Number(ind?.tingkat);
          if (tingkat >= 1 && tingkat <= 5) {
            await db
              .update(indikatorKematangan)
              .set({
                kualifikasi: String(ind.kualifikasi ?? '').trim(),
                indikator: String(ind.indikator ?? '').trim(),
                penjelasan: String(ind.penjelasan ?? '').trim(),
                dokumenPersyaratan: String(ind.dokumenPersyaratan ?? '').trim(),
              })
              .where(
                and(
                  eq(indikatorKematangan.variabelId, id),
                  eq(indikatorKematangan.tingkat, tingkat),
                ),
              );
          }
        }
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Perbarui Master Variabel',
        keterangan: `Memperbarui indikator pada Variabel ${updatedVar.nomorVariabel}: ${updatedVar.namaVariabel}.`,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Update variabel error:', err);
      res.status(500).json({ error: 'Gagal memperbarui master variabel.' });
    }
  });

  // =========================================================================
  // 5. PENILAIAN MANDIRI & BUKTI DUKUNG
  // =========================================================================
  router.get('/penilaian', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      const requestedPdId = req.query['pdId'] ? Number(req.query['pdId']) : profile.pdId;
      if (!requestedPdId) {
        res.status(400).json({ error: 'Pilih Perangkat Daerah terlebih dahulu.' });
        return;
      }
      if (!assertPdAccess(profile, requestedPdId)) {
        res.status(403).json({ error: 'Akses ditolak untuk data Perangkat Daerah lain.' });
        return;
      }

      let periodeId = req.query['periodeId'] ? Number(req.query['periodeId']) : 0;
      if (!periodeId) {
        const [activePeriode] = await db
          .select()
          .from(periodePenilaian)
          .orderBy(desc(periodePenilaian.tahun), desc(periodePenilaian.id));
        periodeId = activePeriode?.id ?? 0;
      }
      if (!periodeId) {
        res.status(404).json({ error: 'Belum ada periode penilaian.' });
        return;
      }

      const [pd] = await db
        .select()
        .from(perangkatDaerah)
        .where(eq(perangkatDaerah.id, requestedPdId));
      const [periode] = await db
        .select()
        .from(periodePenilaian)
        .where(eq(periodePenilaian.id, periodeId));

      const vars = await db
        .select()
        .from(variabelPenilaian)
        .orderBy(asc(variabelPenilaian.urutan));
      const inds = await db
        .select()
        .from(indikatorKematangan)
        .orderBy(asc(indikatorKematangan.tingkat));
      const penRows = await db
        .select()
        .from(penilaian)
        .where(and(eq(penilaian.pdId, requestedPdId), eq(penilaian.periodeId, periodeId)));

      const penIds = penRows.map((p) => p.id);
      const buktiRows =
        penIds.length > 0
          ? await db
              .select({
                id: buktiDukung.id,
                penilaianId: buktiDukung.penilaianId,
                namaDokumen: buktiDukung.namaDokumen,
                fileName: buktiDukung.fileName,
                mimeType: buktiDukung.mimeType,
                fileSize: buktiDukung.fileSize,
                jenisDokumen: buktiDukung.jenisDokumen,
                tanggalDokumen: buktiDukung.tanggalDokumen,
                tahunDokumen: buktiDukung.tahunDokumen,
                keterangan: buktiDukung.keterangan,
                uploadedAt: buktiDukung.uploadedAt,
              })
              .from(buktiDukung)
              .where(inArray(buktiDukung.penilaianId, penIds))
              .orderBy(desc(buktiDukung.uploadedAt))
          : [];

      const [hasil] = await db
        .select()
        .from(hasilPenilaian)
        .where(and(eq(hasilPenilaian.pdId, requestedPdId), eq(hasilPenilaian.periodeId, periodeId)));

      const penByVar = new Map(penRows.map((p) => [p.variabelId, p]));
      const buktiByPen = new Map<number, typeof buktiRows>();
      for (const b of buktiRows) {
        const list = buktiByPen.get(b.penilaianId) ?? [];
        list.push(b);
        buktiByPen.set(b.penilaianId, list);
      }

      const indByVar = new Map<number, typeof inds>();
      for (const ind of inds) {
        const list = indByVar.get(ind.variabelId) ?? [];
        list.push(ind);
        indByVar.set(ind.variabelId, list);
      }

      const items = vars.map((v) => {
        const p = penByVar.get(v.id);
        return {
          variabel: {
            ...v,
            indikatorList: indByVar.get(v.id) ?? [],
          },
          penilaian: p ?? null,
          buktiDukung: p ? buktiByPen.get(p.id) ?? [] : [],
        };
      });

      const bands = await getClassificationConfig();

      res.json({
        pd,
        periode,
        items,
        hasil: hasil ?? {
          pdId: requestedPdId,
          periodeId,
          skorSementara: 0,
          skorTotal: 0,
          kategoriSkor: 'Belum Dinilai',
          levelStaging: 0,
          statusFinal: 'belum',
          isLocked: false,
        },
        classificationBands: bands,
      });
    } catch (err) {
      console.error('Get penilaian error:', err);
      res.status(500).json({ error: 'Gagal memuat data penilaian.' });
    }
  });

  router.post('/penilaian/save', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      const pdId = req.body?.pdId ? Number(req.body.pdId) : profile.pdId;
      const periodeId = Number(req.body?.periodeId);
      const variabelId = Number(req.body?.variabelId);
      const tingkatKematangan = req.body?.tingkatKematangan
        ? Number(req.body.tingkatKematangan)
        : null;
      const penjelasanPd = String(req.body?.penjelasanPd ?? '').trim();
      const keteranganTambahan = String(req.body?.keteranganTambahan ?? '').trim();

      if (!pdId || !periodeId || !variabelId) {
        res.status(400).json({ error: 'Parameter PD, periode, dan variabel wajib diisi.' });
        return;
      }

      if (!assertPdAccess(profile, pdId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengubah penilaian PD lain.' });
        return;
      }

      const [periode] = await db
        .select()
        .from(periodePenilaian)
        .where(eq(periodePenilaian.id, periodeId));
      if (!periode) {
        res.status(404).json({ error: 'Periode penilaian tidak ditemukan.' });
        return;
      }
      if (periode.status === 'terkunci' && profile.role !== 'admin') {
        res.status(403).json({ error: 'Periode penilaian telah dikunci oleh Administrator.' });
        return;
      }

      const [hasil] = await db
        .select()
        .from(hasilPenilaian)
        .where(and(eq(hasilPenilaian.pdId, pdId), eq(hasilPenilaian.periodeId, periodeId)));
      if (hasil?.isLocked && profile.role !== 'admin') {
        res.status(403).json({ error: 'Penilaian sudah dikunci final dan tidak dapat diubah.' });
        return;
      }

      if (
        tingkatKematangan !== null &&
        (!Number.isInteger(tingkatKematangan) || tingkatKematangan < 1 || tingkatKematangan > 5)
      ) {
        res.status(400).json({ error: 'Tingkat kematangan harus antara Tingkat I hingga V.' });
        return;
      }

      const [existing] = await db
        .select()
        .from(penilaian)
        .where(
          and(
            eq(penilaian.pdId, pdId),
            eq(penilaian.periodeId, periodeId),
            eq(penilaian.variabelId, variabelId),
          ),
        );

      if (existing && existing.statusVerifikasi === 'terverifikasi' && profile.role !== 'admin') {
        res.status(403).json({ error: 'Variabel ini sudah diverifikasi dan dikunci.' });
        return;
      }

      let statusPengisian = 'belum_diisi';
      if (tingkatKematangan && penjelasanPd) {
        statusPengisian = 'sudah_diisi';
      } else if (tingkatKematangan || penjelasanPd) {
        statusPengisian = 'sedang_diisi';
      }

      if (existing) {
        await db
          .update(penilaian)
          .set({
            tingkatKematangan,
            penjelasanPd,
            keteranganTambahan,
            statusPengisian:
              existing.statusVerifikasi === 'dikembalikan' ||
              existing.statusVerifikasi === 'tidak_memenuhi' ||
              existing.statusVerifikasi === 'menunggu_dokumen'
                ? 'sudah_diisi'
                : statusPengisian,
            updatedAt: new Date(),
          })
          .where(eq(penilaian.id, existing.id));
      } else {
        await db.insert(penilaian).values({
          pdId,
          periodeId,
          variabelId,
          tingkatKematangan,
          penjelasanPd,
          keteranganTambahan,
          skor: 0,
          statusPengisian,
          statusVerifikasi: 'belum_dikirim',
        });
      }

      const updatedHasil = await recalculatePdResult(pdId, periodeId);

      await logActivity({
        userId: profile.id,
        userName: profile.fullName,
        pdId,
        aktivitas: 'Simpan Penilaian Variabel',
        keterangan: `Menyimpan isian variabel ID ${variabelId} (Tingkat ${tingkatKematangan ?? '-'}).`,
      });

      res.json({ ok: true, hasil: updatedHasil });
    } catch (err) {
      console.error('Save penilaian error:', err);
      res.status(500).json({ error: 'Gagal menyimpan penilaian.' });
    }
  });

  router.post('/penilaian/submit', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      const pdId = req.body?.pdId ? Number(req.body.pdId) : profile.pdId;
      const periodeId = Number(req.body?.periodeId);

      if (!pdId || !periodeId) {
        res.status(400).json({ error: 'Parameter PD dan periode wajib diisi.' });
        return;
      }
      if (!assertPdAccess(profile, pdId)) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const [periode] = await db
        .select()
        .from(periodePenilaian)
        .where(eq(periodePenilaian.id, periodeId));
      if (!periode || periode.status === 'terkunci') {
        res.status(403).json({ error: 'Periode penilaian sedang terkunci atau tidak aktif.' });
        return;
      }

      const vars = await db.select().from(variabelPenilaian);
      const rows = await db
        .select()
        .from(penilaian)
        .where(and(eq(penilaian.pdId, pdId), eq(penilaian.periodeId, periodeId)));

      if (rows.length < vars.length) {
        res.status(400).json({
          error: `Seluruh 11 variabel wajib diisi sebelum dikirim ke Biro Organisasi (baru terisi ${rows.length}/11).`,
        });
        return;
      }

      const penIds = rows.map((r) => r.id);
      const docs = await db
        .select({ id: buktiDukung.id, penilaianId: buktiDukung.penilaianId })
        .from(buktiDukung)
        .where(inArray(buktiDukung.penilaianId, penIds));

      const docCountByPen = new Map<number, number>();
      for (const d of docs) {
        docCountByPen.set(d.penilaianId, (docCountByPen.get(d.penilaianId) ?? 0) + 1);
      }

      for (const r of rows) {
        if (!r.tingkatKematangan || !r.penjelasanPd.trim()) {
          res.status(400).json({
            error: 'Setiap variabel wajib memilih Tingkat Kematangan (I–V) dan mengisi penjelasan kondisi.',
          });
          return;
        }
        if ((docCountByPen.get(r.id) ?? 0) === 0) {
          res.status(400).json({
            error: 'Setiap variabel wajib melampirkan minimal 1 dokumen bukti dukung sebelum dikirim.',
          });
          return;
        }
      }

      for (const r of rows) {
        if (r.statusVerifikasi !== 'terverifikasi') {
          await db
            .update(penilaian)
            .set({
              statusPengisian: 'menunggu_verifikasi',
              statusVerifikasi: 'menunggu_verifikasi',
              updatedAt: new Date(),
            })
            .where(eq(penilaian.id, r.id));
        }
      }

      const hasil = await recalculatePdResult(pdId, periodeId);
      if (hasil) {
        await db
          .update(hasilPenilaian)
          .set({ submittedAt: new Date() })
          .where(eq(hasilPenilaian.id, hasil.id));
      }

      await logActivity({
        userId: profile.id,
        userName: profile.fullName,
        pdId,
        aktivitas: 'Kirim Penilaian ke Biro Organisasi',
        keterangan: `Mengirim seluruh 11 variabel penilaian untuk diverifikasi Biro Organisasi.`,
      });

      res.json({ ok: true, hasil });
    } catch (err) {
      console.error('Submit penilaian error:', err);
      res.status(500).json({ error: 'Gagal mengirim penilaian ke Biro Organisasi.' });
    }
  });

  router.post(
    '/bukti-dukung/upload',
    requireAuth,
    upload.single('file'),
    async (req: AuthRequest, res) => {
      try {
        const profile = req.profile!;
        const file = req.file;
        if (!file) {
          res.status(400).json({ error: 'File dokumen bukti dukung wajib dilampirkan.' });
          return;
        }
        if (!ALLOWED_MIME_TYPES.has(file.mimetype)) {
          res.status(400).json({
            error: 'Format file tidak didukung. Gunakan PDF, DOCX, XLSX, JPG, atau PNG.',
          });
          return;
        }

        const pdId = req.body?.pdId ? Number(req.body.pdId) : profile.pdId;
        const periodeId = Number(req.body?.periodeId);
        const variabelId = Number(req.body?.variabelId);
        const namaDokumen = String(req.body?.namaDokumen ?? file.originalname).trim();
        const jenisDokumen = String(req.body?.jenisDokumen ?? 'Dokumen Pendukung').trim();
        const tanggalDokumen = String(
          req.body?.tanggalDokumen ?? new Date().toISOString().slice(0, 10),
        ).trim();
        const tahunDokumen = Number(req.body?.tahunDokumen) || new Date().getFullYear();
        const keterangan = String(req.body?.keterangan ?? '').trim();

        if (!pdId || !periodeId || !variabelId) {
          res.status(400).json({ error: 'Parameter PD, periode, dan variabel wajib diisi.' });
          return;
        }
        if (!assertPdAccess(profile, pdId)) {
          res.status(403).json({ error: 'Akses ditolak.' });
          return;
        }

        const [hasil] = await db
          .select()
          .from(hasilPenilaian)
          .where(and(eq(hasilPenilaian.pdId, pdId), eq(hasilPenilaian.periodeId, periodeId)));
        if (hasil?.isLocked && profile.role !== 'admin') {
          res.status(403).json({ error: 'Penilaian sudah terkunci dan tidak dapat ditambah dokumen.' });
          return;
        }

        let [pen] = await db
          .select()
          .from(penilaian)
          .where(
            and(
              eq(penilaian.pdId, pdId),
              eq(penilaian.periodeId, periodeId),
              eq(penilaian.variabelId, variabelId),
            ),
          );

        if (!pen) {
          const [insertedPen] = await db
            .insert(penilaian)
            .values({
              pdId,
              periodeId,
              variabelId,
              statusPengisian: 'sedang_diisi',
              statusVerifikasi: 'belum_dikirim',
            })
            .returning();
          pen = insertedPen;
        }

        if (pen.statusVerifikasi === 'terverifikasi' && profile.role !== 'admin') {
          res.status(403).json({ error: 'Variabel sudah terverifikasi.' });
          return;
        }

        const [insertedDoc] = await db
          .insert(buktiDukung)
          .values({
            penilaianId: pen.id,
            namaDokumen,
            fileName: file.originalname,
            mimeType: file.mimetype,
            fileSize: file.size,
            fileData: file.buffer.toString('base64'),
            jenisDokumen,
            tanggalDokumen,
            tahunDokumen,
            keterangan,
            uploadedBy: profile.id,
          })
          .returning({
            id: buktiDukung.id,
            penilaianId: buktiDukung.penilaianId,
            namaDokumen: buktiDukung.namaDokumen,
            fileName: buktiDukung.fileName,
            mimeType: buktiDukung.mimeType,
            fileSize: buktiDukung.fileSize,
            jenisDokumen: buktiDukung.jenisDokumen,
            tanggalDokumen: buktiDukung.tanggalDokumen,
            tahunDokumen: buktiDukung.tahunDokumen,
            keterangan: buktiDukung.keterangan,
            uploadedAt: buktiDukung.uploadedAt,
          });

        await logActivity({
          userId: profile.id,
          userName: profile.fullName,
          pdId,
          aktivitas: 'Unggah Bukti Dukung',
          keterangan: `Mengunggah dokumen "${namaDokumen}" (${file.originalname}).`,
        });

        res.status(201).json({ dokumen: insertedDoc });
      } catch (err) {
        console.error('Upload bukti dukung error:', err);
        res.status(500).json({ error: 'Gagal mengunggah dokumen bukti dukung.' });
      }
    },
  );

  router.get('/bukti-dukung/:id/file', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const download = req.query['download'] === '1';

      const [doc] = await db.select().from(buktiDukung).where(eq(buktiDukung.id, id));
      if (!doc) {
        res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
        return;
      }

      const [pen] = await db.select().from(penilaian).where(eq(penilaian.id, doc.penilaianId));
      if (!pen || !assertPdAccess(req.profile!, pen.pdId)) {
        res.status(403).json({ error: 'Anda tidak memiliki izin mengakses dokumen PD lain.' });
        return;
      }

      const buffer = Buffer.from(doc.fileData, 'base64');
      const safeName = doc.fileName.replace(/[^a-zA-Z0-9._-]/g, '_');
      res.setHeader('Content-Type', doc.mimeType);
      res.setHeader(
        'Content-Disposition',
        `${download ? 'attachment' : 'inline'}; filename="${safeName}"`,
      );
      res.send(buffer);
    } catch (err) {
      console.error('Download bukti error:', err);
      res.status(500).json({ error: 'Gagal mengunduh dokumen.' });
    }
  });

  router.delete('/bukti-dukung/:id', requireAuth, async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params['id']);
      const [doc] = await db.select().from(buktiDukung).where(eq(buktiDukung.id, id));
      if (!doc) {
        res.status(404).json({ error: 'Dokumen tidak ditemukan.' });
        return;
      }

      const [pen] = await db.select().from(penilaian).where(eq(penilaian.id, doc.penilaianId));
      if (!pen || !assertPdAccess(req.profile!, pen.pdId)) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      if (pen.statusVerifikasi === 'terverifikasi' && req.profile!.role !== 'admin') {
        res.status(403).json({ error: 'Dokumen variabel terverifikasi tidak dapat dihapus.' });
        return;
      }

      await db.delete(buktiDukung).where(eq(buktiDukung.id, id));

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: pen.pdId,
        aktivitas: 'Hapus Bukti Dukung',
        keterangan: `Menghapus dokumen "${doc.namaDokumen}".`,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Delete bukti error:', err);
      res.status(500).json({ error: 'Gagal menghapus dokumen.' });
    }
  });

  // =========================================================================
  // 6. VERIFIKASI BIRO ORGANISASI
  // =========================================================================
  router.post('/verifikasi/variable', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const penilaianId = Number(req.body?.penilaianId);
      const statusVerifikasi = String(req.body?.statusVerifikasi ?? '').trim();
      const catatanVerifikator = String(req.body?.catatanVerifikator ?? '').trim();
      const overrideTingkat = req.body?.tingkatKematangan
        ? Number(req.body.tingkatKematangan)
        : null;

      if (
        !penilaianId ||
        !['terverifikasi', 'dikembalikan', 'tidak_memenuhi', 'menunggu_dokumen'].includes(
          statusVerifikasi,
        )
      ) {
        res.status(400).json({ error: 'Status verifikasi tidak valid.' });
        return;
      }

      if (statusVerifikasi !== 'terverifikasi' && !catatanVerifikator) {
        res.status(400).json({
          error: 'Catatan verifikator wajib diisi apabila penilaian dikembalikan atau ditolak.',
        });
        return;
      }

      const [existing] = await db.select().from(penilaian).where(eq(penilaian.id, penilaianId));
      if (!existing) {
        res.status(404).json({ error: 'Data penilaian variabel tidak ditemukan.' });
        return;
      }

      const finalTingkat = overrideTingkat ?? existing.tingkatKematangan ?? 0;
      const skor = statusVerifikasi === 'terverifikasi' ? finalTingkat : 0;
      const statusPengisian =
        statusVerifikasi === 'terverifikasi' ? 'terverifikasi' : 'perlu_perbaikan';

      await db
        .update(penilaian)
        .set({
          tingkatKematangan: overrideTingkat ?? existing.tingkatKematangan,
          skor,
          statusPengisian,
          statusVerifikasi,
          catatanVerifikator,
          verifiedBy: req.profile!.id,
          verifiedAt: new Date(),
          updatedAt: new Date(),
        })
        .where(eq(penilaian.id, penilaianId));

      const hasil = await recalculatePdResult(existing.pdId, existing.periodeId);

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId: existing.pdId,
        aktivitas: 'Verifikasi Variabel',
        keterangan: `Menetapkan status "${statusVerifikasi}" pada penilaian ID ${penilaianId}.`,
      });

      res.json({ ok: true, hasil });
    } catch (err) {
      console.error('Verifikasi variable error:', err);
      res.status(500).json({ error: 'Gagal menyimpan hasil verifikasi.' });
    }
  });

  router.post('/verifikasi/unlock', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const pdId = Number(req.body?.pdId);
      const periodeId = Number(req.body?.periodeId);
      const alasan = String(req.body?.alasan ?? '').trim();

      if (!pdId || !periodeId || !alasan) {
        res.status(400).json({ error: 'Alasan pembukaan kembali penilaian wajib diisi.' });
        return;
      }

      await db
        .update(penilaian)
        .set({
          statusPengisian: 'perlu_perbaikan',
          statusVerifikasi: 'dikembalikan',
          catatanVerifikator: `[Dibuka Kembali Admin] ${alasan}`,
          skor: 0,
          updatedAt: new Date(),
        })
        .where(and(eq(penilaian.pdId, pdId), eq(penilaian.periodeId, periodeId)));

      await db
        .update(hasilPenilaian)
        .set({
          isLocked: false,
          statusFinal: 'perbaikan',
          skorTotal: 0,
          kategoriSkor: 'Belum Final',
          levelStaging: 0,
          updatedAt: new Date(),
        })
        .where(and(eq(hasilPenilaian.pdId, pdId), eq(hasilPenilaian.periodeId, periodeId)));

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        pdId,
        aktivitas: 'Buka Kunci Penilaian Final',
        keterangan: `Membuka kembali penilaian final untuk koreksi. Alasan: ${alasan}`,
      });

      res.json({ ok: true });
    } catch (err) {
      console.error('Unlock error:', err);
      res.status(500).json({ error: 'Gagal membuka kembali penilaian.' });
    }
  });

  // =========================================================================
  // 7. MONITORING 27 PD, ANALYTICS, GAP ANALYSIS, LOGS, SETTINGS
  // =========================================================================
  router.get('/monitoring', requireAuth, requireAdmin, async (req, res) => {
    try {
      let periodeId = req.query['periodeId'] ? Number(req.query['periodeId']) : 0;
      if (!periodeId) {
        const [active] = await db
          .select()
          .from(periodePenilaian)
          .orderBy(desc(periodePenilaian.tahun), desc(periodePenilaian.id));
        periodeId = active?.id ?? 0;
      }

      const pds = await db.select().from(perangkatDaerah).orderBy(asc(perangkatDaerah.kodePd));
      const hasilRows = periodeId
        ? await db.select().from(hasilPenilaian).where(eq(hasilPenilaian.periodeId, periodeId))
        : [];
      const penRows = periodeId
        ? await db.select().from(penilaian).where(eq(penilaian.periodeId, periodeId))
        : [];

      const hasilByPd = new Map(hasilRows.map((h) => [h.pdId, h]));
      const pensByPd = new Map<number, typeof penRows>();
      for (const p of penRows) {
        const list = pensByPd.get(p.pdId) ?? [];
        list.push(p);
        pensByPd.set(p.pdId, list);
      }

      const rows = pds.map((pd) => {
        const pdPens = pensByPd.get(pd.id) ?? [];
        const filledCount = pdPens.filter((p) => p.tingkatKematangan !== null).length;
        const verifiedCount = pdPens.filter((p) => p.statusVerifikasi === 'terverifikasi').length;
        const progres = Math.round((filledCount / 11) * 100);
        const hasil = hasilByPd.get(pd.id);

        return {
          pdId: pd.id,
          kodePd: pd.kodePd,
          namaPd: pd.namaPd,
          kepalaPd: pd.kepalaPd,
          namaOperator: pd.namaOperator,
          statusPd: pd.status,
          progres,
          filledCount,
          verifiedCount,
          skorSementara: hasil?.skorSementara ?? 0,
          skorTotal: hasil?.skorTotal ?? 0,
          kategoriSkor: hasil?.kategoriSkor ?? 'Belum Dinilai',
          levelStaging: hasil?.levelStaging ?? 0,
          statusFinal: hasil?.statusFinal ?? 'belum',
          isLocked: hasil?.isLocked ?? false,
          verifiedAt: hasil?.verifiedAt ?? null,
        };
      });

      res.json({ periodeId, rows });
    } catch (err) {
      console.error('Monitoring error:', err);
      res.status(500).json({ error: 'Gagal memuat dashboard monitoring 27 PD.' });
    }
  });

  router.get('/analytics', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      let periodeId = req.query['periodeId'] ? Number(req.query['periodeId']) : 0;
      if (!periodeId) {
        const [active] = await db
          .select()
          .from(periodePenilaian)
          .orderBy(desc(periodePenilaian.tahun), desc(periodePenilaian.id));
        periodeId = active?.id ?? 0;
      }

      const vars = await db
        .select()
        .from(variabelPenilaian)
        .orderBy(asc(variabelPenilaian.urutan));

      const pds =
        profile.role === 'admin'
          ? await db.select().from(perangkatDaerah).orderBy(asc(perangkatDaerah.kodePd))
          : profile.pdId
            ? await db
                .select()
                .from(perangkatDaerah)
                .where(eq(perangkatDaerah.id, profile.pdId))
            : [];

      const pdIds = pds.map((p) => p.id);

      const penRows =
        periodeId && pdIds.length > 0
          ? await db
              .select()
              .from(penilaian)
              .where(and(eq(penilaian.periodeId, periodeId), inArray(penilaian.pdId, pdIds)))
          : [];

      const hasilRows =
        periodeId && pdIds.length > 0
          ? await db
              .select()
              .from(hasilPenilaian)
              .where(
                and(eq(hasilPenilaian.periodeId, periodeId), inArray(hasilPenilaian.pdId, pdIds)),
              )
          : [];

      // Official verified stats vs all-filled stats
      const variableAnalysis = vars.map((v) => {
        const vPens = penRows.filter(
          (p) => p.variabelId === v.id && p.statusVerifikasi === 'terverifikasi',
        );
        const levelCounts = { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0 } as Record<number, number>;
        let sum = 0;
        for (const p of vPens) {
          const lvl = p.tingkatKematangan ?? 0;
          if (lvl >= 1 && lvl <= 5) {
            levelCounts[lvl]++;
            sum += lvl;
          }
        }
        const avgOfficial = vPens.length > 0 ? Number((sum / vPens.length).toFixed(2)) : 0;

        // Also compute filled (including unverified) average for early gap monitoring
        const vFilled = penRows.filter(
          (p) => p.variabelId === v.id && p.tingkatKematangan !== null,
        );
        const avgFilled =
          vFilled.length > 0
            ? Number(
                (
                  vFilled.reduce((acc, r) => acc + (r.tingkatKematangan ?? 0), 0) / vFilled.length
                ).toFixed(2),
              )
            : 0;

        const dominantLevel = avgOfficial > 0 ? Math.max(1, Math.min(5, Math.round(avgOfficial))) : 1;

        return {
          variabelId: v.id,
          nomorVariabel: v.nomorVariabel,
          namaVariabel: v.namaVariabel,
          verifiedCount: vPens.length,
          filledCount: vFilled.length,
          avgOfficial,
          avgFilled,
          levelCounts,
          lowLevelCount: levelCounts[1] + levelCounts[2],
          highLevelCount: levelCounts[4] + levelCounts[5],
          rekomendasi: RECOMMENDATIONS_BY_LEVEL[dominantLevel] ?? RECOMMENDATIONS_BY_LEVEL[1],
        };
      });

      const bands = await getClassificationConfig();
      const categoryCounts = bands.map((b) => ({
        kategori: b.key,
        color: b.color,
        jumlah: hasilRows.filter((h) => h.statusFinal === 'selesai' && h.kategoriSkor === b.key)
          .length,
      }));

      const stagingCounts = [1, 2, 3, 4, 5].map((lvl) => ({
        level: `Tingkat ${['I', 'II', 'III', 'IV', 'V'][lvl - 1]}`,
        tingkat: lvl,
        jumlah: hasilRows.filter((h) => h.statusFinal === 'selesai' && h.levelStaging === lvl)
          .length,
      }));

      const statusCounts = {
        belum: pds.length - hasilRows.filter((h) => h.statusFinal !== 'belum').length,
        proses: hasilRows.filter((h) => h.statusFinal === 'proses').length,
        dikirim: hasilRows.filter((h) => h.statusFinal === 'dikirim').length,
        verifikasi: hasilRows.filter((h) => h.statusFinal === 'verifikasi').length,
        perbaikan: hasilRows.filter((h) => h.statusFinal === 'perbaikan').length,
        selesai: hasilRows.filter((h) => h.statusFinal === 'selesai').length,
      };

      const verifiedResults = hasilRows.filter((h) => h.statusFinal === 'selesai');
      const avgTotalScore =
        verifiedResults.length > 0
          ? Number(
              (
                verifiedResults.reduce((acc, r) => acc + r.skorTotal, 0) / verifiedResults.length
              ).toFixed(2),
            )
          : 0;

      res.json({
        periodeId,
        totalPd: pds.length,
        avgTotalScore,
        statusCounts,
        categoryCounts,
        stagingCounts,
        variableAnalysis,
        recommendationsMap: RECOMMENDATIONS_BY_LEVEL,
      });
    } catch (err) {
      console.error('Analytics error:', err);
      res.status(500).json({ error: 'Gagal memuat data analitik kematangan.' });
    }
  });

  router.get('/logs', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      const logs =
        profile.role === 'admin'
          ? await db
              .select()
              .from(riwayatAktivitas)
              .orderBy(desc(riwayatAktivitas.createdAt))
              .limit(150)
          : profile.pdId
            ? await db
                .select()
                .from(riwayatAktivitas)
                .where(eq(riwayatAktivitas.pdId, profile.pdId))
                .orderBy(desc(riwayatAktivitas.createdAt))
                .limit(100)
            : [];
      res.json({ logs });
    } catch (err) {
      console.error('Fetch logs error:', err);
      res.status(500).json({ error: 'Gagal memuat riwayat aktivitas.' });
    }
  });

  router.get('/settings', requireAuth, async (_req, res) => {
    try {
      const bands = await getClassificationConfig();
      res.json({ classificationBands: bands });
    } catch (err) {
      console.error('Get settings error:', err);
      res.status(500).json({ error: 'Gagal memuat pengaturan.' });
    }
  });

  router.put('/settings', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      const bands = req.body?.classificationBands as ClassificationBand[] | undefined;
      if (!Array.isArray(bands) || bands.length !== 5) {
        res.status(400).json({ error: 'Konfigurasi rentang klasifikasi harus terdiri dari 5 kategori.' });
        return;
      }

      for (const b of bands) {
        if (
          typeof b.key !== 'string' ||
          !Number.isInteger(Number(b.min)) ||
          !Number.isInteger(Number(b.max)) ||
          Number(b.min) > Number(b.max)
        ) {
          res.status(400).json({ error: 'Setiap rentang nilai harus berupa bilangan bulat valid.' });
          return;
        }
      }

      await db
        .insert(pengaturanAplikasi)
        .values({
          key: 'klasifikasi_skor',
          value: JSON.stringify(bands),
          updatedAt: new Date(),
        })
        .onConflictDoUpdate({
          target: pengaturanAplikasi.key,
          set: { value: JSON.stringify(bands), updatedAt: new Date() },
        });

      // Recompute kategoriSkor for finalized assessments
      const allHasil = await db
        .select()
        .from(hasilPenilaian)
        .where(eq(hasilPenilaian.statusFinal, 'selesai'));
      for (const h of allHasil) {
        const kategori = classifyScore(h.skorTotal, bands);
        await db
          .update(hasilPenilaian)
          .set({ kategoriSkor: kategori })
          .where(eq(hasilPenilaian.id, h.id));
      }

      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Perbarui Konfigurasi Klasifikasi',
        keterangan: 'Memperbarui batas rentang skor kategori kematangan organisasi.',
      });

      res.json({ ok: true, classificationBands: bands });
    } catch (err) {
      console.error('Update settings error:', err);
      res.status(500).json({ error: 'Gagal menyimpan konfigurasi aplikasi.' });
    }
  });

  router.get('/settings/cloud-status', requireAuth, requireAdmin, async (_req, res) => {
    try {
      const [
        pdCount,
        profileCount,
        varCount,
        indCount,
        periodeCount,
        penilaianCount,
        buktiCount,
        hasilCount,
        logCount,
      ] = await Promise.all([
        db.select({ c: sql<number>`count(*)::int` }).from(perangkatDaerah),
        db.select({ c: sql<number>`count(*)::int` }).from(profiles),
        db.select({ c: sql<number>`count(*)::int` }).from(variabelPenilaian),
        db.select({ c: sql<number>`count(*)::int` }).from(indikatorKematangan),
        db.select({ c: sql<number>`count(*)::int` }).from(periodePenilaian),
        db.select({ c: sql<number>`count(*)::int` }).from(penilaian),
        db.select({ c: sql<number>`count(*)::int` }).from(buktiDukung),
        db.select({ c: sql<number>`count(*)::int` }).from(hasilPenilaian),
        db.select({ c: sql<number>`count(*)::int` }).from(riwayatAktivitas),
      ]);

      const [latestLog] = await db
        .select({ createdAt: riwayatAktivitas.createdAt, aktivitas: riwayatAktivitas.aktivitas })
        .from(riwayatAktivitas)
        .orderBy(desc(riwayatAktivitas.createdAt))
        .limit(1);

      const counts = {
        perangkatDaerah: pdCount[0]?.c ?? 0,
        profiles: profileCount[0]?.c ?? 0,
        variabelPenilaian: varCount[0]?.c ?? 0,
        indikatorKematangan: indCount[0]?.c ?? 0,
        periodePenilaian: periodeCount[0]?.c ?? 0,
        penilaian: penilaianCount[0]?.c ?? 0,
        buktiDukung: buktiCount[0]?.c ?? 0,
        hasilPenilaian: hasilCount[0]?.c ?? 0,
        riwayatAktivitas: logCount[0]?.c ?? 0,
      };

      res.json({
        dbConnected: true,
        seedComplete:
          counts.perangkatDaerah >= 27 &&
          counts.variabelPenilaian >= 11 &&
          counts.indikatorKematangan >= 55,
        runtimePlatform: process.env['VERCEL'] ? 'Vercel Serverless' : 'Node.js Express',
        sslEnabled: process.env['SQL_SSL'] === 'true',
        firebaseProjectId: firebaseConfig.projectId,
        firebaseAuthDomain: firebaseConfig.authDomain,
        envStatus: {
          sqlHost: Boolean(process.env['SQL_HOST']),
          sqlUser: Boolean(process.env['SQL_USER']),
          sqlPassword: Boolean(process.env['SQL_PASSWORD']),
          sqlDbName: Boolean(process.env['SQL_DB_NAME']),
          sessionSecret: Boolean(process.env['SESSION_SECRET']),
          adminPasscode: Boolean(process.env['ADMIN_PASSCODE']?.trim()),
        },
        counts,
        lastSyncAt: latestLog?.createdAt ?? new Date().toISOString(),
        lastActivity: latestLog?.aktivitas ?? 'Inisialisasi Sistem',
        checkedAt: new Date().toISOString(),
      });
    } catch (err) {
      console.error('Cloud status check error:', err);
      res.status(500).json({ error: 'Gagal memeriksa status sinkronisasi cloud.' });
    }
  });

  router.post('/settings/sync-seed', requireAuth, requireAdmin, async (req: AuthRequest, res) => {
    try {
      await ensureSeeded();
      await logActivity({
        userId: req.profile!.id,
        userName: req.profile!.fullName,
        aktivitas: 'Sinkronisasi Data Master Cloud',
        keterangan: 'Memverifikasi dan menyinkronkan 27 PD, 11 variabel, dan 55 indikator pada PostgreSQL.',
      });
      res.json({ ok: true, syncedAt: new Date().toISOString() });
    } catch (err) {
      console.error('Sync seed error:', err);
      res.status(500).json({ error: 'Gagal menyinkronkan data master cloud.' });
    }
  });

  // =========================================================================
  // 8. FULL REPORT DATA FOR EXPORT (PDF / EXCEL / WORD)
  // =========================================================================
  router.get('/reports/summary', requireAuth, async (req: AuthRequest, res) => {
    try {
      const profile = req.profile!;
      let periodeId = req.query['periodeId'] ? Number(req.query['periodeId']) : 0;
      if (!periodeId) {
        const [active] = await db
          .select()
          .from(periodePenilaian)
          .orderBy(desc(periodePenilaian.tahun), desc(periodePenilaian.id));
        periodeId = active?.id ?? 0;
      }

      const requestedPdId = req.query['pdId'] ? Number(req.query['pdId']) : null;
      if (profile.role !== 'admin' && requestedPdId && requestedPdId !== profile.pdId) {
        res.status(403).json({ error: 'Akses ditolak.' });
        return;
      }

      const targetPdId = profile.role === 'admin' ? requestedPdId : profile.pdId;

      const [periode] = periodeId
        ? await db.select().from(periodePenilaian).where(eq(periodePenilaian.id, periodeId))
        : [];
      const vars = await db
        .select()
        .from(variabelPenilaian)
        .orderBy(asc(variabelPenilaian.urutan));

      const pds = targetPdId
        ? await db.select().from(perangkatDaerah).where(eq(perangkatDaerah.id, targetPdId))
        : await db.select().from(perangkatDaerah).orderBy(asc(perangkatDaerah.kodePd));

      const pdIds = pds.map((p) => p.id);
      const penRows =
        periodeId && pdIds.length > 0
          ? await db
              .select()
              .from(penilaian)
              .where(and(eq(penilaian.periodeId, periodeId), inArray(penilaian.pdId, pdIds)))
          : [];
      const hasilRows =
        periodeId && pdIds.length > 0
          ? await db
              .select()
              .from(hasilPenilaian)
              .where(
                and(eq(hasilPenilaian.periodeId, periodeId), inArray(hasilPenilaian.pdId, pdIds)),
              )
          : [];
      const penIds = penRows.map((p) => p.id);
      const buktiRows =
        penIds.length > 0
          ? await db
              .select({
                id: buktiDukung.id,
                penilaianId: buktiDukung.penilaianId,
                namaDokumen: buktiDukung.namaDokumen,
                fileName: buktiDukung.fileName,
                jenisDokumen: buktiDukung.jenisDokumen,
                tanggalDokumen: buktiDukung.tanggalDokumen,
                tahunDokumen: buktiDukung.tahunDokumen,
                keterangan: buktiDukung.keterangan,
              })
              .from(buktiDukung)
              .where(inArray(buktiDukung.penilaianId, penIds))
          : [];

      res.json({
        periode,
        variabels: vars,
        perangkatDaerah: pds,
        penilaian: penRows,
        hasil: hasilRows,
        buktiDukung: buktiRows,
      });
    } catch (err) {
      console.error('Report summary error:', err);
      res.status(500).json({ error: 'Gagal menyiapkan data laporan.' });
    }
  });

  return router;
}
