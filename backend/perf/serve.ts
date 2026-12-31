// Chạy: npm run perf:serve. Backend đã build, trỏ vào database đo, cổng 3100
import { spawn } from 'node:child_process';
import { loadPerfEnv } from './perf-env.js';

const server = spawn(process.execPath, ['dist/main.js'], {
  stdio: 'inherit',
  env: loadPerfEnv().env,
});
server.on('exit', (code) => process.exit(code ?? 0));
