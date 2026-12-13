import ExcelJS from 'exceljs';
import type { SensitivityReport, SmartResult } from './types';
import { sanitizeSpreadsheetCell } from './validators';

export function buildCsvExport(smart: SmartResult): string {
  const header = [
    'Rank',
    'Kode',
    'Sistem ERP',
    'Model Harga',
    ...smart.criteria.map((c) => `${c.code} (${c.type})`),
    ...smart.criteria.map((c) => `u(${c.code})`),
    'Skor Akhir u(ai)',
    'Ulasan Capterra',
    'Memenuhi Min Ulasan',
  ];

  const lines = [
    header.map((h) => `"${sanitizeSpreadsheetCell(h).replace(/"/g, '""')}"`).join(','),
    ...smart.sorted.map((row) => {
      const cells: Array<string | number> = [
        row.rank,
        sanitizeSpreadsheetCell(row.alternative.code),
        sanitizeSpreadsheetCell(row.alternative.name),
        sanitizeSpreadsheetCell(row.pricingModel),
        ...row.values.map((v) => Number(v.toFixed(4))),
        ...row.utilities.map((u) => Number(u.toFixed(6))),
        Number(row.score.toFixed(6)),
        row.alternative.reviewCount,
        row.meetsMinReviews ? 'Ya' : 'Tidak',
      ];
      return cells
        .map((c) => (typeof c === 'number' ? String(c) : `"${String(c).replace(/"/g, '""')}"`))
        .join(',');
    }),
  ];

  return '\uFEFF' + lines.join('\r\n');
}

