// Chạy: npm run perf:setup. Tạo lại từ đầu database đo hiệu năng và sinh dữ liệu lớn (khoảng 1–2 phút)
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import pg from 'pg';
import { loadPerfEnv, PERF_DATABASE } from './perf-env.js';

const { adminUrl, databaseUrl, env } = loadPerfEnv();

async function withClient<T>(url: string, run: (client: pg.Client) => Promise<T>): Promise<T> {
  const client = new pg.Client({ connectionString: url });
  await client.connect();
  try {
    return await run(client);
  } finally {
    await client.end();
  }
}

await withClient(adminUrl, async (client) => {
  // Tên cố định trong code, không lấy từ biến môi trường: không thể xóa nhầm database khác
  await client.query(`DROP DATABASE IF EXISTS ${PERF_DATABASE} WITH (FORCE)`);
  await client.query(`CREATE DATABASE ${PERF_DATABASE}`);
});
execSync('npx prisma migrate deploy', { stdio: ['ignore', 'ignore', 'inherit'], env });
// Vai trò, quyền, chủ đề, tài khoản mẫu, ghi chú kiến thức (NODE_ENV khác production mới có tài khoản mẫu)
execSync('npm run db:seed', {
  stdio: ['ignore', 'ignore', 'inherit'],
  env: { ...env, NODE_ENV: 'development' },
});

await withClient(databaseUrl, async (client) => {
  const steps = readFileSync(new URL('./seed-data.sql', import.meta.url), 'utf8').split(
    /^-- @step /m,
  );
  for (const step of steps.slice(1)) {
    const started = performance.now();
    await client.query(step.slice(step.indexOf('\n')));
    const seconds = ((performance.now() - started) / 1000).toFixed(1);
    console.log(`• ${step.slice(0, step.indexOf('\n'))}: ${seconds}s`);
  }

  const { rows } = await client.query<{ name: string; rows: string; size: string }>(`
    SELECT relname AS name, reltuples::bigint AS rows,
           pg_size_pretty(pg_total_relation_size(oid)) AS size
    FROM pg_class
    WHERE relkind = 'r' AND relnamespace = 'public'::regnamespace AND reltuples >= 1000
    ORDER BY pg_total_relation_size(oid) DESC`);
  console.table(rows);
});
