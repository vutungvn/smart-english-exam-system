/* global __ENV */
// Chạy: npm run perf:k6 (perf:setup một lần, perf:serve đang chạy, đã cài k6).
// Mỗi người dùng ảo là một học viên riêng thi trọn đề TOEIC 200 câu: xem danh sách đề, bắt đầu, lưu
// từng câu, tải lại trang giữa chừng, nộp bài, xem lại. 0,2–0,4 giây một câu, nhanh hơn người thật
// khoảng 100 lần (120 phút / 200 câu), nên số yêu cầu mỗi giây cao hơn nhiều một ca thi thật
import http from 'k6/http';
import crypto from 'k6/crypto';
import encoding from 'k6/encoding';
import exec from 'k6/execution';
import { check, fail, sleep } from 'k6';

const VUS = Number(__ENV.VUS || 50);
const BASE = __ENV.BASE || 'http://localhost:3100/api/v1';
const SECRET = 'perf-only-access-secret-do-not-use-anywhere-else'; // khớp PERF_JWT_SECRET
const START_SPREAD_SECONDS = 5; // cả lớp bấm "Bắt đầu" trong vòng 5 giây

const STEPS = [
  'danh-sach-de',
  'bat-dau',
  'mo-de',
  'luu-dap-an',
  'tai-lai-trang',
  'nop-bai',
  'xem-lai',
];

export const options = {
  scenarios: {
    exam: { executor: 'per-vu-iterations', vus: VUS, iterations: 1, maxDuration: '4m' },
  },
  // Trình duyệt giữ kết nối và nhận gzip; không lưu nội dung phản hồi khi không cần
  thresholds: {
    http_req_duration: ['p(95)<500'],
    http_req_failed: ['rate==0'],
    checks: ['rate==1'],
    // Ngưỡng luôn đạt, chỉ để k6 in riêng số liệu từng bước
    ...Object.fromEntries(STEPS.map((step) => [`http_req_duration{step:${step}}`, ['max>=0']])),
  },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max', 'count'],
};

/** Học viên 1–1000 trong perf/seed-data.sql có id cố định theo số thứ tự */
function tokenOf(studentNumber) {
  const id = `00000001-0000-4000-8000-${studentNumber.toString(16).padStart(12, '0')}`;
  const now = Math.floor(Date.now() / 1000);
  const encode = (value) => encoding.b64encode(JSON.stringify(value), 'rawurl');
  const body = `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode({ sub: id, role: 'STUDENT', iat: now, exp: now + 3600 })}`;
  return `${body}.${crypto.hmac('sha256', SECRET, body, 'base64rawurl')}`;
}

function call(method, step, path, token, body) {
  const response = http.request(method, BASE + path, body ? JSON.stringify(body) : null, {
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    tags: { step },
  });
  const ok = check(response, { 'phản hồi 2xx': (r) => r.status >= 200 && r.status < 300 });
  if (!ok) fail(`${step}: HTTP ${response.status} ${String(response.body).slice(0, 200)}`);
  return response.json('data');
}

export default function () {
  const token = tokenOf(exec.vu.idInTest);
  // Chạy dở giữa chừng thì lượt cũ còn đang làm: đổi đề bằng -e EXAM=2 (1–30)
  const examNumber = Number(__ENV.EXAM || 1);
  const examId = `00000005-0000-4000-8000-${examNumber.toString(16).padStart(12, '0')}`;

  sleep(Math.random() * START_SPREAD_SECONDS);
  call('GET', 'danh-sach-de', '/exams', token);
  const { id } = call('POST', 'bat-dau', `/exams/${examId}/attempts`, token, { mode: 'FULL' });
  const attempt = call('GET', 'mo-de', `/attempts/${id}`, token);
  const questions = attempt.paper.sections.flatMap((section) =>
    section.blocks.flatMap((block) => block.questions),
  );
  check(questions, { 'đề đủ 200 câu': (list) => list.length === 200 });

  questions.forEach((question, index) => {
    const option = question.options[Math.floor(Math.random() * question.options.length)];
    call('PUT', 'luu-dap-an', `/attempts/${id}/answers/${question.examQuestionId}`, token, {
      selectedOptionId: option.id,
      answeredAt: new Date().toISOString(),
    });
    if (index === 99) {
      const reloaded = call('GET', 'tai-lai-trang', `/attempts/${id}`, token);
      check(reloaded, { 'tải lại còn đủ 100 câu': (data) => data.answers.length === 100 });
    }
    sleep(0.2 + Math.random() * 0.2);
  });

  const result = call('POST', 'nop-bai', `/attempts/${id}/submit`, token);
  check(result, {
    'chấm đủ 200 câu, không mất câu nào': (data) =>
      data.correctCount + data.wrongCount === 200 && data.skippedCount === 0,
  });
  call('GET', 'xem-lai', `/attempts/${id}/review`, token);
}
