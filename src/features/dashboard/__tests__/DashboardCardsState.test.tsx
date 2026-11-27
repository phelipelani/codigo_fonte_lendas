// Arquivo: src/features/dashboard/__tests__/DashboardCardsState.test.tsx
import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import ActiveCampCard from '../components/ActiveCampCard';
import DashboardGoalsChart from '../components/DashboardGoalsChart';
import api from '@/api';

// Mock de ResizeObserver para suporte a Recharts / ResponsiveContainer no JSDOM
class MockResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
}
global.ResizeObserver = MockResizeObserver as any;

vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockCamp = {
  id: 42,
  nome: 'Copa das Lendas 2026',
  formato: 'Pontos Corridos',
  rodada_atual: 4,
};

function createWrapper() {
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: {
        retry: false,
      },
    },
  });

  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{children}</BrowserRouter>
    </QueryClientProvider>
  );
}

describe('ActiveCampCard - Tratamento de Estados (Limpeza de Dados Fictícios)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. Deve exibir dados reais quando a API retornar a tabela com sucesso', async () => {
    (api.get as any).mockResolvedValueOnce({
      data: [
        { time_id: 1, posicao: 1, nome: 'Vila Real Real', pontos: 12, jogos: 4, saldo_gols: 6 },
        { time_id: 2, posicao: 2, nome: 'Boca Juniors Real', pontos: 9, jogos: 4, saldo_gols: 2 },
      ],
    });

    render(<ActiveCampCard camp={mockCamp} />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Vila Real Real')).toBeInTheDocument();
      expect(screen.getByText('Boca Juniors Real')).toBeInTheDocument();
      expect(screen.getByText('12')).toBeInTheDocument();
      expect(screen.getByText('+6')).toBeInTheDocument();
    });
  });

  it('2. Deve exibir mensagem de estado vazio apropriada quando a API retornar array vazio', async () => {
    (api.get as any).mockResolvedValueOnce({
      data: [],
    });

    render(<ActiveCampCard camp={mockCamp} />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(
        screen.getByText('Nenhuma classificação disponível para este campeonato')
      ).toBeInTheDocument();
      expect(
        screen.queryByText('Os Crias FC')
      ).not.toBeInTheDocument(); // Confirma que não usa mais o array mock
    });
  });

  it('3. Deve diferenciar e exibir mensagem de erro explícita quando a API falhar', async () => {
    (api.get as any).mockRejectedValueOnce(new Error('Erro de conexão 500'));

    render(<ActiveCampCard camp={mockCamp} />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Falha ao carregar classificação')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
      // Não deve mascarar como simplesmente "sem dados"
      expect(
        screen.queryByText('Nenhuma classificação disponível para este campeonato')
      ).not.toBeInTheDocument();
    });
  });
});

describe('DashboardGoalsChart - Tratamento de Estados (Limpeza de Dados Fictícios)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. Deve calcular e exibir o total quando a API retornar dados reais', async () => {
    (api.get as any).mockResolvedValueOnce({
      data: {
        evolucao: [
          { mes_ano: 'Jan', total_gols: 10 },
          { mes_ano: 'Fev', total_gols: 15 },
        ],
      },
    });

    render(<DashboardGoalsChart />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText(/25 gols/i)).toBeInTheDocument();
      expect(screen.getByText('Alta competitividade')).toBeInTheDocument();
    });
  });

  it('2. Deve exibir estado vazio apropriado quando a API retornar evolucao vazia', async () => {
    (api.get as any).mockResolvedValueOnce({
      data: {
        evolucao: [],
      },
    });

    render(<DashboardGoalsChart />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Sem dados de evolução registrados')).toBeInTheDocument();
      expect(screen.getByText(/0 gols/i)).toBeInTheDocument();
      expect(screen.getByText('Sem registros')).toBeInTheDocument();
    });
  });

  it('3. Deve diferenciar e exibir mensagem de erro explícita quando a API falhar', async () => {
    (api.get as any).mockRejectedValueOnce(new Error('Erro interno 500'));

    render(<DashboardGoalsChart />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('Falha ao carregar evolução de gols')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Tentar novamente/i })).toBeInTheDocument();
      expect(
        screen.queryByText('Sem dados de evolução registrados')
      ).not.toBeInTheDocument();
    });
  });
});
