import '@testing-library/jest-dom/vitest';
import { cleanup } from '@testing-library/react';
import { afterEach } from 'vitest';
import { applyLanguage } from '@/i18n';

// Không bật globals của Vitest nên Testing Library không tự dọn DOM, phải gọi tay sau mỗi test
afterEach(async () => {
  cleanup();
  if (typeof document !== 'undefined') await applyLanguage('vi'); // test đổi ngôn ngữ không ảnh hưởng test sau
});
