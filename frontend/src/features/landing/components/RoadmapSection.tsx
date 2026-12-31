import { Sparkles, Target, Timer, TrendingUp } from 'lucide-react';
import { BrandPattern } from '@/components/brand/BrandPattern';
import { Section, SectionHeading } from './Section';
import { msg, useTranslation } from '@/i18n';

const STEPS = [
  {
    title: msg('Đặt mục tiêu điểm'),
    description: msg('Tạo tài khoản miễn phí và chọn mức điểm TOEIC bạn muốn đạt được.'),
    meta: msg('Mục tiêu 550 – 900+'),
    icon: Target,
  },
  {
    title: msg('Thi thử đầu vào'),
    description: msg('Làm đề đúng cấu trúc và thời gian như thi thật để đo trình độ hiện tại.'),
    meta: msg('200 câu LR · 120 phút'),
    icon: Timer,
  },
  {
    title: msg('Nhận phân tích từ AI'),
    description: msg('AI chỉ ra Part, dạng câu hỏi và kỹ năng bạn còn yếu cần cải thiện.'),
    meta: msg('Có ngay sau khi chấm xong'),
    icon: Sparkles,
  },
  {
    title: msg('Luyện tập mỗi ngày'),
    description: msg('Luyện theo gợi ý, làm lại đề và xem điểm số tăng dần qua biểu đồ.'),
    meta: msg('Biểu đồ tiến độ theo tuần'),
    icon: TrendingUp,
  },
];

export function RoadmapSection() {
  const { t } = useTranslation();
  return (
    <Section
      id="lo-trinh"
      className="relative overflow-hidden bg-linear-to-br from-brand to-brand-deep"
    >
      <BrandPattern />

      <div className="relative">
        <SectionHeading
          inverse
          eyebrow={t('Lộ trình')}
          title={t('Lộ trình 4 bước đơn giản')}
          description={t('Bắt đầu dễ dàng, tiến bộ rõ ràng mỗi ngày cùng sự đồng hành của AI.')}
        />

        <ol className="mt-14 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {STEPS.map(({ title, description, meta, icon: Icon }, index) => (
            <li
              key={String(title)}
              className="relative flex flex-col rounded-[20px] border border-white/20 bg-white/10 p-6 text-white backdrop-blur-md transition duration-300 hover:bg-white/15"
            >
              {/* Đường nét đứt nối sang bước kế tiếp */}
              {index < STEPS.length - 1 && (
                <span
                  aria-hidden
                  className="absolute top-12 -right-6 hidden w-6 border-t-2 border-dashed border-white/40 lg:block"
                />
              )}
              <span className="text-5xl leading-none font-extrabold text-white/35">
                {String(index + 1).padStart(2, '0')}
              </span>
              <h3 className="mt-5 text-lg font-bold">{t(title)}</h3>
              <p className="mt-2 flex-1 text-sm leading-relaxed text-white/85">{t(description)}</p>
              <p className="mt-6 flex items-center gap-2 border-t border-white/15 pt-4 text-xs font-medium text-white">
                <Icon className="size-4 text-highlight" />
                {t(meta)}
              </p>
            </li>
          ))}
        </ol>
      </div>
    </Section>
  );
}
