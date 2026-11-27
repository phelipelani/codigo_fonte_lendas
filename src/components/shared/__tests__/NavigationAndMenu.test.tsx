// Arquivo: src/components/shared/__tests__/NavigationAndMenu.test.tsx
import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, beforeEach, vi } from 'vitest';
import BottomNav from '../BottomNav';
import { MoreOptionsMenu } from '../MoreOptionsMenu';
import { useAppStore } from '@/store/useAppStore';

// Mock do hook useAuth
const mockLogout = vi.fn();
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    user: { id: 1, name: 'Admin', role: 'admin' },
    isLoggedIn: true,
    isAdmin: true,
    logout: mockLogout,
    login: vi.fn(),
  }),
}));

// Mock do useNavigate do React Router
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

describe('Navegação Mobile e Menu Mais Opções', () => {
  beforeEach(() => {
    mockLogout.mockClear();
    mockNavigate.mockClear();
    useAppStore.getState().setMoreMenuOpen(false);
  });

  it('deve renderizar as 5 abas de referência na BottomNav', () => {
    render(
      <BrowserRouter>
        <BottomNav />
      </BrowserRouter>
    );

    // 1. Início
    expect(screen.getByRole('link', { name: /Início/i })).toBeInTheDocument();
    // 2. Rachões
    expect(screen.getByRole('link', { name: /Rachões/i })).toBeInTheDocument();
    // 3. Campeonatos
    expect(screen.getByRole('link', { name: /Campeonatos/i })).toBeInTheDocument();
    // 4. Financeiro
    expect(screen.getByRole('link', { name: /Financeiro/i })).toBeInTheDocument();
    // 5. Mais
    expect(screen.getByRole('button', { name: /Abrir mais opções/i })).toBeInTheDocument();
  });

  it('deve abrir o menu Mais Opções ao clicar no botão Mais', () => {
    render(
      <BrowserRouter>
        <BottomNav />
        <MoreOptionsMenu />
      </BrowserRouter>
    );

    // Inicialmente fechado
    expect(screen.queryByText(/MAIS OPÇÕES/i)).not.toBeInTheDocument();

    // Clica no botão Mais
    const maisBtn = screen.getByRole('button', { name: /Abrir mais opções/i });
    fireEvent.click(maisBtn);

    // Agora o menu deve estar aberto
    expect(useAppStore.getState().isMoreMenuOpen).toBe(true);
    expect(screen.getByText(/MAIS OPÇÕES/i)).toBeInTheDocument();
    expect(screen.getByText(/Navegue pelos módulos e gerencie sua conta/i)).toBeInTheDocument();
  });

  it('deve exibir os módulos operacionais e de conta no menu Mais Opções', () => {
    useAppStore.getState().setMoreMenuOpen(true);

    render(
      <BrowserRouter>
        <MoreOptionsMenu />
      </BrowserRouter>
    );

    // Módulos do Sistema
    expect(screen.getByText(/^Cartolendas$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Lendas Bets$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Partidas$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Hall da Fama$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Desempenho$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Álbum de Figurinhas$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Times$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Jogadores$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Rachões$/i)).toBeInTheDocument();

    // Opções de Conta
    expect(screen.getByText(/^Meu Vestiário$/i)).toBeInTheDocument();
    expect(screen.getByText(/^Sair da Conta$/i)).toBeInTheDocument();
  });

  it('deve fechar o menu ao clicar no botão X', () => {
    useAppStore.getState().setMoreMenuOpen(true);

    render(
      <BrowserRouter>
        <MoreOptionsMenu />
      </BrowserRouter>
    );

    const closeBtn = screen.getByRole('button', { name: /Fechar menu de opções/i });
    fireEvent.click(closeBtn);

    expect(useAppStore.getState().isMoreMenuOpen).toBe(false);
  });

  it('deve executar o logout e redirecionar para /login ao clicar em Sair da Conta', () => {
    useAppStore.getState().setMoreMenuOpen(true);

    render(
      <BrowserRouter>
        <MoreOptionsMenu />
      </BrowserRouter>
    );

    const logoutBtn = screen.getByText(/^Sair da Conta$/i).closest('button');
    expect(logoutBtn).not.toBeNull();
    fireEvent.click(logoutBtn!);

    expect(mockLogout).toHaveBeenCalledTimes(1);
    expect(mockNavigate).toHaveBeenCalledWith('/login');
    expect(useAppStore.getState().isMoreMenuOpen).toBe(false);
  });

  it('deve navegar para a rota do módulo e fechar o menu ao clicar em um card', () => {
    useAppStore.getState().setMoreMenuOpen(true);

    render(
      <BrowserRouter>
        <MoreOptionsMenu />
      </BrowserRouter>
    );

    const cartolendasBtn = screen.getByText(/^Cartolendas$/i).closest('button');
    expect(cartolendasBtn).not.toBeNull();
    fireEvent.click(cartolendasBtn!);

    expect(mockNavigate).toHaveBeenCalledWith('/cartolendas');
    expect(useAppStore.getState().isMoreMenuOpen).toBe(false);
  });
});
