import { Link, useSearchParams } from 'react-router';
import { GraduationCap, UserRoundPen } from 'lucide-react';
import { cn } from '@/lib/utils';
import { AuthCard } from '../components/AuthCard';
import { AuthHeader } from '../components/AuthHeader';
import { GoogleButton } from '../components/GoogleButton';
import { StudentRegisterForm } from '../components/StudentRegisterForm';
import { TeacherRegisterForm } from '../components/TeacherRegisterForm';

type AccountType = 'student' | 'teacher';

const ACCOUNT_TYPES = [
  { value: 'student', label: 'Học viên', icon: GraduationCap },
  { value: 'teacher', label: 'Giáo viên', icon: UserRoundPen },
] as const;

const HEADER: Record<AccountType, { title: string; description: string }> = {
  student: {
    title: 'Tạo tài khoản học viên',
    description: 'Bắt đầu luyện thi TOEIC cùng trợ lý AI.',
  },
  teacher: {
    title: 'Đăng ký giáo viên',
    description: 'Gửi hồ sơ chuyên môn, quản trị viên duyệt xong là bạn soạn được đề thi.',
  },
};

// Loại tài khoản nằm trên URL (/register?role=teacher): gửi link thẳng tới form giáo viên được,
// nút Quay lại của trình duyệt cũng về đúng form trước
export function RegisterPage() {
  const [params, setParams] = useSearchParams();
  const type: AccountType = params.get('role') === 'teacher' ? 'teacher' : 'student';

  const select = (next: AccountType) => {
    if (next !== type) setParams(next === 'teacher' ? { role: 'teacher' } : {}, { replace: true });
  };

  return (
    <>
      <AuthHeader
        compact
        badge="Luyện thi TOEIC 4 kỹ năng"
        title={HEADER[type].title}
        description={HEADER[type].description}
      />

      <AuthCard className="not-tall:py-4 tiny:px-5">
        <div
          role="radiogroup"
          aria-label="Loại tài khoản"
          className="mb-4 grid grid-cols-2 gap-1 rounded-xl bg-secondary p-1"
        >
          {ACCOUNT_TYPES.map(({ value, label, icon: Icon }) => (
            <button
              key={value}
              type="button"
              role="radio"
              aria-checked={type === value}
              onClick={() => select(value)}
              className={cn(
                'flex h-9 items-center justify-center gap-1.5 rounded-lg text-sm font-semibold transition',
                'focus-visible:ring-3 focus-visible:ring-primary/30 focus-visible:outline-none',
                type === value
                  ? 'bg-white text-primary shadow-sm'
                  : 'text-muted-foreground hover:text-foreground',
              )}
            >
              <Icon className="size-4" />
              {label}
            </button>
          ))}
        </div>

        {type === 'teacher' ? (
          <TeacherRegisterForm />
        ) : (
          <>
            <StudentRegisterForm />

            <div className="flex items-center gap-3 py-3 tall:py-4">
              <div className="h-px flex-1 bg-border" />
              <span className="text-[11px] font-bold tracking-wider text-subtle/80 uppercase">
                Hoặc đăng ký nhanh
              </span>
              <div className="h-px flex-1 bg-border" />
            </div>

            {/* Google chỉ tạo tài khoản học viên; giáo viên đăng nhập bằng mật khẩu */}
            <GoogleButton label="Đăng ký với Google" />
          </>
        )}
      </AuthCard>

      <p className="mt-3 text-center text-sm text-muted-foreground tall:mt-6">
        Đã có tài khoản?{' '}
        <Link
          to="/login"
          className="font-bold text-primary transition hover:text-brand hover:underline"
        >
          Đăng nhập ngay
        </Link>
      </p>
    </>
  );
}
