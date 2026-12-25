import { Injectable } from '@nestjs/common';
import { AppException } from '../../common/errors/app.exception.js';
import { ErrorCode } from '../../common/errors/error-codes.js';
import { fieldError } from '../../common/errors/field-error.js';
import type { WithMeta } from '../../common/types/api-response.js';
import type { AuthUser } from '../../common/types/auth-user.js';
import { paginate, toPrismaPage } from '../../common/utils/pagination.js';
import type { Prisma } from '../../generated/prisma/client.js';
import {
  AiAnalysisStatus,
  AttemptMode,
  AttemptStatus,
  ExamKind,
  ExamStatus,
  QuestionStatus,
  QuestionType,
  ScoringScale,
  Skill,
} from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { groupDifficulty } from '../exams/auto-fill/auto-fill-rules.js';
import { groupSizeOf, partOrder } from '../exams/exam-structure.js';
import { PaperCacheService } from '../exams/paper-cache.service.js';
import { AbilityStatsService } from '../progress/ability-stats.service.js';
import type { AbilityTopic } from '../progress/ability-stats.types.js';
import type { CreatePracticeSetDto, PracticeSetQueryDto } from './dto/practice-set.dto.js';
import {
  difficultyModeOf,
  MAX_PRACTICE_TOPICS,
  MIN_PRACTICE_QUESTIONS,
  PRACTICE_DAILY_LIMIT,
  PRACTICE_QUESTION_COUNTS,
  PRACTICE_SKILLS,
  practiceTitle,
  suggestTopics,
  unfinishedPracticeWhere,
  vietnamDay,
} from './practice-rules.js';
import {
  questionTotal,
  selectPractice,
  type PracticeUnit,
  type QuestionHistory,
} from './practice-selection.js';
import type {
  PracticeDailyQuota,
  PracticeRecommendations,
  PracticeSetCreated,
  PracticeSetDiscarded,
  PracticeSetItem,
  PracticeTopicAdvice,
  PracticeTopicOption,
} from './practice-sets.types.js';

const SUBMITTED: AttemptStatus[] = [AttemptStatus.SUBMITTED, AttemptStatus.GRADED];

const setSelect = {
  id: true,
  title: true,
  createdAt: true,
  sections: {
    orderBy: { orderIndex: 'asc' },
    select: { skill: true, _count: { select: { questions: true } } },
  },
  attempts: {
    where: { status: { not: AttemptStatus.CANCELLED } },
    orderBy: { startedAt: 'desc' },
    select: { id: true, status: true, submittedAt: true, scaledScore: true, correctCount: true },
  },
} satisfies Prisma.ExamSelect;

type SetRow = Prisma.ExamGetPayload<{ select: typeof setSelect }>;
type Db = Prisma.TransactionClient | PrismaService;

/** Bộ của chính học viên, chưa bỏ */
const ownedWhere = (studentId: string): Prisma.ExamWhereInput => ({
  kind: ExamKind.AI_PRACTICE,
  ownerStudentId: studentId,
  deletedAt: null,
});

function toItem(row: SetRow): PracticeSetItem {
  const inProgress = row.attempts.find((attempt) => attempt.status === AttemptStatus.IN_PROGRESS);
  const submitted = row.attempts
    .filter((attempt) => SUBMITTED.includes(attempt.status) && attempt.submittedAt !== null)
    .sort((a, b) => (b.submittedAt?.getTime() ?? 0) - (a.submittedAt?.getTime() ?? 0));
  const last = submitted[0];
  return {
    id: row.id,
    title: row.title,
    createdAt: row.createdAt,
    questionCount: row.sections.reduce((sum, section) => sum + section._count.questions, 0),
    skills: [...new Set(row.sections.map((section) => section.skill))],
    status: inProgress ? 'IN_PROGRESS' : submitted.length > 0 ? 'SUBMITTED' : 'NOT_SUBMITTED',
    inProgressAttemptId: inProgress?.id ?? null,
    attemptCount: submitted.length,
    lastResult: last?.submittedAt
      ? {
          attemptId: last.id,
          submittedAt: last.submittedAt,
          scaledScore: last.scaledScore === null ? null : Number(last.scaledScore),
          correctCount: last.correctCount,
        }
      : null,
  };
}

