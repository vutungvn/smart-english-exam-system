import { AttemptMode, ExamKind, ScoringScale, Skill } from '../../generated/prisma/enums.js';
import type { ExamPaperRow } from '../exams/exams.mapper.js';

/** Audio TOEIC dài nhất vài phút; chặn giá trị vô lý vượt cột NUMERIC(7,2) */
export const AUDIO_POSITION_MAX_SECONDS = 7200;

/**
 * Đề full test như thi thật: làm cả đề do giáo viên soạn, chấm thang 10–990. Luyện theo Part, bộ luyện
 * tập AI, đề chấm % vẫn nghe lại thoải mái
 */
export function isSinglePlay(
  mode: AttemptMode,
  exam: { kind: ExamKind; scoringScale: ScoringScale },
): boolean {
  return (
    mode === AttemptMode.FULL &&
    exam.kind === ExamKind.STANDARD &&
    exam.scoringScale === ScoringScale.TOEIC_990
  );
}

/** Id các audio Listening của đề: id câu trong đề (audio của câu) và id nhóm câu (audio dùng chung) */
export function listeningAudioIds(paper: Pick<ExamPaperRow, 'sections'>): Set<string> {
  const ids = new Set<string>();
  for (const section of paper.sections) {
    if (section.skill !== Skill.LISTENING) continue;
    for (const { id, question } of section.questions) {
      if (question.audioKey) ids.add(id);
      if (question.group?.audioKey) ids.add(question.group.id);
    }
  }
  return ids;
}
