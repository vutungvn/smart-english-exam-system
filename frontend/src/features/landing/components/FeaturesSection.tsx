import { Bot, ChartColumn, Lightbulb, Mic, Sparkles, Timer } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Section, SectionHeading } from './Section';
import { msg, useTranslation } from '@/i18n';

const FEATURES = [
  {
    icon: Timer,
    title: msg('Thi thử như thật'),
    description: msg(
      'Đồng hồ tính giờ như phòng thi, tự nộp khi hết giờ, lưu bài liên tục để không mất kết quả.',
    ),
    tone: 'bg-accent text-primary',
  },
  {
    icon: Mic,
    title: msg('AI chấm Speaking & Writing'),
    description: msg(
      'Điểm theo từng tiêu chí, kèm nhận xét chi tiết và câu trả lời mẫu để tham khảo.',
    ),
    tone: 'bg-skill-speaking/12 text-skill-speaking',
  },
  {
    icon: ChartColumn,
    title: msg('Phân tích năng lực'),
    description: msg('Biểu đồ trực quan chỉ ra Part và dạng câu hỏi bạn hay sai nhất.'),
    tone: 'bg-skill-listening/12 text-skill-listening',
  },
  {
    icon: Sparkles,
    title: msg('Gợi ý bài luyện'),
    description: msg('Bộ câu hỏi riêng nhắm đúng vào những điểm yếu mà AI phát hiện.'),
    tone: 'bg-accent text-primary',
  },
  {
    icon: Bot,
    title: msg('Trợ giảng AI 24/7'),
    description: msg('Hỏi giải thích đáp án, ngữ pháp, nghĩa từ vựng bất cứ lúc nào.'),
    tone: 'bg-skill-speaking/12 text-skill-speaking',
  },
  {
    icon: Lightbulb,
    title: msg('Giải thích đáp án bằng AI'),
    description: msg('Xem lại bài kèm lý do đúng, sai của từng phương án và mẹo làm bài.'),
    tone: 'bg-skill-listening/12 text-skill-listening',
  },
];

export function FeaturesSection() {
  const { t } = useTranslation();
  return (
    <Section id="tinh-nang">
      <SectionHeading
        eyebrow={t('Tính năng')}
        title={t('Mọi thứ bạn cần để luyện thi hiệu quả')}
        description={t(
          'Công nghệ hỗ trợ trọn vẹn từng bước trên hành trình chạm tới mục tiêu điểm số.',
        )}
      />

      <ul className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
        {FEATURES.map(({ icon: Icon, title, description, tone }) => (
          <li
            key={String(title)}
            className="surface-card p-7 transition duration-300 hover:-translate-y-1 hover:shadow-card-hover"
          >
            <span className={cn('flex size-12 items-center justify-center rounded-[14px]', tone)}>
              <Icon className="size-6" />
            </span>
            <h3 className="mt-5 text-lg font-bold text-foreground">{t(title)}</h3>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{t(description)}</p>
          </li>
        ))}
      </ul>
    </Section>
  );
}
