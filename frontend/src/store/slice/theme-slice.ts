import { createSlice, type PayloadAction } from '@reduxjs/toolkit';
import { readTheme, type ThemePreference } from '@/lib/theme';

export interface ThemeState {
  preference: ThemePreference;
}

// Theo trình duyệt chứ không theo tài khoản: đăng xuất không đặt lại
export const themeSlice = createSlice({
  name: 'theme',
  initialState: (): ThemeState => ({ preference: readTheme() }),
  reducers: {
    themeChanged(state, action: PayloadAction<ThemePreference>) {
      state.preference = action.payload;
    },
  },
});

export const { themeChanged } = themeSlice.actions;
