import { useState, type ReactNode } from 'react';
import { Eye, EyeOff, Lock } from 'lucide-react';
import { IconInput, type IconInputProps } from './IconInput';
import { useTranslation } from '@/i18n';

type PasswordInputProps = Omit<IconInputProps, 'type' | 'icon' | 'endAdornment'> & {
  icon?: ReactNode;
};

export function PasswordInput({ icon = <Lock />, ...props }: PasswordInputProps) {
  const { t } = useTranslation();
  const [visible, setVisible] = useState(false);

  return (
    <IconInput
      {...props}
      icon={icon}
      type={visible ? 'text' : 'password'}
      endAdornment={
        <button
          type="button"
          onClick={() => setVisible((v) => !v)}
          aria-label={visible ? t('Ẩn mật khẩu') : t('Hiện mật khẩu')}
          aria-pressed={visible}
          className="flex size-8 items-center justify-center rounded-lg text-subtle transition-colors hover:text-foreground"
        >
          {visible ? <EyeOff className="size-4" /> : <Eye className="size-4" />}
        </button>
      }
    />
  );
}
