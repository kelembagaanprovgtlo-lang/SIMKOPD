import * as XLSX from 'xlsx';
import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type {
  AnalyticsResponse,
  BuktiDukungItem,
  HasilPenilaianItem,
  MonitoringRow,
  PenilaianRow,
  PerangkatDaerahItem,
  PeriodeItem,
  VariabelItem,
} from '../types/simkopd.ts';
import { ROMAN_LEVELS } from '../types/simkopd.ts';

function triggerBlobDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function exportAllPdExcel(
  rows: MonitoringRow[],
  periode: PeriodeItem | undefined,
  analytics: AnalyticsResponse | null,
) {
  const wb = XLSX.utils.book_new();

  const rekapSheetData = rows.map((r, idx) => ({
    No: idx + 1,
    'Kode PD': r.kodePd,
    'Perangkat Daerah': r.namaPd,
    'Kepala PD': r.kepalaPd || '-',
    'Progres (%)': r.progres,
    'Skor Sementara': r.skorSementara,
    'Skor Resmi': r.statusFinal === 'selesai' ? r.skorTotal : '-',
    'Kategori Kematangan': r.statusFinal === 'selesai' ? r.kategoriSkor : 'Belum Final',
    'Level Staging Area':
      r.statusFinal === 'selesai' && r.levelStaging > 0
        ? `Tingkat ${ROMAN_LEVELS[r.levelStaging]}`
        : '-',
    Status: r.statusFinal.toUpperCase(),
  }));
  const ws1 = XLSX.utils.json_to_sheet(rekapSheetData);
  XLSX.utils.book_append_sheet(wb, ws1, 'Rekap 27 PD');

  if (analytics) {
    const varSheetData = analytics.variableAnalysis.map((v) => ({
      No: v.nomorVariabel,
      Variabel: v.namaVariabel,
      'Terverifikasi (PD)': v.verifiedCount,
      'Rata-rata Skor Resmi': v.avgOfficial,
      'Tingkat I': v.levelCounts[1] || 0,
      'Tingkat II': v.levelCounts[2] || 0,
      'Tingkat III': v.levelCounts[3] || 0,
      'Tingkat IV': v.levelCounts[4] || 0,
      'Tingkat V': v.levelCounts[5] || 0,
      'Rekomendasi Pembinaan': v.rekomendasi,
    }));
    const ws2 = XLSX.utils.json_to_sheet(varSheetData);
    XLSX.utils.book_append_sheet(wb, ws2, 'Analisis 11 Variabel');
  }

  const year = periode?.tahun ?? new Date().getFullYear();
  XLSX.writeFile(wb, `SIMKOPD_Rekap_27_PD_Gorontalo_${year}.xlsx`);
}

