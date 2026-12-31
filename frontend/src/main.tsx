import './lib/zod-config';
import './index.css';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './app/App';
import { restoreSession } from './features/auth/restore-session';
import { applyLanguage } from './i18n';
import { readLanguage } from './i18n/language';

const rootElement = document.getElementById('root');
if (!rootElement) {
  throw new Error('Không tìm thấy phần tử #root');
}

// Lấy lại phiên từ cookie refresh token trước khi render; guard hiện màn chờ tới khi xong
void restoreSession();

const root = createRoot(rootElement);

// Tải xong từ điển (nếu đang dùng tiếng Anh) mới vẽ để không chớp tiếng Việt; lỗi mạng thì vẽ tiếng Việt
void applyLanguage(readLanguage())
  .catch(() => undefined)
  .then(() => {
    root.render(
      <StrictMode>
        <App />
      </StrictMode>,
    );
  });
