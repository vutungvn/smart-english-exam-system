import { RouterProvider } from 'react-router';
import { AppToaster } from '@/components/AppToaster';
import { ThemeSync } from '@/components/theme/ThemeSync';
import { router } from './router';
import { Provider } from 'react-redux';
import { store } from '@/store/store';

export function App() {
  return (
    <Provider store={store}>
      <ThemeSync />
      <RouterProvider router={router} />
      {/* Toast dùng chung (thông báo realtime) */}
      <AppToaster />
    </Provider>
  );
}