export function exportSinglePdExcel(params: {
  pd: PerangkatDaerahItem;
  periode: PeriodeItem | undefined;
  variabels: VariabelItem[];
  penilaianList: PenilaianRow[];
  hasil: HasilPenilaianItem | undefined;
  buktiList: BuktiDukungItem[];
}) {
  const { pd, periode, variabels, penilaianList, hasil, buktiList } = params;
  const wb = XLSX.utils.book_new();

  const penByVar = new Map(penilaianList.map((p) => [p.variabelId, p]));
  const varRows = variabels.map((v) => {
    const p = penByVar.get(v.id);
    const docs = p ? buktiList.filter((b) => b.penilaianId === p.id) : [];
    return {
      'No. Variabel': v.nomorVariabel,
      Variabel: v.namaVariabel,
      'Tingkat Dipilih': p?.tingkatKematangan ? `Tingkat ${ROMAN_LEVELS[p.tingkatKematangan]}` : '-',
      'Skor Resmi': p?.statusVerifikasi === 'terverifikasi' ? p.skor : 0,
      'Status Verifikasi': p?.statusVerifikasi ?? 'belum_dikirim',
      'Penjelasan PD': p?.penjelasanPd ?? '',
      'Catatan Verifikator': p?.catatanVerifikator ?? '',
      'Jumlah Bukti Dukung': docs.length,
    };
  });

  const ws1 = XLSX.utils.json_to_sheet(varRows);
  XLSX.utils.book_append_sheet(wb, ws1, 'Penilaian 11 Variabel');

  const summaryRows = [
    { Keterangan: 'Kode Perangkat Daerah', Nilai: pd.kodePd },
    { Keterangan: 'Nama Perangkat Daerah', Nilai: pd.namaPd },
    { Keterangan: 'Kepala Perangkat Daerah', Nilai: pd.kepalaPd || '-' },
    { Keterangan: 'Periode Penilaian', Nilai: periode?.namaPeriode ?? '-' },
    { Keterangan: 'Skor Total Resmi', Nilai: hasil?.statusFinal === 'selesai' ? hasil.skorTotal : 'Belum Final' },
    { Keterangan: 'Kategori Skor', Nilai: hasil?.kategoriSkor ?? 'Belum Dinilai' },
    {
      Keterangan: 'Level Kematangan (Staging Area)',
      Nilai:
        hasil?.levelStaging && hasil.levelStaging > 0
          ? `Tingkat ${ROMAN_LEVELS[hasil.levelStaging]}`
          : 'Belum Final',
    },
  ];
  const ws2 = XLSX.utils.json_to_sheet(summaryRows);
  XLSX.utils.book_append_sheet(wb, ws2, 'Ringkasan Hasil');

  XLSX.writeFile(wb, `SIMKOPD_${pd.kodePd}_${periode?.tahun ?? 2026}.xlsx`);
}

export function exportAllPdPdf(rows: MonitoringRow[], periode: PeriodeItem | undefined) {
  const doc = new jsPDF({ orientation: 'landscape', unit: 'mm', format: 'a4' });
  doc.setFontSize(13);
  doc.text('PEMERINTAH PROVINSI GORONTALO — BIRO ORGANISASI SETDA', 14, 15);
  doc.setFontSize(11);
  doc.text(
    `Rekapitulasi Penilaian Kematangan Organisasi 27 Perangkat Daerah (${periode?.namaPeriode ?? 'Tahun 2026'})`,
    14,
    22,
  );

  autoTable(doc, {
    startY: 28,
    head: [
      [
        'No',
        'Kode',
        'Perangkat Daerah',
        'Progres',
        'Skor Sementara',
        'Skor Resmi',
        'Kategori Skor',
        'Level Staging',
        'Status',
      ],
    ],
    body: rows.map((r, i) => [
      String(i + 1),
      r.kodePd,
      r.namaPd,
      `${r.progres}%`,
      String(r.skorSementara),
      r.statusFinal === 'selesai' ? String(r.skorTotal) : '-',
      r.statusFinal === 'selesai' ? r.kategoriSkor : 'Belum Final',
      r.statusFinal === 'selesai' && r.levelStaging > 0
        ? `Tingkat ${ROMAN_LEVELS[r.levelStaging]}`
        : '-',
      r.statusFinal.toUpperCase(),
    ]),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 37, 69] },
  });

  doc.save(`SIMKOPD_Rekap_27_PD_${periode?.tahun ?? 2026}.pdf`);
}

