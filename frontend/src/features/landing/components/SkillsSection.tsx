import { BookOpen, ChevronRight, Headphones, Mic, PenLine } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Section, SectionHeading } from './Section';
import { msg, useTranslation } from '@/i18n';

// Cấu trúc đề TOEIC: LR 7 Part (thang 5–495 mỗi kỹ năng), Speaking 11 câu, Writing 8 câu (0–200).
// `text`: màu chữ đậm hơn màu nhận diện để đủ tương phản trên nền nhạt
const SKILLS = [
  {
    icon: Headphones,
    name: 'Listening',
    scale: '5–495',
    description: msg(
      'Part 1–4: mô tả tranh, hỏi đáp, hội thoại và bài nói. Xem lại kèm lời thoại.',
    ),
    count: msg('100 câu hỏi'),
    card: 'bg-skill-listening-soft',
    soft: 'bg-card',
    iconColor: 'text-skill-listening',
    text: 'text-skill-listening-ink',
  },
  {
    icon: BookOpen,
    name: 'Reading',
    scale: '5–495',
    description: msg('Part 5–7: hoàn thành câu, hoàn thành đoạn văn, đọc hiểu đơn và đa văn bản.'),
    count: msg('100 câu hỏi'),
    card: 'bg-skill-reading-soft',
    soft: 'bg-card',
    iconColor: 'text-skill-reading',
    text: 'text-skill-reading-ink',
  },
  {
    icon: Mic,
    name: 'Speaking',
    scale: '0–200',
    description: msg(
      'Ghi âm ngay trên trình duyệt, có thời gian chuẩn bị và trả lời như thi thật.',
    ),
    count: msg('11 câu hỏi'),
    card: 'bg-skill-speaking-soft',
    soft: 'bg-card',
    iconColor: 'text-skill-speaking',
    text: 'text-skill-speaking-ink',
  },
  {
    icon: PenLine,
    name: 'Writing',
    scale: '0–200',
    description: msg('Từ viết câu theo tranh, trả lời email đến bài luận nêu quan điểm.'),
    count: msg('8 câu hỏi'),
    card: 'bg-skill-writing-soft',
    soft: 'bg-card',
    iconColor: 'text-warning',
    text: 'text-on-warning-soft',
  },
];

export function SkillsSection() {
  const { t } = useTranslation();
  return (
    <Section id="ky-nang" className="bg-card">
      <SectionHeading
        eyebrow={t('4 kỹ năng')}
        title={t('Luyện đủ 4 kỹ năng theo cấu trúc đề TOEIC')}
        description={t('Bao quát trọn vẹn từ nghe, đọc trắc nghiệm đến nói và viết tự luận.')}
      />

      <ul className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {SKILLS.map((skill) => {
          const Icon = skill.icon;
          return (
            <li
              key={skill.name}
              className={cn(
                'flex flex-col rounded-3xl p-6 transition duration-300 hover:-translate-y-1 hover:shadow-card-hover',
                skill.card,
              )}
            >
              <span
                className={cn(
                  'flex size-12 items-center justify-center rounded-[14px]',
                  skill.soft,
                  skill.iconColor,
                )}
              >
                <Icon className="size-6" />
              </span>
              <span
                className={cn(
                  'mt-5 w-fit rounded-full px-2.5 py-1 text-xs font-semibold',
                  skill.soft,
                  skill.text,
                )}
              >
                {t('Thang điểm {{scale}}', { scale: skill.scale })}
              </span>
              <h3 className="mt-3 text-lg font-bold text-foreground">{skill.name}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-muted-foreground">
                {t(skill.description)}
              </p>
              <p className={cn('mt-5 flex items-center gap-1 text-sm font-semibold', skill.text)}>
                {t(skill.count)}
                <ChevronRight className="size-4" />
              </p>
            </li>
          );
        })}
      </ul>
    </Section>
  );
}
