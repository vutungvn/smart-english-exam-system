import { ExternalLink, FileImage, FileText } from 'lucide-react';
import type { CredentialFileView } from '@/api/generated';
import { formatFileSize } from '@/features/profile/avatar';
import { useTranslation } from '@/i18n';

/**
 * Tệp minh chứng đã gửi, bấm để mở trong tab mới. URL có chữ ký, hết hạn sau khoảng 30 phút
 * (backend trả 403 MEDIA_LINK_INVALID): tải lại hồ sơ để lấy URL mới
 */
export function CredentialFileList({ files }: { files: CredentialFileView[] }) {
  const { t } = useTranslation();
  if (files.length === 0) {
    return <p className="text-sm text-muted-foreground">{t('Không gửi kèm minh chứng')}</p>;
  }

  return (
    <ul className="flex flex-col gap-1.5">
      {files.map((file) => {
        const Icon = file.contentType.startsWith('image/') ? FileImage : FileText;
        return (
          <li key={file.url}>
            <a
              href={file.url}
              target="_blank"
              rel="noopener noreferrer"
              className="group flex items-center gap-2.5 rounded-lg border border-primary/15 bg-accent/50 px-3 py-2 transition hover:border-primary/40 hover:bg-accent focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none"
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
              <ExternalLink
                aria-hidden
                className="size-3.5 shrink-0 text-subtle transition group-hover:text-primary"
              />
              <span className="sr-only">{t('(mở trong tab mới)')}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );
}