/** Lời khuyên lưu trong lần phân tích (JSON): chỉ lấy mục chủ đề có đủ trường */
function adviceOf(content: unknown): PracticeTopicAdvice[] {
  const weaknesses = (content as { weaknesses?: unknown } | null)?.weaknesses;
  if (!Array.isArray(weaknesses)) return [];
  return weaknesses.flatMap((item: unknown) => {
    const note = item as Partial<Record<'kind' | 'topicId' | 'explanation', unknown>> & {
      actions?: unknown;
    };
    if (
      note.kind !== 'TOPIC' ||
      typeof note.topicId !== 'string' ||
      typeof note.explanation !== 'string' ||
      !Array.isArray(note.actions)
    ) {
      return [];
    }
    return [
      {
        topicId: note.topicId,
        explanation: note.explanation,
        actions: note.actions.filter((action): action is string => typeof action === 'string'),
      },
    ];
  });
}

/** Câu Listening Part 1, 2 cần âm thanh; Part 1 cần thêm tranh. Thiếu thì không làm được */
function hasMedia(
  skill: Skill,
  part: number,
  item: { audioKey: string | null; imageKey: string | null },
) {
  if (skill !== Skill.LISTENING) return true;
  if (part <= 2 && !item.audioKey) return false;
  return part !== 1 || item.imageKey !== null;
}

/**
 * Bộ luyện tập theo điểm yếu (SPRINT-61): gợi ý chủ đề từ số liệu năng lực, chọn câu Listening/
 * Reading trong ngân hàng theo quy tắc (không gọi AI) rồi lưu như một đề AI_PRACTICE riêng của học
 * viên, làm bằng luồng làm bài sẵn có
 */
