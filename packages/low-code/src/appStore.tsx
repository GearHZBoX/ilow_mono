import { create } from 'zustand';
import { queryUserInfo } from './api/user';

const getInitialAppStoreState = () => ({
  userInfo: {},
  guestMode: true,
  theme:
    localStorage.getItem('theme') ||
    (window.matchMedia('(prefers-color-scheme: dark)').matches
      ? 'dark'
      : 'light'),
});

export const useAppStore = create<any>((set, get) => ({
  ...getInitialAppStoreState(),
  toggleTheme: () =>
    set((state) => {
      const { theme } = state;
      if (theme === 'light') {
        return {
          theme: 'dark',
        };
      }
      if (theme === 'dark') {
        return {
          theme: 'light',
        };
      }
    }),
}));

export function setUserInfo() {
  return queryUserInfo().then((res: any) => {
    if (res.statusCode !== 0) {
      return;
    }
    useAppStore.setState({ userInfo: res.data, guestMode: false });
  });
}
