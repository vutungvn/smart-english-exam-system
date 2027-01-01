import { useParams } from 'react-router';
import { ArrowLeft, Clock, EyeOff, FileQuestion, Mic, PenLine } from 'lucide-react';
import { toApiError } from '@/api/errors';
import {
  usePreviewExamQuery,
  type PaperBlock,
  type PaperQuestion,
  type PaperSection,
  type Skill,
} from '@/api/generated';
import { ButtonLink } from '@/components/ButtonLink';
import { PageHeader } from '@/components/PageHeader';
import { QuestionMedia } from '@/components/QuestionMedia';
import { blankNumbers, isTextCompletion } from '@/features/question-bank/blanks';
import { BlankDirection, PassageView } from '@/features/question-bank/components/GroupContent';
import { EmptyState, ErrorState } from '@/features/question-bank/components/ListStates';
import { SkillPill } from '@/features/question-bank/components/Pills';
import { LISTENING_PART_2_DIRECTION, findPartRule } from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { ExamTypePill } from '../components/ExamPills';
import { sectionTitle } from '../exam-meta';
import { EXAM_LIST_PATH, examPath } from '../paths';
import { t, useTranslation } from '@/i18n';

/**
 * `/teacher/exams/:id/preview`: đề đúng như học viên nhận (API không trả đáp án, câu trả lời mẫu,
 * giải thích, lời thoại). Chưa có đồng hồ và lưu bài: phần làm bài thật ở Giai đoạn 2.
 */
export function ExamPreviewPage() {
  const { t } = useTranslation();
  const { id = '' } = useParams();
  const { data, error, isLoading, refetch } = usePreviewExamQuery(id);

  if (isLoading) {
    return (
      <div aria-busy className="space-y-6">
        <div className="h-8 w-72 animate-pulse rounded bg-border/60" />
        <div className="h-96 animate-pulse surface-card" />
      </div>
    );
  }
  if (!data) {
    const apiError = toApiError(error);
    return (
      <div className="surface-card">
        {apiError.code === 'EXAM_NOT_FOUND' ? (
          <EmptyState
            icon={FileQuestion}
            title={t('Không tìm thấy đề thi')}
            description={t('Đề không tồn tại hoặc đã bị xóa.')}
          >
            <ButtonLink to={EXAM_LIST_PATH} className="h-11 w-auto px-5">
              {t('Về danh sách đề')}
            </ButtonLink>
          </EmptyState>
        ) : (
          <ErrorState message={apiError.message} onRetry={() => void refetch()} />
        )}
      </div>
    );
  }

  const paper = data.data;
  return (
    <div className="space-y-6">
      <title>{t('Xem trước: {{title}} – Smart English Exam', { title: paper.title })}</title>
      <PageHeader
        breadcrumbs={[
          { label: t('Đề thi'), to: EXAM_LIST_PATH },
          { label: paper.title, to: examPath(paper.id) },
          { label: t('Xem trước') },
        ]}
        title={paper.title}
        description={
          <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-2 text-sm text-muted-foreground">
            <ExamTypePill scale={paper.scoringScale} />
            <span className="inline-flex items-center gap-1">
              <Clock className="size-4 text-subtle" />
              {t('{{durationMinutes}} phút', { durationMinutes: paper.durationMinutes })}
            </span>
            <span>{t('{{totalQuestions}} câu', { totalQuestions: paper.totalQuestions })}</span>
          </span>
        }
        actions={
          <ButtonLink
            to={examPath(paper.id)}
            variant="secondary"
            className="h-11 w-auto bg-card px-4 ring-1 ring-border"
          >
            <ArrowLeft />
            {t('Về màn soạn đề')}
          </ButtonLink>
        }
      />

      <p className="flex items-start gap-2.5 rounded-2xl border border-primary/20 bg-accent px-4 py-3 text-sm text-foreground">
        <EyeOff className="mt-0.5 size-4 shrink-0 text-primary" />
        {t(
          'Chế độ xem trước: đề hiện đúng như học viên nhận, không có đáp án, câu trả lời mẫu và lời thoại. Không tính giờ, không lưu bài làm.',
        )}
      </p>

      {paper.sections.length === 0 || paper.totalQuestions === 0 ? (
        <div className="surface-card">
          <EmptyState
            icon={FileQuestion}
            title={t('Đề chưa có câu hỏi')}
            description={t('Thêm Part và câu hỏi ở màn soạn đề rồi xem trước lại.')}
          >
            <ButtonLink to={examPath(paper.id)} className="h-11 w-auto px-5">
              {t('Về màn soạn đề')}
            </ButtonLink>
          </EmptyState>
        </div>
      ) : (
        <>
          {/* Nhảy nhanh tới từng Part; màn hẹp cuộn ngang */}
          <nav aria-label={t('Các Part')} className="-mx-4 overflow-x-auto px-4 sm:mx-0 sm:px-0">
            <ul className="flex w-max gap-2 sm:w-auto sm:flex-wrap">
              {paper.sections.map((section) => (
                <li key={section.id}>
                  <a
                    href={`#part-${section.id}`}
                    className="flex items-center gap-2 rounded-full border border-border bg-card px-3 py-1.5 text-sm font-medium whitespace-nowrap text-foreground transition-colors hover:border-primary hover:text-brand"
                  >
                    {section.skill.charAt(0)}
                    {section.part}
                    <span className="text-xs text-subtle">{range(section)}</span>
                  </a>
                </li>
              ))}
            </ul>
          </nav>

          {paper.sections.map((section) => (
            <SectionPaper key={section.id} section={section} />
          ))}
        </>
      )}
    </div>
  );
}

