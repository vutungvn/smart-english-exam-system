import { configureStore } from '@reduxjs/toolkit';
import { render } from '@testing-library/react';
import type { ReactElement } from 'react';
import { Provider } from 'react-redux';
import { MemoryRouter, type InitialEntry } from 'react-router';
import { authSlice, type AuthState } from '@/store/slice/auth-slice';

/** Store chỉ có slice auth: guard và trang Đăng nhập chỉ đọc trạng thái đăng nhập, API mock riêng */
export function createTestStore(auth: Partial<AuthState> = {}) {
  const initial: AuthState = { status: 'guest', accessToken: null, user: null, ...auth };
  return configureStore({
    reducer: { auth: authSlice.reducer },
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
