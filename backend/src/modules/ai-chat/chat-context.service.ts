import { Injectable } from '@nestjs/common';
import {
  AssessmentStatus,
  ChatMessageStatus,
  ChatRole,
  Grader,
  QuestionType,
  Skill,
} from '../../generated/prisma/enums.js';
import type { AiAttachment, AiChatTurn } from '../../infra/ai/ai.types.js';
import { AnonymizerService } from '../../infra/ai/anonymizer.service.js';
import { PrismaService } from '../../infra/prisma/prisma.service.js';
import { StorageService } from '../../infra/storage/storage.service.js';
import { loadQuestionImage } from '../ai-explanations/question-image.js';
import {
  assessmentViewSelect,
  effectiveAssessment,
  toQuestionAssessment,
} from '../assessments/assessments.service.js';
import { KnowledgeSearchService } from '../knowledge/knowledge-search.service.js';
import type { StoredSource } from './ai-chat.types.js';
import { ChatPapersService } from './chat-papers.service.js';
import {
  chatTurns,
  choiceContext,
  HISTORY_EXCHANGES,
  needsDocuments,
  numberBlanks,
  openAnswerContext,
  searchContext,
  withoutBlankOrder,
  type PaperPosition,
} from './chat-prompt.js';
import { toStoredSources } from './chat-sources.service.js';

export interface ChatContext {
  messages: AiChatTurn[];
  attachments: AiAttachment[];
  sources: StoredSource[];
  hasQuestion: boolean;
}

interface QuestionContext {
  questionId: string;
  /** Nội dung ngắn để tìm tài liệu */
  summary: string;
  text: string;
  image: AiAttachment | null;
  /** Số câu các chỗ trống nếu câu này cùng đoạn Part 6 với câu đang xem */
  blanksOf: (questionId: string) => readonly number[] | undefined;
}

/**
 * Ghép nội dung gửi AI cho một tin: câu đang xem và bài làm của học viên, tài liệu tìm được, các tin
 * gần nhất. Mọi phần đều che thông tin cá nhân ngay trước khi gửi (gồm bài viết và lời nói)
 */
