import { BookOpen, Headphones, Mic, PenLine } from 'lucide-react';
import type { Skill } from '@/api/generated';

interface SkillMeta {
  label: string;
  icon: typeof Headphones;
  bar: string; // màu thanh tiến độ
  soft: string; // nền nhạt của thẻ
  ink: string; // chữ đậm trên nền nhạt
  iconColor: string;
  aiScored: boolean; // Speaking/Writing do AI chấm, là điểm ước lượng (D19)
}

// Màu nhận diện 4 kỹ năng lấy từ token skill-* trong index.css
export const SKILL_META: Record<Skill, SkillMeta> = {
  LISTENING: {
    label: 'Listening',
    icon: Headphones,
    bar: 'bg-skill-listening',
    soft: 'bg-skill-listening-soft',
    ink: 'text-skill-listening-ink',
    iconColor: 'text-skill-listening',
    aiScored: false,
  },
  READING: {
    label: 'Reading',
    icon: BookOpen,
    bar: 'bg-skill-reading',
    soft: 'bg-skill-reading-soft',
    ink: 'text-skill-reading-ink',
    iconColor: 'text-skill-reading',
    aiScored: false,
  },
  SPEAKING: {
    label: 'Speaking',
    icon: Mic,
    bar: 'bg-skill-speaking',
    soft: 'bg-skill-speaking-soft',
    ink: 'text-skill-speaking-ink',
    iconColor: 'text-skill-speaking',
    aiScored: true,
  },
  WRITING: {
    label: 'Writing',
    icon: PenLine,
    bar: 'bg-skill-writing',
    soft: 'bg-skill-writing-soft',
    ink: 'text-skill-writing-ink',
    iconColor: 'text-skill-writing-ink',
    aiScored: true,
  },
};
