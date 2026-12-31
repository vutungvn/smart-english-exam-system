import { BookOpen, Headphones, Mic, PenLine, type LucideIcon } from 'lucide-react';
import type { ExamCatalogItem, Skill } from '@/api/generated';

interface ExamCover {
  icon: LucideIcon;
  /** Nền bìa + màu chữ, icon đặt trên bìa */
  className: string;
}

const SKILL_COVERS: Record<Skill, ExamCover> = {
  LISTENING: { icon: Headphones, className: 'bg-skill-listening-ink text-white' },
  READING: { icon: BookOpen, className: 'bg-brand text-white' },
  SPEAKING: { icon: Mic, className: 'bg-skill-speaking text-white dark:bg-[#7048e8]' },
  WRITING: { icon: PenLine, className: 'bg-skill-writing text-navy' },
};

/** Bìa thẻ đề: đề TOEIC LR, SW theo loại đề; đề luyện tập theo kỹ năng đầu tiên */
export function examCover(exam: Pick<ExamCatalogItem, 'scoringScale' | 'skills'>): ExamCover {
  if (exam.scoringScale === 'TOEIC_990') {
    return {
      icon: Headphones,
      className: 'bg-linear-to-r from-skill-listening-ink to-brand text-white',
    };
  }
  if (exam.scoringScale === 'TOEIC_SW') return SKILL_COVERS.SPEAKING;
  return SKILL_COVERS[exam.skills[0] ?? 'READING'];
}
