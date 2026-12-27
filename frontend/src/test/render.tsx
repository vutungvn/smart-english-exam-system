import { configureStore } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, type InitialEntry } from 'react-router';
import { aiChatSlice } from '@/store/slice/ai-chat-slice';
import { authSlice, type AuthState } from '@/store/slice/auth-slice';
import { themeSlice } from '@/store/slice/theme-slice';

/** Store chỉ có trạng thái phía trình duyệt (đăng nhập, khung chat, giao diện); API mock riêng */
export function createTestStore(auth: Partial<AuthState> = {}) {
  const initial: AuthState = { status: 'guest', accessToken: null, user: null, ...auth };
  return configureStore({
    reducer: {
      auth: authSlice.reducer,
      aiChat: aiChatSlice.reducer,
      theme: themeSlice.reducer,
    },
    preloadedState: { auth: initial },
  });
}

interface RenderOptions {
  auth?: Partial<AuthState>;
  /** URL ban đầu, có thể kèm location.state: { pathname, state } */
  route?: InitialEntry;
}

/** Render trong Redux Provider và router bộ nhớ, trả thêm store để kiểm tra state sau thao tác */
export function renderWithProviders(ui: ReactElement, { auth, route = '/' }: RenderOptions = {}) {
  const store = createTestStore(auth);
  const result = render(
    <Provider store={store}>
      <MemoryRouter initialEntries={[route]}>{ui}</MemoryRouter>
    </Provider>,
  );
  return { store, ...result };
}