@Injectable()
export class ChatContextService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly storage: StorageService,
    private readonly knowledge: KnowledgeSearchService,
    private readonly anonymizer: AnonymizerService,
    private readonly papers: ChatPapersService,
  ) {}

  async build(input: {
    studentId: string;
    conversation: { id: string; attemptId: string | null; examQuestionId: string | null };
    message: { seq: number; content: string };
    /** false: không tìm tài liệu, chỉ dùng khi so sánh có và không có RAG */
    useDocuments?: boolean;
  }): Promise<ChatContext> {
    const { studentId, conversation, message, useDocuments = true } = input;
    const [{ fullName }, history, question] = await Promise.all([
      this.prisma.user.findUniqueOrThrow({
        where: { id: studentId },
        select: { fullName: true },
      }),
      this.history(conversation.id, message.seq),
      conversation.attemptId && conversation.examQuestionId
        ? this.question(studentId, conversation.attemptId, conversation.examQuestionId)
        : null,
    ]);
    const mask = (text: string) =>
      this.anonymizer.maskName(this.anonymizer.maskContacts(text), fullName);

    const context = searchContext(question?.summary ?? null, history.at(-1)?.question ?? null);
    const hits =
      useDocuments && needsDocuments(message.content)
        ? await this.knowledge.searchForStudent(studentId, mask(message.content), {
            context: context && mask(context),
            excludeQuestionId: question?.questionId,
          })
        : [];

    const messages = chatTurns({
      history,
      questionContext: question?.text ?? null,
      documents: hits.map(({ title, content, questionId }) => {
        if (!questionId) return { title, content };
        const blanks = question?.blanksOf(questionId);
        return {
          title,
          content: blanks ? numberBlanks(content, blanks) : withoutBlankOrder(content),
        };
      }),
      message: message.content,
    });
    return {
      messages: messages.map(({ role, text }) => ({ role, text: mask(text) })),
      attachments: question?.image ? [question.image] : [],
      sources: toStoredSources(hits),
      hasQuestion: question !== null,
    };
  }

  /** Các lượt hỏi đáp trước tin này; lượt chưa có câu trả lời thì bỏ cả hai tin */
  private async history(conversationId: string, beforeSeq: number) {
    const rows = await this.prisma.chatMessage.findMany({
      where: {
        conversationId,
        role: ChatRole.USER,
        seq: { lt: beforeSeq },
        reply: {
          is: {
            content: { not: '' },
            status: { notIn: [ChatMessageStatus.STREAMING, ChatMessageStatus.FAILED] },
          },
        },
      },
      orderBy: { seq: 'desc' },
      take: HISTORY_EXCHANGES,
      select: { content: true, reply: { select: { content: true } } },
    });
    return rows
      .reverse()
      .map((row) => ({ question: row.content, answer: row.reply?.content ?? '' }));
  }

  /** Số câu trên đề; Part 6 thêm số câu của các chỗ trống cùng đoạn */
  private async positionOf(studentId: string, attemptId: string, examQuestionId: string) {
    const paper = (await this.papers.load(studentId, [attemptId])).get(attemptId);
    const question = paper?.questions.find((item) => item.examQuestionId === examQuestionId);
    const isBlank = question?.groupId && question.skill === Skill.READING && question.part === 6;
    const block = isBlank
      ? (paper?.questions.filter((item) => item.groupId === question.groupId) ?? [])
      : [];
    const position: PaperPosition = {
      number: question?.number ?? null,
      blanks: block.map((item) => item.number),
    };
    const siblings = new Set(block.map((item) => item.questionId));
    return {
      position,
      blanksOf: (questionId: string) => (siblings.has(questionId) ? position.blanks : undefined),
    };
  }

  private async question(
    studentId: string,
    attemptId: string,
    examQuestionId: string,
  ): Promise<QuestionContext> {
    const { position, blanksOf } = await this.positionOf(studentId, attemptId, examQuestionId);
    const { question, answers } = await this.prisma.examQuestion.findUniqueOrThrow({
      where: { id: examQuestionId },
      select: {
        question: {
          select: {
            id: true,
            type: true,
            skill: true,
            part: true,
            content: true,
            explanation: true,
            sampleAnswer: true,
            imageKey: true,
            options: {
              orderBy: { orderIndex: 'asc' },
              select: { id: true, label: true, content: true, isCorrect: true },
            },
            group: { select: { passage: true, transcript: true, imageKey: true } },
          },
        },
        answers: {
          where: { attemptId },
          select: {
            selectedOptionId: true,
            textAnswer: true,
            audioKey: true,
            audioDeletedAt: true,
            assessments: { select: assessmentViewSelect },
          },
        },
      },
    });
    const answer = answers.at(0);
    const image = await loadQuestionImage(this.storage, question);
    const base = { questionId: question.id, summary: question.content, image, blanksOf };

    if (
      question.type === QuestionType.SINGLE_CHOICE ||
      question.type === QuestionType.MULTIPLE_CHOICE
    ) {
      const selected = question.options.find(({ id }) => id === answer?.selectedOptionId);
      return {
        ...base,
        text: choiceContext(question, selected?.label ?? null, image !== null, position),
      };
    }

    const row = effectiveAssessment(answer?.assessments ?? []);
    const assessment = row ? toQuestionAssessment(row) : null;
    if (assessment && !assessment.transcript) {
      // Bản giáo viên chấm lại không có lời nói chép ra chữ: lấy từ bản AI
      const ai = answer?.assessments.find(
        (item) => item.grader === Grader.AI && item.status === AssessmentStatus.DONE,
      );
      assessment.transcript = ai?.transcript ?? null;
    }
    const text = openAnswerContext(
      {
        ...question,
        textAnswer: answer?.textAnswer ?? null,
        spoke: !!(answer?.audioKey || answer?.audioDeletedAt),
        assessment,
      },
      image !== null,
      position.number,
    );
    return { ...base, text };
  }
}
