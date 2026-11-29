// Arquivo: src/store/useAuthStore.ts
import { create } from 'zustand';
import { persist, createJSONStorage } from 'zustand/middleware';
import { Usuario } from '@/@types';

type AuthState = {
  token: string | null;
  user: Usuario | null;
  isLoading: boolean;
  login: (token: string, user: Usuario) => void;
  logout: () => void;
  setUser: (user: Usuario | null) => void;
  restoreSession: () => Promise<boolean>;
};

/**
 * Hook do Zustand para gerenciamento de estado de autenticação.
 * Persiste o token e o usuário no localStorage para manter a sessão ativa.
 */
const memoryStorage: Record<string, string> = {};
const safeLocalStorage = {
  getItem: (name: string): string | null => {
    try {
      return window.localStorage.getItem(name);
    } catch {
      return memoryStorage[name] ?? null;
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      window.localStorage.setItem(name, value);
    } catch {
      memoryStorage[name] = value;
    }
  },
  removeItem: (name: string): void => {
    try {
      window.localStorage.removeItem(name);
    } catch {
      delete memoryStorage[name];
    }
  },
};

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      token: null,
      user: null,
      isLoading: false,

      login: (token: string, user: Usuario) => {
        set({ token, user, isLoading: false });
      },

      logout: () => {
        set({ token: null, user: null, isLoading: false });
      },

      setUser: (user: Usuario | null) => {
        set({ user });
      },

      restoreSession: async () => {
        const { token, user } = get();
        if (token && user) {
          return true;
        }
        return false;
      },
    }),
    {
      name: 'futlendas-auth-storage',
      storage: createJSONStorage(() => safeLocalStorage),
    }
  )
);
