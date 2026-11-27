// Arquivo: src/store/useAppStore.ts
import { create } from 'zustand';

type AppState = {
  isSidebarOpen: boolean; // Para o menu mobile
  isSidebarCollapsed: boolean; // Para o menu desktop
  isMoreMenuOpen: boolean; // Para a gaveta mobile "Mais Opções"
  toggleSidebarCollapse: () => void;
  setSidebarOpen: (isOpen: boolean) => void;
  setMoreMenuOpen: (isOpen: boolean) => void;
};

/**
 * Hook do Zustand para gerenciamento do estado global da UI
 * (ex: menu lateral, drawer de mais opções).
 */
export const useAppStore = create<AppState>()((set) => ({
  isSidebarOpen: false,
  isSidebarCollapsed: false,
  isMoreMenuOpen: false,
  toggleSidebarCollapse: () =>
    set((state) => ({ isSidebarCollapsed: !state.isSidebarCollapsed })),
  setSidebarOpen: (isOpen) => set({ isSidebarOpen: isOpen }),
  setMoreMenuOpen: (isOpen) => set({ isMoreMenuOpen: isOpen }),
}));
