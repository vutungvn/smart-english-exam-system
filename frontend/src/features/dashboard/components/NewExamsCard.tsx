import { Link } from 'react-router';
import { ArrowRight, ChevronRight, FileText } from 'lucide-react';
import { toApiError } from '@/api/errors';
import { useListPublishedExamsQuery, type ExamCatalogItem } from '@/api/generated';
import { attemptPath, practiceExamPath, PRACTICE_PATH } from '@/features/practice/practice-meta';
import { ButtonLink } from '@/components/ButtonLink';
import { examCover } from '@/features/practice/exam-cover';
import { cn } from '@/lib/utils';
import { msg, useTranslation, type Msg } from '@/i18n';
import { localDateTimeFormat } from '@/i18n/format';

const NEW_EXAM_LIMIT = 3;

const SCALE_TAGS: Record<ExamCatalogItem['scoringScale'], Msg> = {
  TOEIC_990: msg('TOEIC LR'),
  TOEIC_SW: msg('TOEIC SW'),
  PERCENT: msg('Luyện tập'),
};

const dateFormat = localDateTimeFormat({
  day: '2-digit',
  month: '2-digit',
  year: 'numeric',
  timeZone: 'Asia/Ho_Chi_Minh',
});

/**
 * Trang chủ học viên: 3 đề vừa xuất bản (danh sách đề công khai đã xếp mới nhất trước), thay cho
 * khối "Khóa học đang học" vì hệ thống không làm chức năng khóa học
 */
export function NewExamsCard() {
  const { t } = useTranslation();
  const { data, error, isLoading, refetch } = useListPublishedExamsQuery({
    page: 1,
    limit: NEW_EXAM_LIMIT,
  });
  const exams = data?.data ?? [];

  return (
    <section>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-xl font-bold text-foreground">{t('Đề thi mới')}</h2>
          <p className="mt-0.5 text-sm text-muted-foreground max-sm:hidden">
            {t('Đề vừa được giáo viên xuất bản, luyện ngay khi còn mới')}
          </p>
        </div>
        <Link
          to={PRACTICE_PATH}
          className="inline-flex items-center gap-1 text-sm font-semibold whitespace-nowrap text-primary hover:text-brand"
        >
          {t('Xem tất cả')}
          <ArrowRight className="size-4" />
        </Link>
      </div>

      {isLoading ? (
        <ul aria-hidden className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4 xl:gap-6">
          {Array.from({ length: NEW_EXAM_LIMIT }, (_, index) => (
            <li key={index} className="h-24 animate-pulse surface-card md:h-64" />
          ))}
        </ul>
      ) : error && !data ? (
        <div className="surface-card mt-4 flex flex-col items-center gap-3 px-6 py-10 text-center text-sm text-muted-foreground">
          {toApiError(error).message}
          <button
            type="button"
            onClick={() => void refetch()}
            className="font-semibold text-primary hover:text-brand"
          >
            {t('Thử lại')}
          </button>
        </div>
      ) : exams.length === 0 ? (
        <div className="surface-card mt-4 flex flex-col items-center gap-2 px-6 py-10 text-center">
          <FileText className="size-8 text-subtle" />
          <p className="font-semibold text-foreground">{t('Chưa có đề thi nào được xuất bản')}</p>
          <p className="text-sm text-muted-foreground">
            {t('Giáo viên xuất bản đề mới thì đề sẽ hiện ở đây.')}
          </p>
        </div>
      ) : (
        <ul className="mt-4 grid grid-cols-1 gap-3 md:grid-cols-3 md:gap-4 xl:gap-6">
          {exams.map((exam) => (
            <NewExamTile key={exam.id} exam={exam} />
          ))}
        </ul>
      )}
    </section>
  );
}

/** Màn hẹp: hàng ngang gọn, bấm cả thẻ để mở đề; từ md: thẻ dọc có bìa màu và nút */
function NewExamTile({ exam }: { exam: ExamCatalogItem }) {
  const { t } = useTranslation();
  const cover = examCover(exam);
  const Icon = cover.icon;

  return (
    <li className="surface-card relative flex items-center gap-3.5 overflow-hidden p-4 transition-shadow hover:shadow-card-hover md:flex-col md:items-stretch md:gap-0 md:p-0">
      <div
        className={cn(
          'relative flex size-16 shrink-0 items-center justify-center overflow-hidden rounded-2xl md:h-28 md:w-full md:items-start md:justify-start md:rounded-none md:p-5',
          cover.className,
        )}
      >
        <span className="hidden rounded-full bg-card px-2.5 py-0.5 text-xs font-semibold text-foreground md:block">
          {t(SCALE_TAGS[exam.scoringScale])}
        </span>
        <Icon
          aria-hidden
          className="size-7 md:absolute md:-right-3 md:-bottom-4 md:size-24 md:opacity-25"
        />
      </div>

      <div className="flex min-w-0 flex-1 flex-col md:p-5">
        <Link
          to={practiceExamPath(exam.id)}
          className="line-clamp-2 font-semibold text-foreground after:absolute after:inset-0 hover:text-brand md:text-lg md:after:hidden"
        >
          {exam.title}
        </Link>
        <p className="mt-1 text-sm text-muted-foreground tabular-nums">
          {t('{{questionCount}} câu · {{durationMinutes}} phút', {
            questionCount: exam.questionCount,
            durationMinutes: exam.durationMinutes,
          })}
        </p>
        {exam.publishedAt && (
          <p className="mt-0.5 text-xs text-subtle max-md:hidden">
            {t('Xuất bản {{value}}', { value: dateFormat.format(new Date(exam.publishedAt)) })}
          </p>
        )}

        <div className="mt-auto pt-4 max-md:hidden">
          <ButtonLink
            to={exam.inProgress ? attemptPath(exam.inProgress.id) : practiceExamPath(exam.id)}
            variant="secondary"
          >
            {exam.inProgress ? t('Làm tiếp') : t('Vào luyện đề')}
          </ButtonLink>
        </div>
      </div>
      <ChevronRight aria-hidden className="size-5 shrink-0 text-subtle md:hidden" />
    </li>
  );
}