@Injectable()
export class PracticeSetsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly abilityStats: AbilityStatsService,
    private readonly papers: PaperCacheService,
  ) {}

  async recommendations(user: AuthUser): Promise<PracticeRecommendations> {
    const now = new Date();
    const [stats, counts, topicRows, advice, quota, unfinished] = await Promise.all([
      this.abilityStats.forStudent(user.id, now),
      this.topicCounts(user.id),
      this.prisma.topic.findMany({
        where: { skill: { in: [...PRACTICE_SKILLS] }, subject: { isActive: true } },
        orderBy: [{ skill: 'asc' }, { name: 'asc' }],
        select: { id: true, name: true, skill: true, parts: true },
      }),
      this.latestAdvice(user.id),
      this.quota(this.prisma, user.id, now),
      this.findUnfinished(this.prisma, user.id),
    ]);

    const statOf = new Map(stats.topics.map((topic) => [topic.topicId, topic]));
    const option = (
      topic: { id: string; name: string; skill: Skill; parts: number[] },
      stat: AbilityTopic | undefined,
    ): PracticeTopicOption => {
      const count = counts.get(topic.id);
      return {
        topicId: topic.id,
        name: topic.name,
        skill: topic.skill,
        parts: topic.parts,
        activeQuestions: count?.active ?? 0,
        unseenQuestions: count?.unseen ?? 0,
        accuracy: stat?.accuracy ?? null,
        total: stat?.total ?? 0,
        assessment: stat?.assessment ?? null,
        severity: stat?.severity ?? null,
      };
    };

    const topics = topicRows
      .filter((topic) => (counts.get(topic.id)?.active ?? 0) > 0)
      .map((topic) => option(topic, statOf.get(topic.id)));
    const usable = new Map(topics.map((topic) => [topic.topicId, topic]));
    const suggestions = suggestTopics(stats.topics, (id) => usable.has(id)).map(
      ({ topic, reason }) => ({ ...(usable.get(topic.topicId) as PracticeTopicOption), reason }),
    );

    return {
      suggestions,
      topics,
      advice: advice.filter((item) => usable.has(item.topicId)),
      questionCounts: [...PRACTICE_QUESTION_COUNTS],
      maxTopics: MAX_PRACTICE_TOPICS,
      minQuestions: MIN_PRACTICE_QUESTIONS,
      quota,
      unfinished,
    };
  }

  async list(query: PracticeSetQueryDto, user: AuthUser): Promise<WithMeta<PracticeSetItem[]>> {
    const where = ownedWhere(user.id);
    const [rows, total] = await this.prisma.$transaction([
      this.prisma.exam.findMany({
        where,
        orderBy: [{ createdAt: 'desc' }, { id: 'desc' }],
        select: setSelect,
        ...toPrismaPage(query),
      }),
      this.prisma.exam.count({ where }),
    ]);
    return paginate(rows.map(toItem), total, query);
  }

  async create(dto: CreatePracticeSetDto, user: AuthUser): Promise<PracticeSetCreated> {
    const now = new Date();
    const topics = await this.loadTopics(dto.topicIds);
    // Kiểm tra sớm trước khi đọc ngân hàng câu; kiểm tra lại trong transaction
    await this.assertCanCreate(this.prisma, user.id, now);

    const [stats, units] = await Promise.all([
      this.abilityStats.forStudent(user.id, now),
      this.loadUnits(dto.topicIds),
    ]);
    const history = await this.history(
      user.id,
      units.flatMap((unit) => unit.questionIds),
    );
    const statOf = new Map(stats.topics.map((topic) => [topic.topicId, topic]));
    const gaps = new Set(stats.foundationGaps.map((gap) => gap.skill));
    const picked = selectPractice({
      topics: topics.map((topic) => ({
        topicId: topic.id,
        mode: difficultyModeOf(statOf.get(topic.id), gaps),
      })),
      units,
      history,
      count: dto.questionCount,
    });

    const total = questionTotal(picked);
    if (total < MIN_PRACTICE_QUESTIONS) {
      throw new AppException(ErrorCode.PRACTICE_SET_NOT_ENOUGH_QUESTIONS, undefined, {
        available: total,
        minimum: MIN_PRACTICE_QUESTIONS,
      });
    }

    const title = practiceTitle(
      topics.map((topic) => ({
        name: topic.name,
        parts: picked.filter((unit) => unit.topicIds.includes(topic.id)).map((unit) => unit.part),
      })),
    );
    const sections = new Map<string, { skill: Skill; part: number; questionIds: string[] }>();
    for (const unit of picked) {
      const key = `${unit.skill}-${unit.part}`;
      const section = sections.get(key) ?? { skill: unit.skill, part: unit.part, questionIds: [] };
      section.questionIds.push(...unit.questionIds);
      sections.set(key, section);
    }

    const { examId, attemptId } = await this.prisma.$transaction(
      async (tx) => {
        // Khóa dòng học viên: hai tab bấm tạo cùng lúc thì lần sau thấy bộ dở của lần trước
        await tx.$queryRaw`SELECT 1 FROM students WHERE user_id = ${user.id}::uuid FOR UPDATE`;
        await this.assertCanCreate(tx, user.id, now);

        const exam = await tx.exam.create({
          data: {
            kind: ExamKind.AI_PRACTICE,
            ownerStudentId: user.id,
            subjectId: topics[0].subjectId,
            title,
            scoringScale: ScoringScale.PERCENT,
            // Không đếm giờ; cột bắt buộc dương nên ghi mức tham khảo 1 phút mỗi câu
            durationMinutes: total,
            allowPartPractice: false,
            // Mỗi lần làm lại có thứ tự câu khác (nhóm câu vẫn liền nhau)
            shuffleQuestions: true,
            status: ExamStatus.PUBLISHED,
            publishedAt: now,
          },
          select: { id: true },
        });
        for (const section of sections.values()) {
          const created = await tx.examSection.create({
            data: {
              examId: exam.id,
              skill: section.skill,
              part: section.part,
              orderIndex: partOrder(section.skill, section.part),
            },
            select: { id: true },
          });
          await tx.examQuestion.createMany({
            data: section.questionIds.map((questionId, orderIndex) => ({
              sectionId: created.id,
              questionId,
              orderIndex,
            })),
          });
        }
        const attempt = await tx.examAttempt.create({
          data: {
            studentId: user.id,
            examId: exam.id,
            mode: AttemptMode.FULL,
            startedAt: now,
            expiresAt: null,
          },
          select: { id: true },
        });
        return { examId: exam.id, attemptId: attempt.id };
      },
      { timeout: 30_000 },
    );

    const [row, quota] = await Promise.all([
      this.prisma.exam.findUniqueOrThrow({ where: { id: examId }, select: setSelect }),
      this.quota(this.prisma, user.id, new Date()),
    ]);
    return {
      practiceSet: toItem(row),
      attemptId,
      requestedCount: dto.questionCount,
      questionCount: total,
      quota,
    };
  }

  /**
   * Bỏ bộ đang làm dở: hủy bài đang làm (câu đã trả lời không tính vào số liệu). Bộ chưa nộp lần nào
   * thì xóa luôn; bộ đã nộp trước đó (đang làm lại) thì giữ bộ và kết quả cũ
   */
  async discard(id: string, user: AuthUser): Promise<PracticeSetDiscarded> {
    const exam = await this.prisma.exam.findFirst({
      where: { id, ...ownedWhere(user.id) },
      select: {
        id: true,
        attempts: { where: { status: { in: SUBMITTED } }, select: { id: true }, take: 1 },
      },
    });
    if (!exam) throw new AppException(ErrorCode.PRACTICE_SET_NOT_FOUND);
    const removed = exam.attempts.length === 0;

    const cancelled = await this.prisma.$transaction(async (tx) => {
      const { count } = await tx.examAttempt.updateMany({
        where: { examId: id, studentId: user.id, status: AttemptStatus.IN_PROGRESS },
        data: { status: AttemptStatus.CANCELLED },
      });
      if (removed) await tx.exam.update({ where: { id }, data: { deletedAt: new Date() } });
      return count;
    });
    if (!removed && cancelled === 0) {
      throw new AppException(
        ErrorCode.ATTEMPT_NOT_IN_PROGRESS,
        'Bộ luyện tập này không có bài đang làm dở',
      );
    }
    this.papers.forget(id);
    return { removed };
  }

  // ---------------------------------------------------------------

  /** Chủ đề hợp lệ theo đúng thứ tự học viên chọn */
  private async loadTopics(topicIds: string[]) {
    const rows = await this.prisma.topic.findMany({
      where: { id: { in: topicIds } },
      select: {
        id: true,
        name: true,
        skill: true,
        subjectId: true,
        subject: { select: { isActive: true } },
      },
    });
    const byId = new Map(rows.map((row) => [row.id, row]));
    const topics = topicIds.map((id) => byId.get(id));
    if (topics.some((topic) => !topic || !topic.subject.isActive)) {
      throw fieldError('topicIds', 'Có chủ đề không tồn tại hoặc đã ẩn');
    }
    const valid = topics as NonNullable<(typeof topics)[number]>[];
    if (valid.some((topic) => !PRACTICE_SKILLS.includes(topic.skill))) {
      throw fieldError('topicIds', 'Chỉ chọn được chủ đề Listening hoặc Reading');
    }
    if (new Set(valid.map((topic) => topic.subjectId)).size > 1) {
      throw fieldError('topicIds', 'Các chủ đề phải cùng một chương trình thi');
    }
    return valid;
  }

  private async assertCanCreate(db: Db, studentId: string, now: Date): Promise<void> {
    const unfinished = await db.exam.findFirst({
      where: unfinishedPracticeWhere(studentId),
      select: {
        id: true,
        attempts: { where: { status: AttemptStatus.IN_PROGRESS }, select: { id: true }, take: 1 },
      },
    });
    if (unfinished) {
      throw new AppException(ErrorCode.PRACTICE_SET_IN_PROGRESS, undefined, {
        practiceSetId: unfinished.id,
        attemptId: unfinished.attempts[0]?.id ?? null,
      });
    }
    const quota = await this.quota(db, studentId, now);
    if (quota.remaining <= 0) {
      throw new AppException(
        ErrorCode.PRACTICE_SET_DAILY_LIMIT,
        `Bạn đã tạo đủ ${quota.limit} bộ luyện tập hôm nay. Từ 0h ngày mai bạn tạo được bộ mới; ` +
          'vẫn làm lại được các bộ đã có',
        { limit: quota.limit, resetAt: quota.resetAt.toISOString() },
      );
    }
  }

  /** Số bộ tạo hôm nay, tính cả bộ đã bỏ (bỏ rồi tạo lại vẫn tính lượt) */
  private async quota(db: Db, studentId: string, now: Date): Promise<PracticeDailyQuota> {
    const { from, resetAt } = vietnamDay(now);
    const used = await db.exam.count({
      where: { kind: ExamKind.AI_PRACTICE, ownerStudentId: studentId, createdAt: { gte: from } },
    });
    return {
      limit: PRACTICE_DAILY_LIMIT,
      used,
      remaining: Math.max(0, PRACTICE_DAILY_LIMIT - used),
      resetAt,
    };
  }

  private async findUnfinished(db: Db, studentId: string): Promise<PracticeSetItem | null> {
    const row = await db.exam.findFirst({
      where: unfinishedPracticeWhere(studentId),
      orderBy: { createdAt: 'desc' },
      select: setSelect,
    });
    return row && toItem(row);
  }

  private async latestAdvice(studentId: string): Promise<PracticeTopicAdvice[]> {
    const latest = await this.prisma.aiAnalysis.findFirst({
      where: { studentId, status: AiAnalysisStatus.DONE },
      orderBy: { createdAt: 'desc' },
      select: { content: true },
    });
    return adviceOf(latest?.content ?? null);
  }

  /**
   * Số câu đang dùng của từng chủ đề Listening/Reading và số câu học viên chưa làm lần nào (trong
   * các bài đã nộp). Câu trong nhóm chỉ tính khi nhóm cũng đang dùng
   */
  private async topicCounts(
    studentId: string,
  ): Promise<Map<string, { active: number; unseen: number }>> {
    const rows = await this.prisma.$queryRaw<
      { topic_id: string; active: number; unseen: number }[]
    >`
      SELECT q.topic_id,
             COUNT(*)::int AS active,
             (COUNT(*) FILTER (WHERE NOT EXISTS (
               SELECT 1
               FROM exam_questions eq
               JOIN exam_sections s ON s.id = eq.section_id
               JOIN exam_attempts a ON a.exam_id = s.exam_id
                 AND (a.section_id IS NULL OR a.section_id = s.id)
               WHERE eq.question_id = q.id
                 AND a.student_id = ${studentId}::uuid
                 AND a.status IN ('SUBMITTED', 'GRADED')
             )))::int AS unseen
      FROM questions q
      LEFT JOIN question_groups g ON g.id = q.group_id
      WHERE q.deleted_at IS NULL
        AND q.status = 'ACTIVE'
        AND q.type = 'SINGLE_CHOICE'
        AND q.skill IN ('LISTENING', 'READING')
        AND (q.group_id IS NULL OR (g.status = 'ACTIVE' AND g.deleted_at IS NULL))
      GROUP BY q.topic_id`;
    return new Map(rows.map((row) => [row.topic_id, { active: row.active, unseen: row.unseen }]));
  }

  /**
   * Đơn vị chọn được của các chủ đề: câu đơn đang dùng và nhóm câu đang dùng (mọi câu của nhóm đang
   * dùng, đủ số câu theo Part). Thiếu âm thanh, tranh bắt buộc thì bỏ qua
   */
  private async loadUnits(topicIds: string[]): Promise<PracticeUnit[]> {
    const skills = [...PRACTICE_SKILLS];
    const [singles, groups] = await Promise.all([
      this.prisma.question.findMany({
        where: {
          topicId: { in: topicIds },
          groupId: null,
          status: QuestionStatus.ACTIVE,
          deletedAt: null,
          type: QuestionType.SINGLE_CHOICE,
          skill: { in: skills },
        },
        select: {
          id: true,
          skill: true,
          part: true,
          difficulty: true,
          topicId: true,
          audioKey: true,
          imageKey: true,
        },
      }),
      this.prisma.questionGroup.findMany({
        where: {
          status: QuestionStatus.ACTIVE,
          deletedAt: null,
          skill: { in: skills },
          OR: [
            { topicId: { in: topicIds } },
            { questions: { some: { topicId: { in: topicIds }, deletedAt: null } } },
          ],
        },
        select: {
          id: true,
          skill: true,
          part: true,
          topicId: true,
          audioKey: true,
          questions: {
            where: { deletedAt: null },
            orderBy: { orderInGroup: 'asc' },
            select: { id: true, status: true, type: true, difficulty: true, topicId: true },
          },
        },
      }),
    ]);

    const selected = new Set(topicIds);
    const units: PracticeUnit[] = singles
      .filter((row) => hasMedia(row.skill, row.part, row))
      .map((row) => ({
        key: row.id,
        skill: row.skill,
        part: row.part,
        difficulty: row.difficulty,
        questionIds: [row.id],
        topicIds: [row.topicId],
      }));

    for (const group of groups) {
      const { questions } = group;
      const size = groupSizeOf(group.skill, group.part);
      if (
        questions.length === 0 ||
        questions.some(
          (q) => q.status !== QuestionStatus.ACTIVE || q.type !== QuestionType.SINGLE_CHOICE,
        ) ||
        (size && (questions.length < size.min || questions.length > size.max)) ||
        (group.skill === Skill.LISTENING && !group.audioKey)
      ) {
        continue;
      }
      units.push({
        key: group.id,
        skill: group.skill,
        part: group.part,
        difficulty: groupDifficulty(questions.map((question) => question.difficulty)),
        questionIds: questions.map((question) => question.id),
        topicIds: [
          ...new Set([group.topicId, ...questions.map((question) => question.topicId)]),
        ].filter((topicId) => selected.has(topicId)),
      });
    }
    return units;
  }

  /** Lần làm gần nhất (bài đã nộp) của từng câu: đúng, hoặc sai/bỏ trống */
  private async history(
    studentId: string,
    questionIds: string[],
  ): Promise<Map<string, QuestionHistory>> {
    if (questionIds.length === 0) return new Map();
    const rows = await this.prisma.$queryRaw<
      { question_id: string; is_correct: boolean | null; submitted_at: Date }[]
    >`
      SELECT DISTINCT ON (eq.question_id) eq.question_id, aa.is_correct, a.submitted_at
      FROM exam_attempts a
      JOIN exam_sections s ON s.exam_id = a.exam_id AND (a.section_id IS NULL OR s.id = a.section_id)
      JOIN exam_questions eq ON eq.section_id = s.id
      LEFT JOIN attempt_answers aa ON aa.attempt_id = a.id AND aa.exam_question_id = eq.id
      WHERE a.student_id = ${studentId}::uuid
        AND a.status IN ('SUBMITTED', 'GRADED')
        AND eq.question_id = ANY(${questionIds}::uuid[])
      ORDER BY eq.question_id, a.submitted_at DESC`;
    return new Map(
      rows.map((row) => [
        row.question_id,
        { correct: row.is_correct === true, answeredAt: row.submitted_at },
      ]),
    );
  }
}
