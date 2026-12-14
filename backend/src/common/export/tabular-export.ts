import ExcelJS from 'exceljs';

/**
 * Xuất bảng ra CSV hoặc Excel (D9: xuất đồng bộ, trả tệp ngay). Dùng chung cho nhật ký kiểm toán,
 * báo cáo, danh sách người dùng: mỗi nơi chỉ khai báo cột và dữ liệu
 */

export const EXPORT_FORMATS = ['csv', 'xlsx'] as const;
export type ExportFormat = (typeof EXPORT_FORMATS)[number];

/** Số dòng tối đa một lần xuất (xuất đồng bộ, D9) */
export const EXPORT_MAX_ROWS = 10_000;

export const EXPORT_CONTENT_TYPES: Record<ExportFormat, string> = {
  csv: 'text/csv; charset=utf-8',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
};

const TIME_ZONE = 'Asia/Ho_Chi_Minh';
// Excel cần BOM mới nhận CSV là UTF-8 (tiếng Việt có dấu)
const UTF8_BOM = String.fromCharCode(0xfeff);

// sv-SE cho dạng 2026-11-22 14:03:05, dễ sắp xếp trong Excel
const timeFormat = new Intl.DateTimeFormat('sv-SE', {
  timeZone: TIME_ZONE,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
});

/** Thời điểm theo giờ Việt Nam, dạng yyyy-MM-dd HH:mm:ss */
export function formatVnTime(date: Date): string {
  return timeFormat.format(date);
}

/** Ngày theo giờ Việt Nam, dạng yyyy-MM-dd */
export function formatVnDate(date: Date): string {
  return formatVnTime(date).slice(0, 10);
}

/** Mốc thời gian trong tên tệp theo giờ Việt Nam: 20261122-1403 */
export function fileStamp(now = new Date()): string {
  return formatVnTime(now).replaceAll('-', '').replace(' ', '-').replaceAll(':', '').slice(0, 13);
}

/**
 * Một ô CSV: chặn CSV injection (ô bắt đầu bằng = + - @ tab, CR bị Excel hiểu là công thức,
 * mà họ tên do người dùng tự nhập) rồi bọc nháy kép khi có dấu phẩy, nháy kép, xuống dòng.
 */
export function csvCell(value: string): string {
  const safe = /^[=+\-@\t\r]/.test(value) ? `'${value}` : value;
  return /[",\r\n]/.test(safe) ? `"${safe.replaceAll('"', '""')}"` : safe;
}

/** Giá trị một ô: số giữ kiểu số trong Excel; null là ô trống */
export type CellValue = string | number | null;

export interface ExportColumn<T> {
  header: string;
  /** Độ rộng cột trong Excel (số ký tự) */
  width: number;
  value: (row: T) => CellValue;
  /** Định dạng số trong Excel, ví dụ '0.0' */
  numFmt?: string;
}

/** Một bảng đã tính sẵn giá trị từng ô: một sheet Excel, hoặc nội dung một tệp CSV */
export interface ExportTable {
  /** Tên sheet (tối đa 31 ký tự, không chứa : \ / ? * [ ]) */
  name: string;
  columns: { header: string; width: number; numFmt?: string }[];
  rows: CellValue[][];
}

export function toTable<T>(name: string, columns: ExportColumn<T>[], rows: T[]): ExportTable {
  return {
    name,
    columns: columns.map(({ header, width, numFmt }) => ({ header, width, numFmt })),
    rows: rows.map((row) => columns.map((column) => column.value(row))),
  };
}

/** Sheet "Tóm tắt": mỗi dòng một cặp nhãn – giá trị */
export function summaryTable(entries: [string, CellValue][], name = 'Tóm tắt'): ExportTable {
  return {
    name,
    columns: [
      { header: 'Chỉ số', width: 44 },
      { header: 'Giá trị', width: 28 },
    ],
    rows: entries,
  };
}

// Số không cần chặn injection (số âm như độ lệch -2.5 vẫn là số); dấu thập phân là dấu chấm
function csvValue(value: CellValue): string {
  if (value === null) return '';
  return typeof value === 'number' ? String(value) : csvCell(value);
}

/** CSV có BOM UTF-8 để Excel đọc đúng tiếng Việt, xuống dòng CRLF theo RFC 4180 */
export function buildCsv(table: ExportTable): Buffer {
  const lines = [
    table.columns.map((column) => csvCell(column.header)).join(','),
    ...table.rows.map((row) => row.map(csvValue).join(',')),
  ];
  return Buffer.from(`${UTF8_BOM}${lines.join('\r\n')}\r\n`, 'utf8');
}

/** Mỗi bảng một sheet: dòng tiêu đề in đậm, cố định khi cuộn, có lọc theo cột */
export async function buildWorkbook(tables: ExportTable[]): Promise<Buffer> {
  const workbook = new ExcelJS.Workbook();
  for (const table of tables) {
    const sheet = workbook.addWorksheet(table.name, { views: [{ state: 'frozen', ySplit: 1 }] });
    sheet.columns = table.columns.map(({ header, width, numFmt }, index) => ({
      header,
      key: `c${index}`,
      width,
      style: numFmt ? { numFmt } : undefined,
    }));
    sheet.getRow(1).font = { bold: true };
    sheet.autoFilter = { from: 'A1', to: { row: 1, column: table.columns.length } };
    // exceljs ghi chuỗi thành ô văn bản, không phải công thức, nên không cần chặn injection như CSV
    for (const row of table.rows) sheet.addRow(row);
  }
  return Buffer.from(await workbook.xlsx.writeBuffer());
}

export interface ExportFile {
  buffer: Buffer;
  contentType: string;
  fileName: string;
}

/**
 * Tạo tệp tải về. Excel gồm mọi sheet; CSV chỉ chứa được một bảng nên dùng csvTable.
 * baseName chỉ gồm chữ không dấu, số, gạch ngang (đặt thẳng vào Content-Disposition)
 */
export async function buildExportFile(options: {
  format: ExportFormat;
  baseName: string;
  sheets: ExportTable[];
  csvTable: ExportTable;
}): Promise<ExportFile> {
  const { format, baseName, sheets, csvTable } = options;
  const buffer = format === 'csv' ? buildCsv(csvTable) : await buildWorkbook(sheets);
  return {
    buffer,
    contentType: EXPORT_CONTENT_TYPES[format],
    fileName: `${baseName}.${format}`,
  };
}
