import { config } from 'dotenv';

/**
 * Môi trường riêng để đo hiệu năng (SPRINT-77, 78): cùng máy chủ PostgreSQL, Redis, kho tệp với dev
 * nhưng khác database, khác Redis DB, khác bucket nên không đụng tới dữ liệu đang dùng. Không có
 * GEMINI_API_KEY nên chạy FakeAiProvider, không tốn lượt gọi AI; SMTP trỏ vào cổng không có ai nghe
 * nên không gửi email thật
 */
export const PERF_DATABASE = 'smart_exam_perf';
export const PERF_PORT = 3100;
/** Chỉ dùng cho máy chủ đo ở local; kịch bản k6 tự ký token bằng khóa này */
export const PERF_JWT_SECRET = 'perf-only-access-secret-do-not-use-anywhere-else';

export interface PerfEnv {
  databaseUrl: string;
  /** Kết nối vào database "postgres" để tạo, xóa database đo */
  adminUrl: string;
  redisUrl: string;
  env: NodeJS.ProcessEnv;
}

export function loadPerfEnv(): PerfEnv {
  config({ path: '.env', quiet: true });
  const { DATABASE_URL, REDIS_URL } = process.env;
  if (!DATABASE_URL || !REDIS_URL) throw new Error('Thiếu DATABASE_URL, REDIS_URL trong .env');

  const withPath = (source: string, path: string) => {
    const url = new URL(source);
    url.pathname = path;
    return url.toString();
  };
  const databaseUrl = withPath(DATABASE_URL, PERF_DATABASE);
  const redisUrl = withPath(REDIS_URL, '9');

  return {
    databaseUrl,
    adminUrl: withPath(DATABASE_URL, 'postgres'),
    redisUrl,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PORT: String(PERF_PORT),
      DATABASE_URL: databaseUrl,
      REDIS_URL: redisUrl,
      S3_BUCKET: 'smart-english-exam-perf',
      JWT_ACCESS_SECRET: PERF_JWT_SECRET,
      JWT_ACCESS_TTL: '3600',
      GEMINI_API_KEY: '',
      SMTP_HOST: '127.0.0.1',
      SMTP_PORT: '2525',
      SMTP_USER: '',
      SMTP_PASS: '',
      GOOGLE_CLIENT_ID: '',
      GOOGLE_CLIENT_SECRET: '',
    },
  };
}
