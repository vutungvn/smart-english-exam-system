import { useId, useState, type KeyboardEvent } from 'react';
import { useNavigate } from 'react-router';
import { CornerDownLeft, Search, type LucideIcon } from 'lucide-react';
import { useCan, type PermissionCode } from '@/features/auth/permissions';
import { cn } from '@/lib/utils';
import { useTranslation, type Msg } from '@/i18n';

/** Một nơi có thể tìm: chọn thì mở trang danh sách `to` với từ khóa điền sẵn (?q=...) */
export interface SearchTarget {
  to: string;
  /** Tên ngắn ghép vào placeholder: "Tìm câu hỏi, đề thi…" */
  noun: Msg;
  label: Msg;
  /** Tìm theo trường nào */
  hint: Msg;
  icon: LucideIcon;
  permission?: PermissionCode;
}

// API của khu vực quản trị giới hạn từ khóa 100 ký tự, các API còn lại 200
const MAX_LENGTH = 100;

/**
 * Ô tìm nhanh ở thanh trên: gõ từ khóa rồi chọn nơi tìm (Enter = mục đang sáng, mặc định mục đầu).
 * Không tự gọi API, kết quả do trang danh sách hiển thị
 */
export function TopbarSearch({ targets }: { targets: SearchTarget[] }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const can = useCan();
  const listId = useId();
  const [text, setText] = useState('');
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);

  const allowed = targets.filter((target) => !target.permission || can(target.permission));
  if (allowed.length === 0) return null;

  const q = text.trim();
  const expanded = open && q !== '';
  const label = t('Tìm {{value}}', { value: allowed.map((target) => t(target.noun)).join(', ') });
  const optionId = (index: number) => `${listId}-${index}`;

  const search = (target: SearchTarget) => {
    void navigate({ pathname: target.to, search: `?${new URLSearchParams({ q }).toString()}` });
    // Từ khóa đã nằm trong ô tìm kiếm của trang danh sách
    setText('');
    setOpen(false);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
    // Enter khi bộ gõ đang ghép chữ là để chốt chữ, chưa phải tìm
    if (event.nativeEvent.isComposing || q === '') return;

    if (event.key === 'Enter') {
      event.preventDefault();
      search(allowed[expanded ? active : 0]);
    } else if (event.key === 'Escape' && expanded) {
      event.preventDefault(); // đóng menu, giữ lại chữ đang gõ
      setOpen(false);
    } else if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (!expanded) {
        setActive(0);
        setOpen(true);
        return;
      }
      const step = event.key === 'ArrowDown' ? 1 : -1;
      setActive((active + step + allowed.length) % allowed.length);
    }
  };

  return (
    <div role="search" className="relative hidden max-w-96 flex-1 sm:block">
      <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-subtle" />
      <input
        type="search"
        role="combobox"
        aria-label={label}
        aria-autocomplete="list"
        aria-expanded={expanded}
        aria-controls={expanded ? listId : undefined}
        aria-activedescendant={expanded ? optionId(active) : undefined}
        autoComplete="off"
        value={text}
        maxLength={MAX_LENGTH}
        placeholder={`${label}…`}
        onChange={(event) => {
          setText(event.target.value);
          setActive(0);
          setOpen(true);
        }}
        onFocus={() => {
          setActive(0);
          setOpen(true);
        }}
        onBlur={() => setOpen(false)}
        onKeyDown={onKeyDown}
        className="h-11 w-full rounded-xl bg-surface-low pr-4 pl-10 text-sm outline-none placeholder:text-muted-foreground focus-visible:ring-2 focus-visible:ring-primary lg:bg-card lg:shadow-card"
      />

      {expanded && (
        <ul
          id={listId}
          role="listbox"
          aria-label={t('Chọn nơi tìm')}
          className="absolute top-full right-0 left-0 z-50 mt-2 rounded-2xl border border-border bg-card p-2 shadow-xl shadow-navy/10"
        >
          {allowed.map((target, index) => (
            <li
              key={target.to}
              id={optionId(index)}
              role="option"
              aria-selected={index === active}
              // Giữ focus ở ô nhập, nếu không blur đóng menu trước khi click kịp chạy
              onMouseDown={(event) => event.preventDefault()}
              onMouseEnter={() => setActive(index)}
              onClick={() => search(target)}
              className={cn(
                'flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 text-sm text-foreground select-none',
                index === active && 'bg-accent text-brand',
              )}
            >
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-background text-muted-foreground">
                <target.icon className="size-4" />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">
                  {t('Tìm “{{q}}” trong {{label}}', { q, label: t(target.label) })}
                </span>
                <span className="block truncate text-xs text-subtle">{t(target.hint)}</span>
              </span>
              {index === active && <CornerDownLeft className="size-4 shrink-0 text-subtle" />}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
