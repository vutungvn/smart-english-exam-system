import { Link } from 'react-router';
import { CircleAlert, ExternalLink, FilePlus2, Layers, Plus, Trash2, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DifficultyPill, StatusPill } from '@/features/question-bank/components/Pills';
import { groupPath, questionPath } from '@/features/question-bank/paths';
import {
  findPartRule,
  groupSize,
  groupSizeLabel,
  SKILL_META,
} from '@/features/question-bank/toeic';
import { cn } from '@/lib/utils';
import { quotaOf, sectionTitle } from '../exam-meta';
import type { ExamQuestionItem, ExamSectionItem, ScoringScale } from '@/api/generated';
import { t, useTranslation } from '@/i18n';

interface SectionPanelProps {
  section: ExamSectionItem;
  scale: ScoringScale;
  readOnly: boolean;
  /** Đang gửi thao tác lên server: tắt các nút để không bấm hai lần */
  busy?: boolean;
  onAddQuestions: () => void;
  onRemoveQuestion: (examQuestionId: string) => void;
  onRemoveSection: () => void;
}

interface Block {
  groupId: string | null;
  items: ExamQuestionItem[];
}

/** Gom các câu liền nhau cùng nhóm thành một khối (nhóm luôn được thêm như một khối) */
function toBlocks(items: ExamQuestionItem[]): Block[] {
  const blocks: Block[] = [];
  for (const item of items) {
    const groupId = item.question.groupId;
    const last = blocks.at(-1);
    if (groupId && last?.groupId === groupId) last.items.push(item);
    else blocks.push({ groupId, items: [item] });
  }
  return blocks;
}

function partHint(section: ExamSectionItem): string {
  const rule = findPartRule(section.skill, section.part);
  if (!rule) return '';
  const size = groupSize(section.skill, section.part);
  const kind =
    rule.type === 'SINGLE_CHOICE'
      ? t('{{optionCount}} phương án', { optionCount: rule.optionCount })
      : rule.type === 'SPOKEN_RESPONSE'
        ? t('trả lời nói')
        : t('trả lời viết');
  return rule.group === 'required'
    ? t('Nhóm câu · mỗi nhóm {{value}} · {{kind}}', {
        value: size ? groupSizeLabel(size) : t('nhiều câu'),
        kind,
      })
    : t('Câu đơn · {{kind}}', { kind });
}