export function exportSinglePdPdf(params: {
  pd: PerangkatDaerahItem;
  periode: PeriodeItem | undefined;
  variabels: VariabelItem[];
  penilaianList: PenilaianRow[];
  hasil: HasilPenilaianItem | undefined;
  verifikatorName?: string;
}) {
  const { pd, periode, variabels, penilaianList, hasil, verifikatorName } = params;
  const doc = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });

  doc.setFontSize(11);
  doc.text('PEMERINTAH PROVINSI GORONTALO', 105, 14, { align: 'center' });
  doc.setFontSize(12);
  doc.text('BERITA ACARA & LAPORAN HASIL PENILAIAN KEMATANGAN ORGANISASI', 105, 20, {
    align: 'center',
  });
  doc.setFontSize(9);
  doc.text('Biro Organisasi Sekretariat Daerah Provinsi Gorontalo', 105, 25, { align: 'center' });

  doc.setLineWidth(0.5);
  doc.line(14, 28, 196, 28);

  doc.setFontSize(9.5);
  doc.text(`Perangkat Daerah : ${pd.namaPd} (${pd.kodePd})`, 14, 35);
  doc.text(`Kepala PD        : ${pd.kepalaPd || '-'}`, 14, 41);
  doc.text(`Periode Penilaian: ${periode?.namaPeriode ?? '-'} (${periode?.tahun ?? '-'})`, 14, 47);
  doc.text(
    `Skor Resmi Total : ${hasil?.statusFinal === 'selesai' ? `${hasil.skorTotal} / 55 (${hasil.kategoriSkor})` : 'Menunggu Verifikasi Final'}`,
    14,
    53,
  );
  doc.text(
    `Level Kematangan (Staging Area): ${
      hasil?.statusFinal === 'selesai' && hasil.levelStaging > 0
        ? `Tingkat ${ROMAN_LEVELS[hasil.levelStaging]}`
        : 'Belum Final'
    }`,
    14,
    59,
  );

  const penByVar = new Map(penilaianList.map((p) => [p.variabelId, p]));

  autoTable(doc, {
    startY: 65,
    head: [['No', 'Variabel Kematangan', 'Tingkat', 'Skor Resmi', 'Status', 'Catatan Verifikator']],
    body: variabels.map((v) => {
      const p = penByVar.get(v.id);
      return [
        String(v.nomorVariabel),
        v.namaVariabel,
        p?.tingkatKematangan ? `Tingkat ${ROMAN_LEVELS[p.tingkatKematangan]}` : '-',
        p?.statusVerifikasi === 'terverifikasi' ? String(p.skor) : '-',
        p?.statusVerifikasi ?? 'belum_dikirim',
        p?.catatanVerifikator || '-',
      ];
    }),
    styles: { fontSize: 8, cellPadding: 2 },
    headStyles: { fillColor: [11, 37, 69] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? 180;
  const sigY = Math.min(finalY + 14, 255);

  const signerTitle =
    pd.namaPd.trim().toLowerCase() === 'sekretariat daerah'
      ? 'Sekretaris Daerah'
      : `Kepala ${pd.namaPd.slice(0, 38)}`;

  doc.setFontSize(9);
  doc.text('Mengetahui,', 24, sigY);
  doc.text(signerTitle, 24, sigY + 5);
  doc.text(pd.kepalaPd || '(_______________________)', 24, sigY + 24);
  if (pd.nipKepalaPd) doc.text(`NIP. ${pd.nipKepalaPd}`, 24, sigY + 29);

  doc.text('Gorontalo, ' + new Date().toLocaleDateString('id-ID'), 130, sigY);
  doc.text('Pejabat Verifikator Biro Organisasi', 130, sigY + 5);
  doc.text(verifikatorName || '(_______________________)', 130, sigY + 24);

  doc.save(`Laporan_SIMKOPD_${pd.kodePd}_${periode?.tahun ?? 2026}.pdf`);
}

export function exportWordReport(params: {
  title: string;
  periode: PeriodeItem | undefined;
  pd?: PerangkatDaerahItem;
  variabels: VariabelItem[];
  penilaianList?: PenilaianRow[];
  hasil?: HasilPenilaianItem;
  monitoringRows?: MonitoringRow[];
}) {
  const { title, periode, pd, variabels, penilaianList = [], hasil, monitoringRows } = params;
  const penByVar = new Map(penilaianList.map((p) => [p.variabelId, p]));

  const rowsHtml = monitoringRows
    ? `
      <table>
        <thead>
          <tr>
            <th>No</th><th>Kode</th><th>Perangkat Daerah</th><th>Progres</th><th>Skor Resmi</th><th>Kategori</th><th>Level Staging</th><th>Status</th>
          </tr>
        </thead>
        <tbody>
          ${monitoringRows
            .map(
              (r, i) => `
            <tr>
              <td>${i + 1}</td>
              <td>${r.kodePd}</td>
              <td>${r.namaPd}</td>
              <td>${r.progres}%</td>
              <td>${r.statusFinal === 'selesai' ? r.skorTotal : '-'}</td>
              <td>${r.statusFinal === 'selesai' ? r.kategoriSkor : 'Belum Final'}</td>
              <td>${r.statusFinal === 'selesai' && r.levelStaging > 0 ? 'Tingkat ' + ROMAN_LEVELS[r.levelStaging] : '-'}</td>
              <td>${r.statusFinal}</td>
            </tr>`,
            )
            .join('')}
        </tbody>
      </table>`
    : `
      <p><strong>Perangkat Daerah:</strong> ${pd?.namaPd ?? '-'} (${pd?.kodePd ?? '-'})</p>
      <p><strong>Kepala PD:</strong> ${pd?.kepalaPd || '-'}</p>
      <p><strong>Skor Total Resmi:</strong> ${hasil?.statusFinal === 'selesai' ? `${hasil.skorTotal} (${hasil.kategoriSkor})` : 'Belum Final'}</p>
      <p><strong>Level Staging Area:</strong> ${hasil?.statusFinal === 'selesai' && hasil.levelStaging > 0 ? 'Tingkat ' + ROMAN_LEVELS[hasil.levelStaging] : 'Belum Final'}</p>
      <table>
        <thead>
          <tr><th>No</th><th>Variabel</th><th>Tingkat</th><th>Skor Resmi</th><th>Penjelasan PD</th><th>Catatan Verifikator</th></tr>
        </thead>
        <tbody>
          ${variabels
            .map((v) => {
              const p = penByVar.get(v.id);
              return `
                <tr>
                  <td>${v.nomorVariabel}</td>
                  <td>${v.namaVariabel}</td>
                  <td>${p?.tingkatKematangan ? 'Tingkat ' + ROMAN_LEVELS[p.tingkatKematangan] : '-'}</td>
                  <td>${p?.statusVerifikasi === 'terverifikasi' ? p.skor : '-'}</td>
                  <td>${p?.penjelasanPd ?? '-'}</td>
                  <td>${p?.catatanVerifikator ?? '-'}</td>
                </tr>`;
            })
            .join('')}
        </tbody>
      </table>`;

  const htmlContent = `
    <html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" xmlns="http://www.w3.org/TR/REC-html40">
    <head><meta charset="utf-8"><title>${title}</title>
    <style>
      body { font-family: Arial, sans-serif; font-size: 11pt; }
      h2, h3 { text-align: center; margin: 2px 0; }
      table { width: 100%; border-collapse: collapse; margin-top: 12px; }
      th, td { border: 1px solid #334155; padding: 6px; font-size: 9.5pt; text-align: left; }
      th { background: #0B2545; color: #ffffff; }
    </style></head>
    <body>
      <h3>PEMERINTAH PROVINSI GORONTALO</h3>
      <h2>BIRO ORGANISASI SEKRETARIAT DAERAH</h2>
      <h3>${title} — ${periode?.namaPeriode ?? ''}</h3>
      <hr/>
      ${rowsHtml}
      <br/><br/>
      <table style="border:none;">
        <tr>
          <td style="border:none; width:50%;">Mengetahui,<br/>${pd && pd.namaPd.trim().toLowerCase() === 'sekretariat daerah' ? 'Sekretaris Daerah' : pd ? `Kepala ${pd.namaPd}` : 'Kepala Perangkat Daerah'}<br/><br/><br/><u>${pd?.kepalaPd || '______________________'}</u></td>
          <td style="border:none; width:50%;">Gorontalo, ${new Date().toLocaleDateString('id-ID')}<br/>Pejabat Verifikator Biro Organisasi<br/><br/><br/><u>______________________</u></td>
        </tr>
      </table>
    </body></html>
  `;

  const blob = new Blob(['\ufeff', htmlContent], { type: 'application/msword' });
  triggerBlobDownload(blob, `${title.replace(/\s+/g, '_')}_${periode?.tahun ?? 2026}.doc`);
}