export async function buildExcelWorkbookBuffer(
  smart: SmartResult,
  sensitivity: SensitivityReport,
): Promise<Buffer> {
  const wb = new ExcelJS.Workbook();
  wb.creator = 'ERP·SMART (Aufa Akhdan - 251210031)';
  wb.created = new Date();

  const headerFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FF1E2230' },
  };
  const headerFont: Partial<ExcelJS.Font> = {
    name: 'Times New Roman',
    size: 11,
    bold: true,
    color: { argb: 'FFFFFFFF' },
  };
  const bodyFont: Partial<ExcelJS.Font> = {
    name: 'Times New Roman',
    size: 11,
  };
  const assumptionFill: ExcelJS.Fill = {
    type: 'pattern',
    pattern: 'solid',
    fgColor: { argb: 'FFFFF7D6' },
  };

  // Sheet 1: Data & Asumsi
  const wsData = wb.addWorksheet('Data');
  wsData.addRow(['Asumsi Perhitungan SPK ERP (Metode SMART)']);
  wsData.getCell('A1').font = { name: 'Times New Roman', size: 13, bold: true };
  wsData.addRow(['Jumlah Pengguna Aktif', smart.assumptions.users, 'user']);
  wsData.addRow(['Kurs USD ke IDR', smart.assumptions.kurs, 'Rp / USD']);
  wsData.addRow(['Minimum Ulasan Capterra', smart.assumptions.minReviews, 'ulasan']);
  for (let r = 2; r <= 4; r++) {
    wsData.getCell(`B${r}`).fill = assumptionFill;
    wsData.getRow(r).font = bodyFont;
  }
  wsData.addRow([]);

  const dataHeaders = [
    'Kode',
    'Sistem ERP',
    'USD/User/Bln',
    'Platform/Bln (USD)',
    'Tetap/Thn (USD)',
    'Impl Min (Bln)',
    'Impl Maks (Bln)',
    'Skalabilitas (1-5)',
    'Ease of Use',
    'Customer Service',
    'Ulasan Capterra',
    'Memenuhi >= Min',
    'Catatan',
  ];
  const hdrRow = wsData.addRow(dataHeaders);
  hdrRow.eachCell((cell) => {
    cell.fill = headerFill;
    cell.font = headerFont;
  });

  smart.rows.forEach((r, idx) => {
    const excelRowNum = 7 + idx;
    const row = wsData.addRow([
      sanitizeSpreadsheetCell(r.alternative.code),
      sanitizeSpreadsheetCell(r.alternative.name),
      r.alternative.pricePerUser,
      r.alternative.platformFeeMonthly,
      r.alternative.fixedFeeYearly,
      r.alternative.implMinMonths,
      r.alternative.implMaxMonths,
      r.alternative.companySizeIndex,
      r.alternative.easeOfUse,
      r.alternative.customerService,
      r.alternative.reviewCount,
      { formula: `IF(K${excelRowNum}>=$B$4,"Ya","Tidak")`, result: r.meetsMinReviews ? 'Ya' : 'Tidak' },
      sanitizeSpreadsheetCell(r.alternative.notes),
    ]);
    row.font = bodyFont;
  });

  // Sheet 2: Kriteria & Bobot
  const wsCrit = wb.addWorksheet('Kriteria');
  const critHdr = wsCrit.addRow(['Kode', 'Nama Kriteria', 'Tipe', 'Bobot Awal (w\')', 'Bobot Normalisasi (w)']);
  critHdr.eachCell((c) => {
    c.fill = headerFill;
    c.font = headerFont;
  });
  const critCount = smart.criteria.length;
  smart.criteria.forEach((c, idx) => {
    const rowNum = 2 + idx;
    const row = wsCrit.addRow([
      sanitizeSpreadsheetCell(c.code),
      sanitizeSpreadsheetCell(c.name),
      c.type,
      c.weight,
      { formula: `D${rowNum}/SUM($D$2:$D$${1 + critCount})`, result: smart.normalizedWeights[idx] },
    ]);
    row.font = bodyFont;
    row.getCell(5).numFmt = '0.000000';
  });

  // Sheet 3: Matriks & Ranking Akhir
  const wsRank = wb.addWorksheet('Ranking');
  const rankHdr = wsRank.addRow([
    'Rank',
    'Kode',
    'Sistem ERP',
    ...smart.criteria.map((c) => `${c.code} (${c.type})`),
    ...smart.criteria.map((c) => `u(${c.code})`),
    'Nilai Akhir u(ai)',
  ]);
  rankHdr.eachCell((c) => {
    c.fill = headerFill;
    c.font = headerFont;
  });

  smart.sorted.forEach((r) => {
    const row = wsRank.addRow([
      r.rank,
      sanitizeSpreadsheetCell(r.alternative.code),
      sanitizeSpreadsheetCell(r.alternative.name),
      ...r.values.map((v) => Number(v.toFixed(4))),
      ...r.utilities.map((u) => Number(u.toFixed(6))),
      Number(r.score.toFixed(6)),
    ]);
    row.font = bodyFont;
    row.getCell(3 + smart.criteria.length * 2 + 1).numFmt = '0.000000';
  });

  // Sheet 4: Uji Sensitivitas
  const wsSens = wb.addWorksheet('Sensitivitas');
  const sensHdr = wsSens.addRow([
    'Kode',
    'Sistem ERP',
    `Rank Awal (${sensitivity.targetCode}=${sensitivity.baseWeight})`,
    'Skor Awal',
    `Rank Naik (${sensitivity.targetCode}=${sensitivity.weightUp})`,
    'Skor Naik',
    'Delta Naik',
    `Rank Turun (${sensitivity.targetCode}=${sensitivity.weightDown})`,
    'Skor Turun',
    'Delta Turun',
  ]);
  sensHdr.eachCell((c) => {
    c.fill = headerFill;
    c.font = headerFont;
  });
  sensitivity.rows.forEach((r) => {
    const row = wsSens.addRow([
      sanitizeSpreadsheetCell(r.code),
      sanitizeSpreadsheetCell(r.name),
      r.baseRank,
      Number(r.baseScore.toFixed(6)),
      r.upRank,
      Number(r.upScore.toFixed(6)),
      r.upDelta,
      r.downRank,
      Number(r.downScore.toFixed(6)),
      r.downDelta,
    ]);
    row.font = bodyFont;
  });

  for (const sheet of [wsData, wsCrit, wsRank, wsSens]) {
    sheet.columns.forEach((col) => {
      col.width = Math.max(14, Math.min(34, (col.header ? String(col.header).length : 14) + 4));
    });
  }

  const arrayBuffer = await wb.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}
