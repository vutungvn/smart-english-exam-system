import { Injectable } from '@nestjs/common';
import type { AttemptStatus, Skill } from '../../generated/prisma/enums.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { shuffleSections } from '../attempts/paper-shuffle.js';

export interface PaperQuestion {
  examQuestionId: string;
  questionId: string;
  groupId: string | null;
  skill: Skill;
  part: number;
  /** Số câu học viên nhìn thấy ở trang xem lại */
  number: number;
}

export interface AttemptPaper {
  examTitle: string;
  status: AttemptStatus;
  questions: PaperQuestion[];
}

/** Đề của bài làm, đánh số như trang xem lại: luyện theo Part thì từ 1, đề đảo câu thì theo thứ tự lúc làm */
@Injectable()
export class ChatPapersService {
  constructor(private readonly prisma: PrismaService) {}

  /** Chỉ bài của chính học viên; bài không thuộc về họ thì không có trong kết quả */
  async load(studentId: string, attemptIds: string[]): Promise<Map<string, AttemptPaper>> {
    if (attemptIds.length === 0) return new Map();
    const attempts = await this.prisma.examAttempt.findMany({
      where: { id: { in: attemptIds }, studentId },
      select: {
        id: true,
        status: true,
        sectionId: true,
        exam: {
          select: {
            title: true,
            shuffleQuestions: true,
            sections: {
              orderBy: { orderIndex: 'asc' },
              select: {
                id: true,
                skill: true,
                part: true,
                questions: {
                  orderBy: { orderIndex: 'asc' },
                  select: {
                    id: true,
                    questionId: true,
                    question: { select: { group: { select: { id: true } } } },
                  },
                },
              },
            },
          },
        },
      },
    });
    return new Map(
      attempts.map(({ id, status, sectionId, exam }) => {
        const scoped = sectionId
          ? exam.sections.filter((section) => section.id === sectionId)
          : exam.sections;
        const sections = exam.shuffleQuestions ? shuffleSections(scoped, id) : scoped;
        const questions = sections
          .flatMap(({ skill, part, questions: items }) =>
            items.map((item) => ({
              examQuestionId: item.id,
              questionId: item.questionId,
              groupId: item.question.group?.id ?? null,
              skill,
              part,
            })),
          )
          .map((item, index) => ({ ...item, number: index + 1 }));
        return [id, { examTitle: exam.title, status, questions }];
      }),
    );
  }
}
