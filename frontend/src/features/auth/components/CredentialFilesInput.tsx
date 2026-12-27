import { useRef, useState, type DragEvent } from 'react';
import { FileImage, FileText, Paperclip, X } from 'lucide-react';
import { formatFileSize } from '@/features/profile/avatar';
import { cn } from '@/lib/utils';
import {
  addCredentialFiles,
  CREDENTIAL_ACCEPT,
  CREDENTIAL_HINT,
  CREDENTIAL_LIMITS,
} from '../credential-files';
import { translateMessage, useTranslation } from '@/i18n';

interface CredentialFilesInputProps {
  id: string;
  value: File[];
  onChange: (files: File[]) => void;
  /** Lỗi khi chọn tệp (sai loại, quá lớn, quá số tệp); null khi lần chọn này không có lỗi */
  onPickError: (message: string | null) => void;
  invalid?: boolean;
  disabled?: boolean;
  /** Số tệp mới chọn được; gửi lại hồ sơ thì trừ đi số tệp cũ giữ lại */
  maxFiles?: number;
}

/** Chọn tối đa 3 tệp minh chứng (bấm chọn hoặc kéo thả), xóa được từng tệp trước khi gửi */
export function CredentialFilesInput({
  id,
  value,
  onChange,
  onPickError,
  invalid,
  disabled,
  maxFiles = CREDENTIAL_LIMITS.maxFiles,
}: CredentialFilesInputProps) {
  const { t } = useTranslation();
  const inputRef = useRef<HTMLInputElement>(null);
  const [dragging, setDragging] = useState(false);
  const full = value.length >= maxFiles;

  const pick = (picked: File[]) => {
    if (picked.length === 0) return;
    const { files, error } = addCredentialFiles(value, picked, maxFiles);
    onChange(files);
    onPickError(error);
  };

  const onDrop = (event: DragEvent) => {
    event.preventDefault();
    setDragging(false);
    if (!disabled) pick([...event.dataTransfer.files]);
  };

  return (
    <div className="flex flex-col gap-2">
      <input
        ref={inputRef}
        id={id}
        type="file"
        multiple
        accept={CREDENTIAL_ACCEPT}
        className="sr-only"
        disabled={disabled || full}
        onChange={(event) => {
          pick([...(event.target.files ?? [])]);
          event.target.value = ''; // chọn lại đúng tệp vừa xóa vẫn kích hoạt onChange
        }}
      />

      {!full && (
        <button
          type="button"
          disabled={disabled}
          aria-invalid={invalid}
          onClick={() => inputRef.current?.click()}
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={onDrop}
          className={cn(
            'flex items-center gap-3 rounded-xl border border-dashed px-3.5 py-3 text-left transition-colors',
            'focus-visible:border-primary focus-visible:ring-3 focus-visible:ring-primary/20 focus-visible:outline-none',
            'disabled:cursor-not-allowed disabled:opacity-50',
            dragging
              ? 'border-primary bg-accent'
              : 'border-navy-muted bg-surface-low hover:border-primary/60 hover:bg-accent/50',
            invalid && 'border-destructive',
          )}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-card text-primary shadow-xs">
            <Paperclip className="size-4" />
          </span>
          <span className="min-w-0">
            <span className="block text-sm font-semibold text-foreground">
              {t('Chọn hoặc kéo thả tệp vào đây')}
            </span>
            <span className="block text-[11px] text-muted-foreground">
              {translateMessage(CREDENTIAL_HINT)}
            </span>
          </span>
        </button>
      )}

      {value.length > 0 && (
        <ul className="flex flex-col gap-1.5" aria-label={t('Tệp minh chứng đã chọn')}>
          {value.map((file, index) => {
            const Icon = file.type.startsWith('image/') ? FileImage : FileText;
            return (
              <li
                key={`${file.name}-${file.size}`}
                className="flex items-center gap-2.5 rounded-lg border border-primary/15 bg-accent/50 px-3 py-2"
              >
                <Icon className="size-4 shrink-0 text-primary" />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-xs font-semibold text-foreground">
                    {file.name}
                  </span>
                  <span className="block text-[11px] text-muted-foreground">
                    {formatFileSize(file.size)}
                  </span>
                </span>
                <button
                  type="button"
                  disabled={disabled}
                  onClick={() => {
                    onChange(value.filter((_, i) => i !== index));
                    onPickError(null);
                  }}
                  aria-label={t('Bỏ tệp {{name}}', { name: file.name })}
                  className="rounded-md p-1 text-subtle hover:bg-card hover:text-foreground disabled:opacity-40"
                >
                  <X className="size-4" />
                </button>
              </li>
            );
          })}
        </ul>
      )}

      {full && (
        <p className="text-[11px] text-muted-foreground">
          {t('Đã đủ {{maxFiles}} tệp. Bỏ bớt một tệp nếu muốn chọn tệp khác.', {
            maxFiles: CREDENTIAL_LIMITS.maxFiles,
          })}
        </p>
      )}
    </div>
  );
}
