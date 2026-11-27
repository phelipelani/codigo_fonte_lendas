// Arquivo: src/features/rodadas/__tests__/RachaoRelatorioFinalEIntegridade.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RachoesDashboardPage } from '../routes/RachoesDashboardPage';
import { ConfigurarEquipesPage } from '../routes/ConfigurarEquipesPage';
import { ResultadoTimesStep } from '../components/ResultadoTimesStep';
import { RachaoRelatorioFinalPage } from '../routes/RachaoRelatorioFinalPage';

// Mocks de navegação
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: '104' }),
  };
});

// Mock da API Axios
vi.mock('@/api', () => ({
  default: {
    get: vi.fn((url: string) => {
      if (url.includes('/partidas')) {
        return Promise.resolve({
          data: [
            {
              id: 1001,
              rodada_id: 104,
              status: 'finalizada',
              placar_timeA: 3,
              placar_timeB: 1,
              timeA_id: 1,
              nome_timeA: 'Time Amarelo',
              timeB_id: 2,
              nome_timeB: 'Time Verde',
            },
            {
              id: 1002,
              rodada_id: 104,
              status: 'finalizada',
              placar_timeA: 2,
              placar_timeB: 2,
              timeA_id: 1,
              nome_timeA: 'Time Amarelo',
              timeB_id: 3,
              nome_timeB: 'Time Azul',
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    }),
  },
}));

// Mock de dados de Rachões
const mockRachaoAberto = {
  id: 105,
  data: '2026-11-04',
  status: 'aberta' as const,
  num_times: 4,
  jogadores_por_time: 5,
  config_times: null,
  total_participantes: 20,
  total_times: 4,
  total_partidas: 0,
  total_partidas_finalizadas: 0,
  total_gols: 0,
  liga_id: null,
  campeonato_id: null,
};

const mockRachaoFinalizado = {
  id: 104,
  data: '2026-10-28',
  status: 'finalizada' as const,
  num_times: 4,
  jogadores_por_time: 5,
  config_times: [
    { numero: 1, nome: 'Time Amarelo', cor: 'Amarelo' },
    { numero: 2, nome: 'Time Verde', cor: 'Verde' },
    { numero: 3, nome: 'Time Azul', cor: 'Azul' },
    { numero: 4, nome: 'Time Rosa', cor: 'Rosa' },
  ],
  total_participantes: 20,
  total_times: 4,
  total_partidas: 6,
  total_partidas_finalizadas: 6,
  total_gols: 14,
  total_assists: 9,
  total_atletas_unicos: 20,
  liga_id: null,
  campeonato_id: null,
};

let currentMockRachao = mockRachaoFinalizado;

vi.mock('../api/useRachoes', () => ({
  useRachoes: () => ({
    data: [mockRachaoAberto, mockRachaoFinalizado],
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRachaoStats: () => ({
    data: {
      total_rachoes: 44,
      total_partidas: 286,
      total_gols: 644,
      total_jogadores: 46,
    },
    isLoading: false,
  }),
  useRachao: () => ({
    data: currentMockRachao,
    isLoading: false,
    isError: false,
  }),
  useCreateRachao: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useUpdateRachaoConfig: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
  useDeleteRachao: () => ({
    mutateAsync: vi.fn(),
    isPending: false,
  }),
}));

const mockPremios = [
  {
    id: 1,
    rodada_id: 104,
    jogador_id: 10,
    tipo_premio: 'mvp_rodada',
    pontuacao: 28.5,
    jogador_nome: 'Afranio Lenda',
    posicao: 'linha',
  },
  {
    id: 2,
    rodada_id: 104,
    jogador_id: 20,
    tipo_premio: 'pe_de_rato_rodada',
    pontuacao: -3.0,
    jogador_nome: 'Bagre da Silva',
    posicao: 'linha',
  },
  {
    id: 3,
    rodada_id: 104,
    jogador_id: 10,
    tipo_premio: 'artilheiro_rodada',
    pontuacao: 5,
    jogador_nome: 'Afranio Lenda',
    posicao: 'linha',
  },
  {
    id: 4,
    rodada_id: 104,
    jogador_id: 15,
    tipo_premio: 'garcom_rodada',
    pontuacao: 4,
    jogador_nome: 'Caio Maestro',
    posicao: 'linha',
  },
  {
    id: 5,
    rodada_id: 104,
    jogador_id: 30,
    tipo_premio: 'melhor_goleiro_rodada',
    pontuacao: 18.0,
    jogador_nome: 'Alex Paredao',
    posicao: 'goleiro',
  },
  {
    id: 6,
    rodada_id: 104,
    jogador_id: 25,
    tipo_premio: 'melhor_zagueiro_rodada',
    pontuacao: 20.0,
    jogador_nome: 'Lani Xerife',
    posicao: 'linha',
    joga_recuado: 1,
  },
];

vi.mock('../api/usePremiosRodada', () => ({
  usePremiosRodada: () => ({
    data: mockPremios,
    isLoading: false,
    isError: false,
  }),
}));

const mockJogadoresComTime = [
  {
    id: 10,
    nome: 'Afranio Lenda',
    posicao: 'linha',
    nivel: 9.0,
    overall_snapshot: 9.0,
    numero_time: 1,
    nome_time: 'Time Amarelo',
    is_craque: true,
    is_pe_de_rato: false,
  },
  {
    id: 30,
    nome: 'Alex Paredao',
    posicao: 'goleiro',
    nivel: 8.5,
    overall_snapshot: 8.5,
    numero_time: 1,
    nome_time: 'Time Amarelo',
    is_craque: false,
    is_pe_de_rato: false,
  },
  {
    id: 20,
    nome: 'Bagre da Silva',
    posicao: 'linha',
    nivel: 6.0,
    overall_snapshot: 6.0,
    numero_time: 2,
    nome_time: 'Time Verde',
    is_craque: false,
    is_pe_de_rato: true,
  },
];

vi.mock('../api/useGetTimes', () => ({
  useGetTimes: () => ({
    data: mockJogadoresComTime,
    isLoading: false,
  }),
}));

const createWrapper = () => {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });
  return ({ children }: { children: React.ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  );
};

describe('FUTLENDAS — Relatório Final, Integridade e Bloqueios', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    currentMockRachao = mockRachaoFinalizado;
  });

  it('1. No dashboard, rachão finalizado redireciona o botão SÚMULA para o Relatório Final', () => {
    render(<RachoesDashboardPage />, { wrapper: createWrapper() });

    const sumulaButtons = screen.getAllByRole('button', { name: /súmula/i });
    expect(sumulaButtons.length).toBeGreaterThan(0);

    // Clica no botão do rachão finalizado (ID 104)
    fireEvent.click(sumulaButtons[1]);
    expect(mockNavigate).toHaveBeenCalledWith('/rachoes/104/relatorio');
  });

  it('2. No dashboard, rachão aberto redireciona o botão SÚMULA para a tela de partidas ao vivo', () => {
    render(<RachoesDashboardPage />, { wrapper: createWrapper() });

    const sumulaButtons = screen.getAllByRole('button', { name: /súmula/i });
    // Clica no botão do rachão aberto (ID 105)
    fireEvent.click(sumulaButtons[0]);
    expect(mockNavigate).toHaveBeenCalledWith('/rachoes/105/partidas');
  });

  it('3. No dashboard, rachão finalizado tem o botão CONFIG desabilitado', () => {
    render(<RachoesDashboardPage />, { wrapper: createWrapper() });

    const configButtons = screen.getAllByRole('button', { name: /config/i });
    expect(configButtons[1]).toBeDisabled();
    expect(configButtons[0]).not.toBeDisabled();
  });

  it('4. Em ConfigurarEquipesPage, se o rachão estiver finalizado, exibe banner de bloqueio e desativa salvar', () => {
    currentMockRachao = mockRachaoFinalizado;
    render(<ConfigurarEquipesPage />, { wrapper: createWrapper() });

    expect(screen.getByRole('heading', { name: /configuração bloqueada/i })).toBeInTheDocument();
    expect(
      screen.getByText(/A configuração estrutural está bloqueada para preservar o histórico/i)
    ).toBeInTheDocument();

    const saveButton = screen.getByRole('button', { name: /configuração bloqueada/i });
    expect(saveButton).toBeDisabled();
  });

  it('5. Em ResultadoTimesStep, se o rachão estiver finalizado, esconde botões de refazer sorteio e exibe modo consulta histórica', () => {
    currentMockRachao = mockRachaoFinalizado;
    render(
      <ResultadoTimesStep
        rodadaId={104}
        ligaId={0}
        onResortear={vi.fn()}
        onAjustarManual={vi.fn()}
      />,
      { wrapper: createWrapper() }
    );

    // Não deve conter Refazer Sorteio nem Ajustar Manualmente
    expect(screen.queryByRole('button', { name: /refazer sorteio/i })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /ajustar manualmente/i })).not.toBeInTheDocument();

    // Deve conter indicação de histórico
    expect(screen.getByText(/Composição aprovada • Registro histórico somente para consulta/i)).toBeInTheDocument();

    // Botão de ação direciona para o relatório final
    const relatorioBtn = screen.getByRole('button', { name: /ver relatório final do rachão/i });
    expect(relatorioBtn).toBeInTheDocument();
    fireEvent.click(relatorioBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/rachoes/104/relatorio');
  });

  it('6. Em RachaoRelatorioFinalPage, renderiza cabeçalho, KPIs, destaques (MVP e Pé de Rato) e desempenho dos times', async () => {
    currentMockRachao = mockRachaoFinalizado;
    render(<RachaoRelatorioFinalPage />, { wrapper: createWrapper() });

    // Cabeçalho
    await waitFor(() => {
      expect(screen.getByText('RACHÃO #104')).toBeInTheDocument();
      expect(screen.getByText('FINALIZADO')).toBeInTheDocument();
    });

    // KPIs
    expect(screen.getByText('Partidas Disputadas')).toBeInTheDocument();
    expect(screen.getByText('Gols Válidos')).toBeInTheDocument();
    expect(screen.getByText('Assistências')).toBeInTheDocument();
    expect(screen.getByText('Atletas Únicos')).toBeInTheDocument();

    // Destaques Individuais
    expect(screen.getByText(/MVP DO RACHÃO/i)).toBeInTheDocument();
    expect(screen.getByText(/PÉ DE RATO DO RACHÃO/i)).toBeInTheDocument();
    expect(screen.getAllByText('Afranio Lenda').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Bagre da Silva').length).toBeGreaterThan(0);

    // Desempenho dos Times
    expect(screen.getByText('Desempenho dos Times')).toBeInTheDocument();
    expect(screen.getByText('Time Amarelo')).toBeInTheDocument();
    expect(screen.getAllByText('Composição Histórica do Time').length).toBeGreaterThan(0);
  });

  it('7. Em RachaoRelatorioFinalPage, botão de Voltar e botão de Ver Súmula funcionam corretamente', async () => {
    currentMockRachao = mockRachaoFinalizado;
    render(<RachaoRelatorioFinalPage />, { wrapper: createWrapper() });

    await waitFor(() => {
      expect(screen.getByText('RACHÃO #104')).toBeInTheDocument();
    });

    const voltarBtn = screen.getByRole('button', { name: /voltar/i });
    fireEvent.click(voltarBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/rachoes');

    const sumulaBtn = screen.getByRole('button', { name: /ver partidas \/ súmula/i });
    fireEvent.click(sumulaBtn);
    expect(mockNavigate).toHaveBeenCalledWith('/rachoes/104/partidas');
  });
});
