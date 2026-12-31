/**
 * Mã lỗi cho biết CSDL đang tạm thời không phục vụ được, còn dữ liệu gửi lên không sai:
 * - Prisma: không nối được (P1001, P1002), quá hạn (P1008), mất kết nối (P1017), hết kết nối
 *   trong pool (P2024, P2037), transaction không mở/đóng kịp (P2028), xung đột ghi (P2034)
 * - Driver pg và hệ điều hành: ECONN…, ETIMEDOUT, ENOTFOUND, EPIPE
 * - PostgreSQL: quá nhiều kết nối (53300), đang tắt hoặc khởi động lại (57P01–57P03)
 */
const UNAVAILABLE_CODES = new Set([
  ...['P1001', 'P1002', 'P1008', 'P1017', 'P2024', 'P2028', 'P2034', 'P2037'],
  ...['ECONNREFUSED', 'ECONNRESET', 'ETIMEDOUT', 'ENOTFOUND', 'EPIPE'],
  ...['53300', '57P01', '57P02', '57P03'],
]);

// Hai lỗi này driver pg ném ra Error trần, không kèm mã
const UNAVAILABLE_MESSAGES = ['timeout exceeded when trying to connect', 'Connection terminated'];

function field(value: unknown, key: string): unknown {
  return typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[key]
    : undefined;
}

/** Lỗi do CSDL mất kết nối hoặc quá tải: gửi lại sau thì được, nên trả 503 chứ không phải 500 */
export function isDatabaseUnavailable(exception: unknown): boolean {
  // Câu SQL viết tay: mã thật của PostgreSQL nằm trong meta, còn code chỉ là P2010
  const driverError = field(field(field(exception, 'meta'), 'driverAdapterError'), 'cause');
  const codes = [field(exception, 'code'), field(driverError, 'originalCode')];
  if (codes.some((code) => typeof code === 'string' && UNAVAILABLE_CODES.has(code))) return true;

  return (
    exception instanceof Error &&
    UNAVAILABLE_MESSAGES.some((message) => exception.message.startsWith(message))
  );
}
