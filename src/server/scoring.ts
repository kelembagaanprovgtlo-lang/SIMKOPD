import { and, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import { hasilPenilaian, pengaturanAplikasi, penilaian } from '../db/schema.ts';
import { DEFAULT_CLASSIFICATION_CONFIG } from './seedData.ts';

export interface ClassificationBand {
  key: string;
  min: number;
  max: number;
  color: string;
}

export async function getClassificationConfig(): Promise<ClassificationBand[]> {
  try {
    const [row] = await db
      .select()
      .from(pengaturanAplikasi)
      .where(eq(pengaturanAplikasi.key, 'klasifikasi_skor'));
    if (!row) return DEFAULT_CLASSIFICATION_CONFIG;
    const parsed = JSON.parse(row.value) as ClassificationBand[];
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : DEFAULT_CLASSIFICATION_CONFIG;
  } catch {
    return DEFAULT_CLASSIFICATION_CONFIG;
  }
}

export function classifyScore(score: number, bands: ClassificationBand[]): string {
  if (score < 11) return 'Belum Dinilai';
  for (const b of bands) {
    if (score >= b.min && score <= b.max) {
      return b.key;
    }
  }
  if (score > 46) return 'Sangat Tinggi';
  return 'Sangat Rendah';
}

export async function recalculatePdResult(pdId: number, periodeId: number) {
  const rows = await db
    .select()
    .from(penilaian)
    .where(and(eq(penilaian.pdId, pdId), eq(penilaian.periodeId, periodeId)));

  const bands = await getClassificationConfig();

  const filledRows = rows.filter(
    (r) => typeof r.tingkatKematangan === 'number' && r.tingkatKematangan >= 1 && r.tingkatKematangan <= 5,
  );
  const verifiedRows = filledRows.filter((r) => r.statusVerifikasi === 'terverifikasi');
  const returnedRows = rows.filter(
    (r) =>
      r.statusVerifikasi === 'dikembalikan' ||
      r.statusVerifikasi === 'tidak_memenuhi' ||
      r.statusVerifikasi === 'menunggu_dokumen',
  );
  const submittedRows = rows.filter((r) => r.statusVerifikasi === 'menunggu_verifikasi');

  const skorSementara = filledRows.reduce((acc, r) => acc + (r.tingkatKematangan ?? 0), 0);

  // Official score ONLY from verified variables; full official classification & staging level when all 11 are verified
  const all11Verified = verifiedRows.length === 11;
  const skorTotal = all11Verified
    ? verifiedRows.reduce((acc, r) => acc + (r.tingkatKematangan ?? 0), 0)
    : verifiedRows.reduce((acc, r) => acc + (r.tingkatKematangan ?? 0), 0);

  const kategoriSkor = all11Verified ? classifyScore(skorTotal, bands) : 'Menunggu Verifikasi Penuh';

  // Staging area: lowest maturity level among all 11 verified variables
  const levelStaging = all11Verified
    ? Math.min(...verifiedRows.map((r) => r.tingkatKematangan ?? 5))
    : 0;

  let statusFinal = 'belum';
  if (all11Verified) {
    statusFinal = 'selesai';
  } else if (returnedRows.length > 0) {
    statusFinal = 'perbaikan';
  } else if (submittedRows.length > 0 && verifiedRows.length > 0) {
    statusFinal = 'verifikasi';
  } else if (submittedRows.length === 11) {
    statusFinal = 'dikirim';
  } else if (submittedRows.length > 0) {
    statusFinal = 'verifikasi';
  } else if (filledRows.length > 0) {
    statusFinal = 'proses';
  }

  const [existing] = await db
    .select()
    .from(hasilPenilaian)
    .where(and(eq(hasilPenilaian.pdId, pdId), eq(hasilPenilaian.periodeId, periodeId)));

  const isLocked = all11Verified ? true : (existing?.isLocked ?? false);

  const payload = {
    pdId,
    periodeId,
    skorSementara,
    skorTotal: all11Verified ? skorTotal : 0,
    kategoriSkor: all11Verified ? kategoriSkor : 'Belum Final',
    levelStaging,
    statusFinal,
    isLocked,
    verifiedAt: all11Verified ? new Date() : existing?.verifiedAt ?? null,
    updatedAt: new Date(),
  };

  if (existing) {
    const [updated] = await db
      .update(hasilPenilaian)
      .set(payload)
      .where(eq(hasilPenilaian.id, existing.id))
      .returning();
    return updated;
  } else {
    const [inserted] = await db.insert(hasilPenilaian).values(payload).returning();
    return inserted;
  }
}
