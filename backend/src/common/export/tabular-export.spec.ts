import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import {
  buildCsv,
  buildExportFile,
  buildWorkbook,
  fileStamp,
  formatVnDate,
  summaryTable,
  toTable,
  type ExportColumn,
} from './tabular-export.js';

interface Row {
  name: string;
  score: number | null;
  bias: number;
}

const COLUMNS: ExportColumn<Row>[] = [
  { header: 'Tên', width: 20, value: (row) => row.name },
  { header: 'Điểm', width: 10, value: (row) => row.score, numFmt: '0.0' },
  { header: 'Độ lệch', width: 10, value: (row) => row.bias },
];

const rows: Row[] = [
  { name: 'Nguyễn Văn A', score: 72.5, bias: -2.5 },
  { name: '=cmd()', score: null, bias: 0 },
];

describe('buildCsv', () => {
  it('số giữ nguyên (kể cả số âm), null là ô trống, chuỗi vẫn chặn injection', () => {
    const csv = buildCsv(toTable('t', COLUMNS, rows)).toString('utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv.slice(1).split('\r\n')).toEqual([
      'Tên,Điểm,Độ lệch',
      'Nguyễn Văn A,72.5,-2.5',
      "'=cmd(),,0",
      '',
    ]);
  });
});

describe('buildWorkbook', () => {
  it('mỗi bảng một sheet, số giữ kiểu số, tiêu đề in đậm', async () => {
    const buffer = await buildWorkbook([
      summaryTable([
        ['Báo cáo', 'Thử'],
        ['Tổng', 3],
      ]),
      toTable('Dữ liệu', COLUMNS, rows),
    ]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['Tóm tắt', 'Dữ liệu']);
    const summary = workbook.getWorksheet('Tóm tắt');
    expect(summary?.getCell('B3').value).toBe(3);

    const data = workbook.getWorksheet('Dữ liệu');
    expect(data?.getCell('A1').value).toBe('Tên');
    expect(data?.getCell('A1').font?.bold).toBe(true);
    expect(data?.getCell('B2').value).toBe(72.5);
    expect(data?.getCell('C2').value).toBe(-2.5);
    // Chuỗi trong Excel là văn bản, không phải công thức
    expect(data?.getCell('A3').value).toBe('=cmd()');
    expect(data?.getCell('B3').value).toBeNull();
  });
});

describe('buildExportFile', () => {
  it('CSV dùng csvTable, tên tệp theo baseName và đuôi định dạng', async () => {
    const table = toTable('t', COLUMNS, rows);
    const csv = await buildExportFile({
      format: 'csv',
      baseName: 'bao-cao',
      sheets: [],
      csvTable: table,
    });
    expect(csv.fileName).toBe('bao-cao.csv');
    expect(csv.contentType).toContain('text/csv');

    const xlsx = await buildExportFile({
      format: 'xlsx',
      baseName: 'bao-cao',
      sheets: [table],
      csvTable: table,
    });
    expect(xlsx.fileName).toBe('bao-cao.xlsx');
    expect(xlsx.contentType).toContain('spreadsheetml');
  });
});

describe('fileStamp, formatVnDate', () => {
  it('theo giờ Việt Nam (UTC+7), kể cả qua ngày', () => {
    const date = new Date('2026-11-22T18:30:00Z');
    expect(fileStamp(date)).toBe('20261123-0130');
    expect(formatVnDate(date)).toBe('2026-11-23');
  });
});
