import { FileUp, Plus, Rocket } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  useGetTeacherOverviewQuery,
  useRefreshTeacherDashboardMutation,
  type TeacherDashboardOverview,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { DashboardToolbar } from '@/features/admin/components/DashboardToolbar';
import { StatCardSkeleton } from '@/features/admin/components/StatCard';
import { useDashboardFilters } from '@/features/admin/hooks/use-dashboard-filters';
import { PERMISSION, useCan } from '@/features/auth/permissions';
import { EXAM_LIST_PATH } from '@/features/exams/paths';
import { useAppSelector } from '@/hooks/hooks';
import { cn } from '@/lib/utils';
import { selectCurrentUser } from '@/store/slice/auth-slice';
import { BankCoverageCard } from '../components/BankCoverageCard';
import { ExamStatCards } from '../components/ExamStatCards';
import { MostWrongCard } from '../components/MostWrongCard';
import { SkillResultsCard } from '../components/SkillResultsCard';
import { TodoSection } from '../components/TodoSection';
import { useTranslation } from '@/i18n';

/**
 * Trang chủ giáo viên `/teacher`: việc cần làm, số liệu đề của mình, kết quả học viên, câu hay sai,
 * độ phủ ngân hàng. Khối thiếu quyền xem thì server trả null và trang ẩn đi.
 * GET /teacher/dashboard/overview; POST /teacher/dashboard/refresh
 */
export function TeacherOverviewPage() {
  const { t } = useTranslation();
  const user = useAppSelector(selectCurrentUser);
  const { range, setRange, arg } = useDashboardFilters();
  // Vừa xuất bản đề, chấm bài rồi quay lại thì phải thấy số mới (server đã có cache cho phần nặng)
  const { data, error, isLoading, isFetching, refetch } = useGetTeacherOverviewQuery(arg, {
    refetchOnMountOrArgChange: true,
  });
  const [refresh, refreshState] = useRefreshTeacherDashboardMutation();
  const overview = data?.data;

  return (
    <div className="space-y-6">
      <title>{t('Tổng quan giáo viên – Smart English Exam')}</title>
      <header className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div className="min-w-0">
          <h1 className="text-2xl font-bold text-foreground sm:text-3xl">{t('Tổng quan')}</h1>
          <p className="mt-1.5 text-muted-foreground">
            {t('Xin chào, {{fullName}}. Đây là tình hình các đề thi của bạn.', {
              fullName: user?.fullName ?? t('giáo viên'),
            })}
          </p>
        </div>
        <DashboardToolbar
          range={range}
          onRangeChange={setRange}
          generatedAt={overview?.generatedAt}
          onRefresh={() => void refresh()}
          refreshing={refreshState.isLoading}
          refreshError={refreshState.error}
        />
      </header>

      {isLoading ? (
        <OverviewSkeleton />
      ) : overview ? (
        // Đổi kỳ, làm mới: giữ số cũ và làm mờ trong lúc tải, không nháy khung chờ
        <div
          aria-busy={isFetching}
          className={cn('space-y-6 transition-opacity', isFetching && 'opacity-60')}
        >
          {error && (
            <p role="alert" className="text-sm text-destructive">
              {t('Không tải được số liệu mới: {{message}}', { message: toApiError(error).message })}
            </p>
          )}
          <OverviewContent overview={overview} />
        </div>
      ) : (
        <section
          role="alert"
          className="flex flex-col items-center gap-3 surface-card px-6 py-12 text-center"
        >
          <p className="font-semibold text-foreground">{t('Không tải được số liệu tổng quan')}</p>
          <p className="text-sm text-muted-foreground">{toApiError(error).message}</p>
          <button
            type="button"
            onClick={() => void refetch()}
            className="text-sm font-semibold text-primary hover:text-brand"
          >
            {t('Thử lại')}
          </button>
        </section>
      )}
    </div>
  );
}

function OverviewContent({ overview }: { overview: TeacherDashboardOverview }) {
  const { t } = useTranslation();
  const { exam, question, grading } = overview;
  if (!exam && !question && !grading) {
    return (
      <section className="surface-card px-6 py-12 text-center text-muted-foreground">
        {t(
          'Tài khoản của bạn chưa được cấp quyền xem đề thi, câu hỏi hay bài cần chấm. Hãy liên hệ quản trị viên.',
        )}
      </section>
    );
  }
  const noExam = exam && exam.exams.published + exam.exams.draft + exam.exams.unpublished === 0;

  return (
    <>
      <TodoSection overview={overview} />
      {noExam ? <GettingStarted /> : exam && <ExamStatCards exam={exam} />}
      {!noExam && (exam || question) && (
        <div className={cn('grid grid-cols-1 gap-6', exam && question && 'xl:grid-cols-2')}>
          {exam && <SkillResultsCard skills={exam.skills} />}
          {question && <MostWrongCard questions={question.mostWrong} />}
        </div>
      )}
      {question && <BankCoverageCard bank={question.bank} />}
    </>
  );
}

/** Giáo viên chưa có đề nào: chỉ việc đầu tiên cần làm thay cho các thẻ toàn số 0 */
function GettingStarted() {
  const { t } = useTranslation();
  const can = useCan();
  return (
    <section className="flex flex-col items-center gap-4 surface-card px-6 py-10 text-center">
      <span className="flex size-14 items-center justify-center rounded-2xl bg-accent text-primary">
        <Rocket className="size-7" />
      </span>
      <div>
        <h2 className="text-lg font-bold text-foreground">{t('Bạn chưa có đề thi nào')}</h2>
        <p className="mt-1 max-w-md text-sm text-muted-foreground">
          {t(
            'Tạo đề từ ngân hàng câu hỏi có sẵn, hoặc nhập câu hỏi của bạn trước. Khi học viên làm bài, kết quả sẽ hiện ở đây.',
          )}
        </p>
      </div>
      <div className="flex w-full flex-col justify-center gap-3 sm:flex-row">
        {can(PERMISSION.EXAM_CREATE) && (
          <ButtonLink to={EXAM_LIST_PATH} className="gap-2 px-5 sm:w-auto">
            <Plus className="size-4" />
            {t('Tạo đề')}
          </ButtonLink>
        )}
        {can(PERMISSION.QUESTION_CREATE) && (
          <ButtonLink to="/teacher/import" variant="secondary" className="gap-2 px-5 sm:w-auto">
            <FileUp className="size-4" />
            {t('Nhập câu hỏi')}
          </ButtonLink>
        )}
      </div>
    </section>
  );
}

function OverviewSkeleton() {
  return (
    <div aria-hidden className="space-y-6">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <StatCardSkeleton key={index} />
        ))}
      </div>
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        <div className="h-80 animate-pulse surface-card" />
        <div className="h-80 animate-pulse surface-card" />
      </div>
    </div>
  );
}