function range(section: PaperSection): string {
  const numbers = section.blocks.flatMap((block) => block.questions.map((q) => q.number));
  if (numbers.length === 0) return t('chưa có câu');
  const first = numbers[0];
  const last = numbers[numbers.length - 1];
  return first === last
    ? t('Câu {{first}}', { first })
    : t('Câu {{first}}–{{last}}', { first, last });
}

function SectionPaper({ section }: { section: PaperSection }) {
  const { t } = useTranslation();
  return (
    <section id={`part-${section.id}`} className="scroll-mt-24 surface-card p-4 sm:p-6">
      <header className="flex flex-wrap items-center gap-2 border-b border-border pb-4">
        <SkillPill skill={section.skill} />
        <h2 className="font-bold text-foreground">
          {sectionTitle(section.skill, section.part)} – {section.name}
        </h2>
        <span className="ml-auto text-sm text-subtle">{range(section)}</span>
      </header>
      {section.blocks.length === 0 ? (
        <p className="pt-4 text-sm text-subtle italic">{t('Part chưa có câu hỏi')}</p>
      ) : (
        <div className="divide-y divide-border">
          {section.blocks.map((block, index) => (
            <BlockPaper
              key={block.group?.id ?? block.questions[0]?.examQuestionId ?? index}
              block={block}
              skill={section.skill}
              part={section.part}
            />
          ))}
        </div>
      )}
    </section>
  );
}

function MediaSlot({ kind, url }: { kind: 'audio' | 'image'; url: string | null }) {
  const { t } = useTranslation();
  return (
    <QuestionMedia
      kind={kind}
      url={url}
      emptyHint={kind === 'audio' ? t('Chưa có tệp âm thanh') : t('Chưa có hình ảnh')}
      openable={false}
    />
  );
}

function BlockPaper({ block, skill, part }: { block: PaperBlock; skill: Skill; part: number }) {
  const { t } = useTranslation();
  const rule = findPartRule(skill, part);
  const group = block.group;
  const first = block.questions[0]?.number;
  const last = block.questions[block.questions.length - 1]?.number;
  // Part 6: đổi [n] trong đoạn văn và câu hỏi sang số câu của đề
  const blanks = group && isTextCompletion(skill, part) ? blankNumbers(block.questions) : undefined;

  return (
    <div className="py-5">
      {group && (
        <div className="mb-4 space-y-3 rounded-2xl bg-surface-low p-4">
          <p className="text-xs font-semibold tracking-wider text-subtle uppercase">
            {t('{{value}} dùng chung nội dung sau', {
              value:
                first === last
                  ? t('Câu {{first}}', { first })
                  : t('Câu {{first}}–{{last}}', { first, last }),
            })}
          </p>
          {skill === 'LISTENING' && <MediaSlot kind="audio" url={group.audioUrl} />}
          {group.imageUrl && <MediaSlot kind="image" url={group.imageUrl} />}
          {group.passage && <PassageView text={group.passage} blanks={blanks} />}
        </div>
      )}
      <ol className="space-y-5">
        {block.questions.map((question) => (
          <QuestionPaper
            key={question.examQuestionId}
            question={question}
            blanks={blanks}
            media={rule?.media}
            skill={skill}
            part={part}
          />
        ))}
      </ol>
    </div>
  );
}

