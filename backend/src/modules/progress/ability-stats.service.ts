import { Injectable } from '@nestjs/common';
import { Difficulty, Skill } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import {
  abilityWindow,
  buildAbilityStats,
  mergeCriteria,
  type AbilityWindow,
  type ChoiceRow,
  type OpenAnswerRow,
} from './ability-stats.js';
import type { AbilityStats } from './ability-stats.types.js';
import type { TopicInfo } from './progress-stats.js';

/**
 * Số liệu năng lực của học viên trong 90 ngày gần nhất (SPRINT-60 phần 1): tỉ lệ theo kỹ năng,
 * Part, chủ đề, độ khó; điểm Speaking/Writing theo dạng câu và tiêu chí; xu hướng; điểm yếu, điểm
 * mạnh xác định bằng quy tắc. Dùng cho trang Phân tích và làm đầu vào cho AI diễn giải (phần 2), nên
 * kết quả không chứa thông tin cá nhân của học viên
 */
@Injectable()
export class AbilityStatsService {
  constructor(private readonly prisma: PrismaService) {}

  async forStudent(studentId: string, now = new Date()): Promise<AbilityStats> {
    const window = abilityWindow(now);
    const [choice, open] = await Promise.all([
      this.choiceRows(studentId, window),
      this.openRows(studentId, window),
    ]);

    const topicIds = [...new Set(choice.map((row) => row.topicId))];
    const topics = topicIds.length
      ? await this.prisma.topic.findMany({
          where: { id: { in: topicIds } },
          select: { id: true, name: true, skill: true, parts: true },
        })
      : [];
    const topicMap = new Map<string, TopicInfo>(topics.map((topic) => [topic.id, topic]));

    return buildAbilityStats(window, choice, open, topicMap);
  }

  /**
   * Câu trắc nghiệm của các bài đã nộp trong khoảng (cả đề, hoặc chỉ Part đã luyện), gom theo kỹ
   * năng – Part – chủ đề – độ khó – kỳ. Đi từ đề rồi LEFT JOIN câu trả lời để câu bỏ trống vẫn được
   * tính (giống trang Tiến độ). Bài nộp đúng mốc 90 ngày trước không tính; mốc 30 ngày thuộc kỳ gần đây
   */
  private async choiceRows(studentId: string, window: AbilityWindow): Promise<ChoiceRow[]> {
    const rows = await this.prisma.$queryRaw<
      {
        skill: Skill;
        part: number;
        topic_id: string;
        difficulty: Difficulty;
        recent: boolean;
        total: bigint;
        correct: bigint;
        wrong: bigint;
      }[]
    >`
      SELECT q.skill, q.part, q.topic_id, q.difficulty,
             (a.submitted_at >= ${window.recentFrom}) AS recent,
             COUNT(*) AS total,
             COUNT(*) FILTER (WHERE aa.is_correct = TRUE) AS correct,
             COUNT(*) FILTER (WHERE aa.is_correct = FALSE) AS wrong
      FROM exam_attempts a
      JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR s.id = a.section_id)
      JOIN exam_questions eq ON eq.section_id = s.id
      JOIN questions q ON q.id = eq.question_id
      LEFT JOIN attempt_answers aa ON aa.attempt_id = a.id AND aa.exam_question_id = eq.id
      WHERE a.student_id = ${studentId}::uuid
        AND a.status IN ('SUBMITTED', 'GRADED')
        AND q.type = 'SINGLE_CHOICE'
        AND a.submitted_at > ${window.from}
      GROUP BY 1, 2, 3, 4, 5`;

    return rows.map((row) => ({
      skill: row.skill,
      part: Number(row.part),
      topicId: row.topic_id,
      difficulty: row.difficulty,
      recent: row.recent,
      total: Number(row.total),
      correct: Number(row.correct),
      wrong: Number(row.wrong),
    }));
  }

  /**
   * Từng lượt câu Speaking/Writing của các bài đã nộp trong khoảng. Điểm hiệu lực giống lúc chấm
   * bài: bản giáo viên DONE thay bản AI. Tiêu chí lấy theo bản hiệu lực, thiếu thì lấy của bản AI.
   * Câu không có phiếu chấm là bỏ trống (0 điểm); có phiếu mà chưa có điểm là đang chờ chấm
   */
  private async openRows(studentId: string, window: AbilityWindow): Promise<OpenAnswerRow[]> {
    const rows = await this.prisma.$queryRaw<
      {
        skill: Skill;
        part: number;
        recent: boolean;
        score: number | null;
        criteria: unknown;
        ai_criteria: unknown;
        has_assessment: boolean;
      }[]
    >`
      SELECT q.skill, q.part,
             (a.submitted_at >= ${window.recentFrom}) AS recent,
             ev.score::float8 AS score,
             ev.criteria AS criteria,
             ai.criteria AS ai_criteria,
             EXISTS (
               SELECT 1 FROM answer_assessments y WHERE y.attempt_answer_id = aa.id
             ) AS has_assessment
      FROM exam_attempts a
      JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR s.id = a.section_id)
      JOIN exam_questions eq ON eq.section_id = s.id
      JOIN questions q ON q.id = eq.question_id
      LEFT JOIN attempt_answers aa ON aa.attempt_id = a.id AND aa.exam_question_id = eq.id
      LEFT JOIN LATERAL (
        SELECT x.score, x.criteria
        FROM answer_assessments x
        WHERE x.attempt_answer_id = aa.id AND x.status = 'DONE' AND x.score IS NOT NULL
        ORDER BY (x.grader = 'TEACHER') DESC
        LIMIT 1
      ) ev ON TRUE
      LEFT JOIN LATERAL (
        SELECT x.criteria
        FROM answer_assessments x
        WHERE x.attempt_answer_id = aa.id AND x.grader = 'AI' AND x.status = 'DONE'
        LIMIT 1
      ) ai ON TRUE
      WHERE a.student_id = ${studentId}::uuid
        AND a.status IN ('SUBMITTED', 'GRADED')
        AND q.type IN ('WRITTEN_RESPONSE', 'SPOKEN_RESPONSE')
        AND a.submitted_at > ${window.from}`;

    return rows.map((row): OpenAnswerRow => {
      const part = Number(row.part);
      if (row.score !== null) {
        return {
          skill: row.skill,
          part,
          recent: row.recent,
          status: 'SCORED',
          score: Number(row.score),
          criteria: mergeCriteria(row.skill, row.criteria, row.ai_criteria),
        };
      }
      // Có phiếu chấm mà chưa có điểm: chờ chấm hoặc chấm lỗi, chưa tính
      return row.has_assessment
        ? {
            skill: row.skill,
            part,
            recent: row.recent,
            status: 'PENDING',
            score: null,
            criteria: null,
          }
        : { skill: row.skill, part, recent: row.recent, status: 'BLANK', score: 0, criteria: null };
    });
  }
}
