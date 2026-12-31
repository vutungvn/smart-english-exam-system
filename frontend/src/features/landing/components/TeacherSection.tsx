import { Link } from 'react-router';
import { Archive, ArrowRight, Check, CircleCheck, Search } from 'lucide-react';
import { cn } from '@/lib/utils';
import { Section, SectionHeading } from './Section';
import { msg, useTranslation } from '@/i18n';

const BENEFITS = [
  msg('Ngân hàng câu hỏi phân loại theo kỹ năng và Part'),
  msg('Nhập câu hỏi từ tệp Excel kèm audio, hình ảnh'),
  msg('Dựng đề thi theo từng Part linh hoạt'),
  msg('Xem lại, nhận xét và chỉnh điểm do AI chấm'),
];

// Minh họa giao diện ngân hàng câu hỏi (không phải dữ liệu thật)
const SAMPLE_QUESTIONS = [
  {
    badge: 'P1',
    title: msg('Mô tả tranh văn phòng'),
    meta: msg('Đã duyệt · Audio + hình ảnh'),
    tone: 'bg-skill-listening/12 text-success',
  },
  {
    badge: 'P5',
    title: msg('Điền từ: thì hiện tại hoàn thành'),
    meta: msg('Đã duyệt · Trắc nghiệm'),
    tone: 'bg-accent text-brand',
  },
  {
    badge: 'SW',
    title: msg('Speaking: mô tả bức ảnh'),
    meta: msg('Đã duyệt · Có tiêu chí chấm AI'),
    tone: 'bg-skill-speaking/12 text-skill-speaking-ink',
  },
];

export function TeacherSection() {
  const { t } = useTranslation();
  return (
    <Section id="giao-vien" className="bg-card">
      <div className="grid grid-cols-1 items-center gap-14 lg:grid-cols-2">
        <div>
          <SectionHeading
            align="left"
            eyebrow={t('Giáo viên')}
            title={t('Soạn câu hỏi và đề thi dễ dàng')}
            description={t(
              'Công cụ trực quan giúp thầy cô số hóa kho đề, soạn đề thi theo chuẩn TOEIC và theo dõi kết quả của học viên.',
            )}
          />
          <ul className="mt-8 space-y-3.5">
            {BENEFITS.map((text) => (
              <li key={String(text)} className="flex items-start gap-3 text-foreground">
                <CircleCheck className="mt-0.5 size-5 shrink-0 text-skill-listening" />
                {t(text)}
              </li>
            ))}
          </ul>
          {/* TẠM: trang đăng ký giáo viên kèm minh chứng làm ở SPRINT-36 */}
          <Link
            to="/register"
            className="mt-9 inline-flex h-12 items-center gap-2 rounded-xl bg-primary px-6 font-semibold text-white shadow-lg shadow-primary/30 transition hover:bg-brand"
          >
            {t('Đăng ký làm giáo viên')}
            <ArrowRight className="size-4" />
          </Link>
        </div>

        <div
          role="img"
          aria-label={t('Minh họa giao diện ngân hàng câu hỏi dành cho giáo viên')}
          className="rounded-3xl border border-border bg-background p-5 shadow-xl shadow-navy/5 sm:p-6"
        >
          <div className="flex items-center justify-between gap-3">
            <p className="flex items-center gap-2 font-bold text-foreground">
              <Archive className="size-5 text-primary" />
              {t('Kho đề & Câu hỏi')}
            </p>
            <span className="rounded-full bg-accent px-2.5 py-1 text-xs font-semibold text-brand">
              {t('128 câu đã tạo')}
            </span>
          </div>

          <div className="mt-5 flex items-center gap-2.5 rounded-xl border border-border bg-card px-4 py-3 text-sm text-subtle">
            <Search className="size-4 shrink-0" />
            <span className="truncate">{t('Tìm theo Part, từ khóa hoặc chủ đề...')}</span>
          </div>

          <ul className="mt-4 space-y-3">
            {SAMPLE_QUESTIONS.map(({ badge, title, meta, tone }) => (
              <li
                key={badge}
                className="flex items-center gap-3.5 rounded-xl border border-border bg-card p-3.5"
              >
                <span
                  className={cn(
                    'flex size-10 shrink-0 items-center justify-center rounded-lg text-xs font-bold',
                    tone,
                  )}
                >
                  {badge}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold text-foreground">{t(title)}</p>
                  <p className="text-xs text-subtle">{t(meta)}</p>
                </div>
                <Check className="size-4 shrink-0 text-skill-listening" />
              </li>
            ))}
          </ul>
        </div>
      </div>
    </Section>
  );
}
