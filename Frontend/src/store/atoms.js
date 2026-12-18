import { atom } from 'recoil';

export const userState = atom({
  key: 'userState',
  default: localStorage.getItem('accessToken') ? localStorage.getItem('type') || null : null,
});

export const sidebarState = atom({
  key: 'sidebarState',
  default: false,
});

export const darkModeState = atom({
  key: 'darkModeState',
  default: (() => {
    const saved = localStorage.getItem('darkMode');
    if (saved !== null) return saved === 'true';
    return window.matchMedia('(prefers-color-scheme: dark)').matches;
  })(),
});

// Controls the global auth modal: null | { mode: 'login' | 'signup', role?: 'user' | 'admin' }
export const authModalState = atom({
  key: 'authModalState',
  default: null,
});
