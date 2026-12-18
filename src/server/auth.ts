import crypto from 'node:crypto';
import type { Request, Response, NextFunction } from 'express';
import { eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { profiles } from '../db/schema.ts';
import { adminAuth } from '../lib/firebase-admin.ts';

const EPHEMERAL_SECRET = crypto.randomBytes(32).toString('hex');

function getSigningSecret(): string {
  return process.env['SESSION_SECRET'] || EPHEMERAL_SECRET;
}

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const expected = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (expected.length !== derived.length) return false;
  return crypto.timingSafeEqual(expected, derived);
}

export interface SessionPayload {
  profileId: number;
  role: 'admin' | 'operator';
  pdId: number | null;
  exp: number;
}

export function signSessionToken(payload: Omit<SessionPayload, 'exp'>): string {
  const fullPayload: SessionPayload = {
    ...payload,
    exp: Date.now() + 1000 * 60 * 60 * 12, // 12 hours
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');
  return `simkopd.${encoded}.${sig}`;
}

export function verifySessionToken(token: string): SessionPayload | null {
  if (!token.startsWith('simkopd.')) return null;
  const parts = token.split('.');
  if (parts.length !== 3) return null;
  const [, encoded, sig] = parts;
  if (!encoded || !sig) return null;

  const expectedSig = crypto
    .createHmac('sha256', getSigningSecret())
    .update(encoded)
    .digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }

  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as SessionPayload;
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

export interface AuthUserProfile {
  id: number;
  uid: string | null;
  username: string;
  fullName: string;
  email: string;
  role: 'admin' | 'operator';
  pdId: number | null;
  isActive: boolean;
}

export interface AuthRequest extends Request {
  profile?: AuthUserProfile;
}

const ADMIN_EMAIL_ALLOWLIST = new Set(['kelembagaan.provgtlo@gmail.com']);

export const requireAuth = async (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authHeader = req.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    res.status(401).json({ error: 'Autentikasi diperlukan. Silakan login terlebih dahulu.' });
    return;
  }

  const token = authHeader.slice('Bearer '.length).trim();
  if (!token) {
    res.status(401).json({ error: 'Token autentikasi kosong.' });
    return;
  }

  try {
    // 1. Check custom SIMKOPD session token
    const session = verifySessionToken(token);
    if (session) {
      const [found] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.id, session.profileId));

      if (!found || !found.isActive) {
        res.status(403).json({ error: 'Akun Anda tidak aktif atau tidak ditemukan.' });
        return;
      }

      req.profile = {
        id: found.id,
        uid: found.uid,
        username: found.username,
        fullName: found.fullName,
        email: found.email,
        role: found.role === 'admin' ? 'admin' : 'operator',
        pdId: found.pdId,
        isActive: found.isActive,
      };
      next();
      return;
    }

    // 2. Otherwise verify Firebase ID Token
    const decoded = await adminAuth.verifyIdToken(token);
    const email = (decoded.email ?? '').toLowerCase().trim();

    let [found] = await db.select().from(profiles).where(eq(profiles.uid, decoded.uid));
    if (!found && email) {
      const byEmail = await db.select().from(profiles).where(eq(profiles.email, email));
      if (byEmail[0]) {
        const [updated] = await db
          .update(profiles)
          .set({ uid: decoded.uid })
          .where(eq(profiles.id, byEmail[0].id))
          .returning();
        found = updated;
      }
    }

    // Auto-provision admin profile if allowlisted email signs in with Google
    if (!found && ADMIN_EMAIL_ALLOWLIST.has(email)) {
      const [adminByUsername] = await db
        .select()
        .from(profiles)
        .where(eq(profiles.username, 'admin'));
      if (adminByUsername) {
        const [updated] = await db
          .update(profiles)
          .set({
            uid: decoded.uid,
            email,
            fullName: decoded.name || adminByUsername.fullName,
          })
          .where(eq(profiles.id, adminByUsername.id))
          .returning();
        found = updated;
      } else {
        const [inserted] = await db
          .insert(profiles)
          .values({
            uid: decoded.uid,
            username: 'admin',
            fullName: decoded.name || 'Administrator Biro Organisasi',
            email,
            role: 'admin',
            pdId: null,
            isActive: true,
          })
          .returning();
        found = inserted;
      }
    }

    if (!found) {
      res.status(403).json({
        error: 'Akun Google Anda belum terdaftar pada SIMKOPD. Hubungi Biro Organisasi.',
      });
      return;
    }

    if (!found.isActive) {
      res.status(403).json({ error: 'Akun Anda sedang dinonaktifkan oleh Administrator.' });
      return;
    }

    req.profile = {
      id: found.id,
      uid: found.uid,
      username: found.username,
      fullName: found.fullName,
      email: found.email,
      role: found.role === 'admin' ? 'admin' : 'operator',
      pdId: found.pdId,
      isActive: found.isActive,
    };
    next();
  } catch (error) {
    console.error('Authentication error:', error);
    res.status(401).json({ error: 'Sesi tidak valid atau telah berakhir. Silakan login kembali.' });
  }
};

export const requireAdmin = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  if (!req.profile || req.profile.role !== 'admin') {
    res.status(403).json({ error: 'Akses ditolak. Fitur ini khusus Administrator Biro Organisasi.' });
    return;
  }
  next();
};

export function assertPdAccess(profile: AuthUserProfile, targetPdId: number): boolean {
  if (profile.role === 'admin') return true;
  return profile.pdId !== null && profile.pdId === targetPdId;
}
