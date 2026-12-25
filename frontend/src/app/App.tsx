import { RouterProvider } from 'react-router';
import { AppToaster } from '@/components/AppToaster';
import { router } from './router';
import { Provider } from 'react-redux';
import { store } from '@/store/store';

export function App() {
  return (
    <Provider store={store}>
      <RouterProvider router={router} />
      {/* Toast dùng chung (thông báo realtime) */}
      <AppToaster />
    </Provider>
  );
}