export function SectionPanel({
  section,
  scale,
  readOnly,
  busy = false,
  onAddQuestions,
  onRemoveQuestion,
  onRemoveSection,
}: SectionPanelProps) {
  const { t } = useTranslation();
  const expected = quotaOf(scale, section.skill, section.part);
  const ok = expected === null || section.questionCount === expected;
  const grouped = findPartRule(section.skill, section.part)?.group === 'required';
  const blocks = toBlocks(section.questions);
  const size = groupSize(section.skill, section.part);
  let number = 0;

  return (
    <section className="surface-card p-4 sm:p-6">
      {/* Tiêu đề Part một hàng riêng (tên Part có thể dài); số câu, gợi ý và nút ở hàng dưới */}
      <h2 className="flex items-start gap-2 text-base leading-snug font-bold text-foreground">
        <span
          className={cn('mt-1.5 size-2.5 shrink-0 rounded-full', SKILL_META[section.skill].dot)}
        />
        <span className="min-w-0">
          {sectionTitle(section.skill, section.part)} – {section.name}
        </span>
      </h2>
      <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-3">
        <span
          className={cn(
            'rounded-full px-2.5 py-0.5 text-xs font-semibold tabular-nums',
            ok ? 'bg-success-soft/40 text-success' : 'bg-warning-soft text-on-warning-soft',
          )}
        >
          {expected === null
            ? t('{{questionCount}} câu', { questionCount: section.questionCount })
            : t('{{questionCount}}/{{expected}} câu', {
                questionCount: section.questionCount,
                expected,
              })}
        </span>
        <span className="text-sm text-muted-foreground">{partHint(section)}</span>
        {!readOnly && (
          <div className="flex w-full items-center gap-2 sm:ml-auto sm:w-auto">
            <Button
              type="button"
              disabled={busy}
              onClick={onAddQuestions}
              className="h-11 flex-1 rounded-xl px-4 font-semibold sm:flex-none"
            >
              <Plus />
              {grouped ? t('Thêm nhóm từ ngân hàng') : t('Thêm câu từ ngân hàng')}
            </Button>
            <Button
              type="button"
              variant="ghost"
              disabled={busy}
              aria-label={t('Xóa {{skill}}', { skill: sectionTitle(section.skill, section.part) })}
              title={t('Xóa Part')}
              onClick={onRemoveSection}
              className="size-10 rounded-xl text-subtle hover:bg-danger-soft hover:text-destructive"
            >
              <Trash2 />
            </Button>
          </div>
        )}
      </div>

      {blocks.length === 0 ? (
        <div className="mt-5 flex flex-col items-center rounded-2xl border border-dashed border-border px-6 py-12 text-center">
          <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-primary">
            <FilePlus2 className="size-6" />
          </span>
          <p className="mt-3 font-semibold text-foreground">{t('Part chưa có câu hỏi')}</p>
          <p className="mt-1 max-w-sm text-sm text-muted-foreground">
            {expected
              ? t('Đề chuẩn TOEIC cần {{expected}} câu cho Part này.', { expected })
              : t('Chọn câu từ ngân hàng câu hỏi.')}
          </p>
          {!readOnly && (
            <Button className="mt-4 h-11 rounded-xl px-4" onClick={onAddQuestions}>
              <Plus />
              {grouped ? t('Thêm nhóm đầu tiên') : t('Thêm câu đầu tiên')}
            </Button>
          )}
        </div>
      ) : (
        <ol className="mt-5 space-y-3">
          {blocks.map((block) => {
            if (!block.groupId) {
              const item = block.items[0];
              return (
                <QuestionRow
                  key={item.id}
                  item={item}
                  number={++number}
                  readOnly={readOnly}
                  busy={busy}
                  onRemove={() => onRemoveQuestion(item.id)}
                />
              );
            }
            const count = block.items.length;
            const badSize = size && (count < size.min || count > size.max);
            return (
              <li
                key={block.groupId}
                className="rounded-2xl border border-border bg-surface-low p-3 sm:p-4"
              >
                <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                  <span className="flex min-w-0 flex-1 items-center gap-2 text-sm font-semibold text-foreground">
                    <Layers className="size-4 shrink-0 text-primary" />
                    <span className="truncate">
                      {t('Nhóm · {{name}}', { name: block.items[0].question.topic.name })}
                    </span>
                    <span className="shrink-0 font-normal text-subtle">
                      {t('· {{total}} câu', { total: count })}
                    </span>
                  </span>
                  {size && badSize && (
                    <span className="inline-flex items-center gap-1 rounded-full bg-warning-soft px-2 py-0.5 text-xs font-semibold text-on-warning-soft">
                      <CircleAlert className="size-3.5" />
                      {t('Chuẩn {{size}}', { size: groupSizeLabel(size) })}
                    </span>
                  )}
                  <Link
                    to={groupPath(block.groupId)}
                    className="text-xs font-semibold text-primary hover:text-brand"
                  >
                    {t('Xem nhóm')}
                  </Link>
                  {!readOnly && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onRemoveQuestion(block.items[0].id)}
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-muted-foreground hover:bg-danger-soft hover:text-destructive disabled:opacity-50"
                    >
                      <X className="size-3.5" />
                      {t('Gỡ nhóm')}
                    </button>
                  )}
                </div>
                <ol className="mt-3 space-y-2">
                  {block.items.map((item) => (
                    <QuestionRow key={item.id} item={item} number={++number} readOnly compact />
                  ))}
                </ol>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}

function QuestionRow({
  item,
  number,
  readOnly,
  busy = false,
  compact = false,
  onRemove,
}: {
  item: ExamQuestionItem;
  number: number;
  readOnly: boolean;
  busy?: boolean;
  compact?: boolean;
  onRemove?: () => void;
}) {
  const { t } = useTranslation();
  const { question } = item;
  const inactive = question.status !== 'ACTIVE';

  return (
    <li
      className={cn(
        'flex items-start gap-3 rounded-2xl border bg-card transition-colors',
        compact ? 'p-3' : 'p-3 sm:p-4',
        inactive ? 'border-destructive/40 border-l-4' : 'border-border',
      )}
    >
      <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-accent text-xs font-bold text-brand tabular-nums">
        {number}
      </span>
      <div className="min-w-0 flex-1">
        <p className="line-clamp-2 text-sm font-medium wrap-break-word whitespace-pre-line text-foreground">
          {question.content}
        </p>
        <div className="mt-2 flex flex-wrap items-center gap-2 text-xs">
          <DifficultyPill difficulty={question.difficulty} />
          <StatusPill status={question.status} />
          <span className="text-subtle">#{question.topic.name}</span>
        </div>
        {inactive && (
          <p className="mt-2 flex items-center gap-1 text-xs font-semibold text-destructive">
            <CircleAlert className="size-3.5" />
            {t('Chưa ở trạng thái Đang dùng, cần đổi trước khi xuất bản')}
          </p>
        )}
      </div>
      <div className="flex shrink-0 items-center gap-0.5">
        <Link
          to={questionPath(question.id)}
          aria-label={t('Mở câu {{number}}', { number })}
          title={t('Mở câu hỏi')}
          className="rounded-lg p-2 text-subtle transition-colors hover:bg-accent hover:text-brand"
        >
          <ExternalLink className="size-4" />
        </Link>
        {!readOnly && onRemove && (
          <button
            type="button"
            aria-label={t('Gỡ câu {{number}} khỏi đề', { number })}
            title={t('Gỡ khỏi đề')}
            disabled={busy}
            onClick={onRemove}
            className="rounded-lg p-2 text-subtle transition-colors hover:bg-danger-soft hover:text-destructive disabled:opacity-50"
          >
            <X className="size-4" />
          </button>
        )}
      </div>
    </li>
  );
}
