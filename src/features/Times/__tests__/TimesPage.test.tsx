import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import React from 'react';
import { TimesPage } from '../routes/TimesPage';
import { BrowserRouter } from 'react-router-dom';
import { Time } from '@/@types';

// Mock ResizeObserver
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

// Mock framer-motion para testes rápidos e síncronos
vi.mock('framer-motion', () => ({
  motion: {
    div: ({ children, className, onClick, ...props }: any) => {
      // Remove framer-motion props to avoid React DOM warnings
      const { initial, animate, exit, transition, whileHover, whileTap, ...domProps } = props;
      return (
        <div className={className} onClick={onClick} {...domProps}>
          {children}
        </div>
      );
    },
  },
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

// Mock useAuth
const mockIsAdmin = vi.fn().mockReturnValue(true);
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => ({
    isAdmin: mockIsAdmin(),
    user: { id: 1, name: 'Admin', role: 'admin' },
  }),
}));

// Mock dos dados de Times
const mockTimesData: Time[] = [
  {
    id: 1,
    nome: 'São Paulando',
    logo_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/logo1.png',
    criadoEm: '2025-11-12',
    capitao_id: 1,
    nome_capitao: 'Lani',
    foto_capitao: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/lani.png',
    total_jogadores: 6,
    copas: 0,
    ligas: 2,
    titulos: 2,
  },
  {
    id: 2,
    nome: 'Apend City',
    logo_url: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/uploads/logo2.png',
    criadoEm: '2026-07-14',
    capitao_id: 12,
    nome_capitao: 'Higor',
    foto_capitao: 'https://bucketfutlendas.s3.sa-east-1.amazonaws.com/jogadores/higor.png',
    total_jogadores: 5,
    copas: 0,
    ligas: 0,
    titulos: 0,
  },
  {
    id: 3,
    nome: 'Time Sem Capitão',
    logo_url: null,
    criadoEm: '2026-01-01',
    capitao_id: null,
    nome_capitao: null,
    foto_capitao: null,
    total_jogadores: 4,
    copas: 1,
    ligas: 0,
    titulos: 1,
  },
];

let mockIsLoading = false;
let mockIsError = false;

vi.mock('@/api/timeApi', () => ({
  useAllTimes: () => ({
    data: mockIsLoading ? undefined : mockIsError ? undefined : mockTimesData,
    isLoading: mockIsLoading,
    isError: mockIsError,
    error: mockIsError ? new Error('Falha na conexão com o servidor') : null,
    refetch: vi.fn(),
  }),
  useCreateTime: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useUpdateTime: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useDeleteTime: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useJogadoresDoTime: () => ({
    data: [],
    isLoading: false,
  }),
  useUpdateRole: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useRemoveJogadorTime: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
  useAddJogadoresTime: () => ({
    mutate: vi.fn(),
    isPending: false,
  }),
}));

vi.mock('@/features/jogadores/api/useJogadores', () => ({
  useJogadores: () => ({
    data: [],
    isLoading: false,
  }),
}));

describe('Redesign da Tela de Times (Desktop + Mobile)', () => {
  beforeEach(() => {
    mockIsLoading = false;
    mockIsError = false;
    mockIsAdmin.mockReturnValue(true);
  });

  const renderComponent = () => {
    return render(
      <BrowserRouter>
        <TimesPage />
      </BrowserRouter>
    );
  };

  it('1. Deve renderizar os 3 cards de indicadores oficiais com dados reais', () => {
    renderComponent();

    // TOTAL: 3 times
    expect(screen.getByText('Total')).toBeInTheDocument();
    const countThrees = screen.getAllByText('3');
    expect(countThrees.length).toBeGreaterThanOrEqual(2); // Total e Ativos

    // COM CAPITÃO: 2 times
    expect(screen.getAllByText('Com Capitão').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(1);

    // ATIVOS
    expect(screen.getByText('Ativos')).toBeInTheDocument();
  });

  it('2. Deve renderizar os cards dos times com nome, títulos e capitão', () => {
    renderComponent();

    // Verifica São Paulando
    expect(screen.getByText('São Paulando')).toBeInTheDocument();
    expect(screen.getByText('Lani')).toBeInTheDocument();
    expect(screen.getAllByText('2').length).toBeGreaterThanOrEqual(1);
    expect(screen.getAllByText('Ligas').length).toBeGreaterThan(0);

    // Verifica Apend City
    expect(screen.getByText('Apend City')).toBeInTheDocument();
    expect(screen.getByText('Higor')).toBeInTheDocument();

    // Verifica Time Sem Capitão
    expect(screen.getByText('Time Sem Capitão')).toBeInTheDocument();
    expect(screen.getByText('Não definido')).toBeInTheDocument();
    expect(screen.getAllByText('Copas').length).toBeGreaterThan(0);
  });

  it('3. Deve permitir filtrar times em tempo real pelo campo de busca', async () => {
    renderComponent();

    const searchInput = screen.getByPlaceholderText('Buscar time por nome ou capitão...');
    
    // Busca por "Apend"
    fireEvent.change(searchInput, { target: { value: 'Apend' } });

    await waitFor(() => {
      expect(screen.getByText('Apend City')).toBeInTheDocument();
      expect(screen.queryByText('São Paulando')).not.toBeInTheDocument();
      expect(screen.queryByText('Time Sem Capitão')).not.toBeInTheDocument();
    });

    // Busca por capitão "Lani"
    fireEvent.change(searchInput, { target: { value: 'Lani' } });

    await waitFor(() => {
      expect(screen.getByText('São Paulando')).toBeInTheDocument();
      expect(screen.queryByText('Apend City')).not.toBeInTheDocument();
    });
  });

  it('4. Deve exibir o botão "+ Novo Time" para usuário admin', () => {
    mockIsAdmin.mockReturnValue(true);
    renderComponent();

    expect(screen.getByRole('button', { name: /novo time/i })).toBeInTheDocument();
  });

  it('5. Não deve exibir o botão "+ Novo Time" para usuário não-admin', () => {
    mockIsAdmin.mockReturnValue(false);
    renderComponent();

    expect(screen.queryByRole('button', { name: /novo time/i })).not.toBeInTheDocument();
  });

  it('6. Deve renderizar os botões de ação "Gerenciar Elenco" em cada time', () => {
    renderComponent();

    const manageButtons = screen.getAllByRole('button', { name: /gerenciar elenco/i });
    expect(manageButtons.length).toBe(3);
  });
});
