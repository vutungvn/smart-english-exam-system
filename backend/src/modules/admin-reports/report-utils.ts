import { Prisma } from '../../generated/prisma/client.js';
import type { Skill } from '../../generated/prisma/enums.js';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { EXPORT_MAX_ROWS } from '../../common/export/tabular-export.js';
import type { DashboardGranularity, DashboardRange } from '../admin-dashboard/dashboard-range.js';
import { bucketKeys } from '../admin-dashboard/dashboard-range.js';
import { partOrder } from '../exams/exam-structure.js';

// Đơn vị date_trunc ghi thẳng vào SQL (đã qua whitelist ở DTO), như dashboard tổng quan
export const TRUNC_UNIT: Record<DashboardGranularity, Prisma.Sql> = {
  day: Prisma.sql`'day'`,
  week: Prisma.sql`'week'`,
};

/** Lượt đã nộp (đã chấm xong hoặc còn câu Speaking/Writing chờ chấm) */
export const SUBMITTED = Prisma.sql`('SUBMITTED', 'GRADED')`;

/** Điều kiện "cột thời gian nằm trong kỳ" theo nửa khoảng [start, endExclusive) */
export function inRange(column: Prisma.Sql, range: DashboardRange): Prisma.Sql {
  return Prisma.sql`${column} >= ${range.start} AND ${column} < ${range.endExclusive}`;
}

/** Mẫu ILIKE tìm chuỗi con: thoát ký tự đặc biệt của LIKE (\ % _) trong từ khóa người dùng nhập */
export function containsPattern(keyword: string): string {
  return `%${keyword.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export const round1 = (value: number) => Math.round(value * 10) / 10;

/** Làm tròn 1 chữ số, giữ null */
export function round1OrNull(value: number | null): number | null {
  return value === null ? null : round1(value);
}

/** Làm tròn số nguyên, giữ null */
export function roundOrNull(value: number | null): number | null {
  return value === null ? null : Math.round(value);
}

/** Sắp xếp theo thứ tự chuẩn của Part: L1…L4, R5…R7, S1…S5, W1…W3 */
export function byPartOrder<T extends { skill: Skill; part: number }>(a: T, b: T): number {
  return partOrder(a.skill, a.part) - partOrder(b.skill, b.part);
}

/** Đủ mọi mốc trong kỳ, mốc không có dữ liệu lấy empty(bucket) */
export function fillPoints<T extends { bucket: string }>(
  range: DashboardRange,
  unit: DashboardGranularity,
  rows: T[],
  empty: (bucket: string) => T,
): T[] {
  const byBucket = new Map(rows.map((row) => [row.bucket, row]));
  return bucketKeys(range.from, range.to, unit).map((key) => byBucket.get(key) ?? empty(key));
}

/** Chặn xuất quá EXPORT_MAX_ROWS dòng một lần (xuất đồng bộ, D9) */
export function assertExportSize(total: number): void {
  if (total > EXPORT_MAX_ROWS) {
    throw new AppException(
      ErrorCode.EXPORT_TOO_LARGE,
      `Có ${total} dòng, mỗi lần xuất tối đa ${EXPORT_MAX_ROWS}. ` +
        'Hãy thu hẹp khoảng thời gian hoặc thêm điều kiện lọc',
      { total, max: EXPORT_MAX_ROWS },
    );
  }
}

/** Phân trang SQL: page/limit hoặc lấy hết (xuất tệp, đã kiểm tra số dòng trước) */
export function limitSql(page?: { page: number; limit: number }): Prisma.Sql {
  if (!page) return Prisma.sql`LIMIT ${EXPORT_MAX_ROWS}`;
  return Prisma.sql`LIMIT ${page.limit} OFFSET ${(page.page - 1) * page.limit}`;
}

/** Hậu tố tên tệp báo cáo: kỳ báo cáo, ví dụ 20261101-20261130 */
export function rangeStamp(range: { from: string; to: string }): string {
  return `${range.from.replaceAll('-', '')}-${range.to.replaceAll('-', '')}`;
}
