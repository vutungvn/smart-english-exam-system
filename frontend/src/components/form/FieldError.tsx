import { translateMessage, useTranslation } from '@/i18n';

export function FieldError({ message }: { message?: string }) {
  useTranslation(); // vẽ lại khi đổi ngôn ngữ
  if (!message) return null;

  return (
    <p role="alert" className="px-1 text-xs font-medium text-destructive">
      {translateMessage(message)}
    </p>
  );
}
