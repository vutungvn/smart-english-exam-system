import ExcelJS from 'exceljs';
import { describe, expect, it } from 'vitest';
import type {
  AiContentReport,
  AiGradingStats,
  StudentActivityReport,
  StudentActivityRow,
} from './admin-reports.types.js';
import { aiContentFile, partLabel, studentActivityFile } from './report-export.js';
import { containsPattern, rangeStamp } from './report-utils.js';

const range = { from: '2026-11-01', to: '2026-11-30' };

const studentReport: StudentActivityReport = {
  range,
  granularity: 'week',
  generatedAt: '2026-11-30T10:00:00.000Z',
  summary: {
    totalStudents: 10,
    newStudents: 2,
    loggedInStudents: 6,
    activeStudents: 4,
    submittedAttempts: 9,
    attemptsPerActiveStudent: 2.3,
    studyMinutes: 300,
    lrAverage: 615,
  },
  points: [{ bucket: '2026-10-26', attempts: 9, activeStudents: 4 }],
};

const student: StudentActivityRow = {
  userId: '7d0c6c2e-5d1f-4b8a-9a43-3f1c2e9d8b10',
  fullName: 'Trần Thị B',
  email: 'b@example.com',
  status: 'ACTIVE',
  registeredAt: '2026-10-01T03:00:00.000Z',
  lastLoginAt: null,
  attempts: 3,
  fullAttempts: 1,
  partAttempts: 2,
  exams: 2,
  lrAverage: 640,
  lrBest: 640,
  speakingAverage: null,
  writingAverage: 150,
  studyMinutes: 125,
  lastAttemptAt: '2026-11-20T08:15:00.000Z',
};

const grading: AiGradingStats = {
  assessed: 5,
  done: 4,
  failed: 1,
  pending: 0,
  failureRate: 20,
  regrades: 1,
  reviewRequests: 0,
  teacherGraded: 2,
  aiMeanPercent: 70,
  blindPairs: 2,
  maePercent: 12.5,
  biasPercent: -6.3,
  exactRate: 50,
  withinOneRate: 100,
  teacherMeanPercent: 75,
  pairAiMeanPercent: 68.8,
};

const aiReport: AiContentReport = {
  range,
  generatedAt: '2026-11-30T10:00:00.000Z',
  summary: {
    explanation: { questions: 20, withExplanation: 5, coverage: 25, generatedInRange: 3 },
    grading,
  },
  gradingByPart: [{ skill: 'WRITING', part: 2, ...grading }],
  explanationsByPart: [
    {
      skill: 'READING',
      part: 5,
      questions: 20,
      withExplanation: 5,
      coverage: 25,
      generatedInRange: 3,
    },
  ],
};

async function loadWorkbook(buffer: Buffer): Promise<ExcelJS.Workbook> {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer as unknown as ArrayBuffer);
  return workbook;
}

describe('partLabel', () => {
  it('kỹ năng, số Part và tên dạng câu theo ETS', () => {
    expect(partLabel('READING', 5)).toBe('Reading P5 – Incomplete Sentences');
    expect(partLabel('LISTENING', 2)).toBe('Listening P2 – Question-Response');
  });
});

describe('studentActivityFile', () => {
  it('Excel: Tóm tắt, Học viên (có email), Theo tuần', async () => {
    const file = await studentActivityFile({
      format: 'xlsx',
      report: studentReport,
      rows: [student],
      filter: { activity: 'active' },
    });
    expect(file.fileName).toBe('bao-cao-hoat-dong-hoc-vien-20261101-20261130.xlsx');

    const workbook = await loadWorkbook(file.buffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Tóm tắt',
      'Học viên',
      'Theo tuần',
    ]);
    const students = workbook.getWorksheet('Học viên');
    expect(students?.getRow(2).values).toEqual([
      undefined,
      'Trần Thị B',
      'b@example.com',
      'Hoạt động',
      '2026-10-01 10:00:00',
      undefined,
      3,
      1,
      2,
      2,
      640,
      640,
      undefined,
      150,
      125,
      '2026-11-20 15:15:00',
    ]);
  });

  it('CSV: chỉ bảng học viên, ô trống khi chưa có điểm', async () => {
    const file = await studentActivityFile({
      format: 'csv',
      report: studentReport,
      rows: [student],
      filter: { activity: 'all', q: 'b' },
    });
    expect(file.fileName).toBe('bao-cao-hoat-dong-hoc-vien-20261101-20261130.csv');
    const [header, line] = file.buffer.toString('utf8').slice(1).split('\r\n');
    expect(header.startsWith('Họ tên,Email,Trạng thái')).toBe(true);
    expect(line).toBe(
      'Trần Thị B,b@example.com,Hoạt động,2026-10-01 10:00:00,,3,1,2,2,640,640,,150,125,2026-11-20 15:15:00',
    );
  });
});

describe('aiContentFile', () => {
  it('CSV theo bảng chọn: grading hoặc explanations', async () => {
    const gradingCsv = await aiContentFile({ format: 'csv', table: 'grading', report: aiReport });
    expect(gradingCsv.fileName).toBe('bao-cao-noi-dung-ai-grading-20261101-20261130.csv');
    const gradingLine = gradingCsv.buffer.toString('utf8').split('\r\n')[1];
    expect(gradingLine.startsWith('Writing P2 – Respond to a written request,5,4,1,0,20,')).toBe(
      true,
    );
    // Độ lệch âm vẫn là số, không bị thêm dấu nháy chống injection
    expect(gradingLine).toContain(',-6.3,');

    const explanationCsv = await aiContentFile({
      format: 'csv',
      table: 'explanations',
      report: aiReport,
    });
    expect(explanationCsv.buffer.toString('utf8').split('\r\n')[1]).toBe(
      'Reading P5 – Incomplete Sentences,20,5,25,3',
    );
  });

  it('Excel gồm cả hai bảng', async () => {
    const file = await aiContentFile({ format: 'xlsx', table: 'grading', report: aiReport });
    expect(file.fileName).toBe('bao-cao-noi-dung-ai-20261101-20261130.xlsx');
    const workbook = await loadWorkbook(file.buffer);
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual([
      'Tóm tắt',
      'Chấm theo Part',
      'Giải thích theo Part',
    ]);
  });
});

describe('report-utils', () => {
  it('containsPattern thoát ký tự đặc biệt của LIKE', () => {
    expect(containsPattern('50%_a\\b')).toBe('%50\\%\\_a\\\\b%');
  });

  it('rangeStamp', () => {
    expect(rangeStamp(range)).toBe('20261101-20261130');
  });
});