function QuestionPaper({
  question,
  blanks,
  media,
  skill,
  part,
}: {
  question: PaperQuestion;
  /** Reading Part 6: thứ tự chỗ trống → số câu của đề */
  blanks?: Map<number, number>;
  media?: string;
  skill: Skill;
  part: number;
}) {
  const { t } = useTranslation();
  // Listening Part 1, 2: học viên chỉ nghe, đề không in nội dung phương án (Ke_hoach_soan_cau_hoi)
  const hideOptionText = skill === 'LISTENING' && part <= 2;
  // Part 2: câu hỏi cũng chỉ đọc qua audio, hiện câu hướng dẫn như màn làm bài (QuestionCard)
  const hideContent = skill === 'LISTENING' && part === 2;
  const needAudio = media === 'audio' || media === 'audio+image';
  const needImage = media === 'image' || media === 'audio+image';

  return (
    <li className="flex gap-3">
      <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-primary text-sm font-bold text-white tabular-nums">
        {question.number}
      </span>
      <div className="min-w-0 flex-1 space-y-3">
        {(needAudio || needImage) && (
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            {needImage && <MediaSlot kind="image" url={question.imageUrl} />}
            {needAudio && <MediaSlot kind="audio" url={question.audioUrl} />}
          </div>
        )}
        <p className="pt-1 text-sm leading-relaxed font-medium wrap-break-word whitespace-pre-line text-foreground">
          {hideContent ? (
            LISTENING_PART_2_DIRECTION
          ) : blanks ? (
            <BlankDirection content={question.content} blanks={blanks} />
          ) : (
            question.content
          )}
        </p>

        {question.options.length > 0 && (
          <ul className="grid gap-2">
            {question.options.map((option) => (
              <li
                key={option.id}
                className="flex items-start gap-3 rounded-xl border border-border px-3 py-2.5 text-sm"
              >
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full border border-navy-muted text-xs font-bold text-muted-foreground">
                  {option.label}
                </span>
                <span className={cn('min-w-0 pt-0.5', hideOptionText && 'text-subtle italic')}>
                  {hideOptionText ? t('Phương án được đọc trong bài nghe') : option.content}
                </span>
              </li>
            ))}
          </ul>
        )}

        {question.type === 'SPOKEN_RESPONSE' && (
          <div className="flex flex-wrap items-center gap-3 rounded-xl border border-border bg-surface-low px-3 py-3 text-sm text-muted-foreground">
            <span className="flex size-9 items-center justify-center rounded-full bg-skill-speaking/12 text-skill-speaking-ink">
              <Mic className="size-4" />
            </span>
            <span>
              {t('Chuẩn bị')}{' '}
              <b>{t('{{prepSeconds}} giây', { prepSeconds: question.prepSeconds ?? 0 })}</b>{' '}
              {t('· Trả lời')}{' '}
              <b>
                {t('{{responseSeconds}} giây', { responseSeconds: question.responseSeconds ?? 0 })}
              </b>
            </span>
            <span className="ml-auto text-xs text-subtle">{t('Học viên ghi âm khi làm bài')}</span>
          </div>
        )}

        {question.type === 'WRITTEN_RESPONSE' && (
          <div className="rounded-xl border border-border bg-surface-low px-3 py-3">
            <div className="flex h-24 items-start gap-2 text-sm text-subtle">
              <PenLine className="mt-0.5 size-4" />
              {t('Học viên viết câu trả lời ở đây')}
            </div>
            <p className="text-right text-xs text-subtle">{t('0 từ')}</p>
          </div>
        )}
      </div>
    </li>
  );
}
