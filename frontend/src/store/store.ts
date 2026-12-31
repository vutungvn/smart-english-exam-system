import { configureStore } from '@reduxjs/toolkit';
import { aiChatSlice } from './slice/ai-chat-slice';
import { authSlice } from './slice/auth-slice';
import { themeSlice } from './slice/theme-slice';
import { baseApi } from '@/api/base-api';
// Nạp phần sửa endpoint (gửi FormData...) trước khi bất kỳ hook RTK Query nào được gọi
import '@/api/enhance';

export const store = configureStore({
  reducer: {
    [authSlice.reducerPath]: authSlice.reducer,
    [aiChatSlice.reducerPath]: aiChatSlice.reducer,
    [themeSlice.reducerPath]: themeSlice.reducer,
    [baseApi.reducerPath]: baseApi.reducer,
  },
  // Middleware của RTK Query: cache, hủy cache khi hết người dùng, refetch theo tag
  middleware: (getDefaultMiddleware) => getDefaultMiddleware().concat(baseApi.middleware),
});

export type RootState = ReturnType<typeof store.getState>;
export type AppDispatch = typeof store.dispatch;
