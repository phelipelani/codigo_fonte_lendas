// Arquivo: src/features/rodadas/__tests__/RachoesFeatureFlow.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RachoesDashboardPage } from '../routes/RachoesDashboardPage';
import { ConfigurarEquipesPage } from '../routes/ConfigurarEquipesPage';
import { ParticipantesRachaoStep } from '../components/ParticipantesRachaoStep';
import { OFFICIAL_TEAM_COLORS, getTeamConfig, getLogoByColor, getAvailableColors } from '../config/teamColors';
import { Jogador } from '@/@types';

// Mocks
const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
    useParams: () => ({ id: '105' }),
  };
});

const mockRachoesList = [
  {
    id: 105,
    data: '2026-11-04',
    status: 'aberta',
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
  },
  {
    id: 104,
    data: '2026-10-28',
    status: 'finalizada',
    num_times: 4,
    jogadores_por_time: 5,
    config_times: null,
    total_participantes: 17,
    total_times: 4,
    total_partidas: 6,
    total_partidas_finalizadas: 6,
    total_gols: 14,
    liga_id: 11,
    campeonato_id: null,
  },
];

const mockStats = {
  total_rachoes: 32,
  total_partidas: 286,
  total_gols: 644,
  total_jogadores: 45,
};

const mockDeleteMutateAsync = vi.fn().mockResolvedValue({ message: 'Rachão excluído com sucesso!' });

vi.mock('../api/useRachoes', () => ({
  useRachoes: () => ({
    data: mockRachoesList,
    isLoading: false,
    isError: false,
    refetch: vi.fn(),
  }),
  useRachaoStats: () => ({
    data: mockStats,
    isLoading: false,
  }),
  useRachao: () => ({
    data: mockRachoesList[0],
    isLoading: false,
    isError: false,
  }),
  useCreateRachao: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ id: 106, data: '2026-11-10' }),
    isPending: false,
  }),
  useUpdateRachaoConfig: () => ({
    mutateAsync: vi.fn().mockResolvedValue({ id: 105, success: true }),
    isPending: false,
  }),
  useDeleteRachao: () => ({
    mutateAsync: mockDeleteMutateAsync,
    isPending: false,
  }),
}));

const mockJogadoresCadastrados: Jogador[] = [
  { id: 1, nome: 'Alisson Becker', posicao: 'goleiro', nivel: 9.0, joga_recuado: true },
  { id: 2, nome: 'Ederson Moraes', posicao: 'goleiro', nivel: 8.8, joga_recuado: true },
  { id: 3, nome: 'Neymar Jr', posicao: 'linha', nivel: 9.5, joga_recuado: false },
  { id: 4, nome: 'Vinicius Jr', posicao: 'linha', nivel: 9.3, joga_recuado: false },
  { id: 5, nome: 'Casemiro', posicao: 'linha', nivel: 8.5, joga_recuado: true },
  { id: 6, nome: 'Lucas Paquetá', posicao: 'linha', nivel: 8.2, joga_recuado: false },
  { id: 7, nome: 'Rodrygo Goes', posicao: 'linha', nivel: 8.7, joga_recuado: false },
  { id: 8, nome: 'Marquinhos', posicao: 'linha', nivel: 8.6, joga_recuado: true },
];

vi.mock('@/features/jogadores/api/useJogadores', () => ({
  useJogadores: () => ({
    data: mockJogadoresCadastrados,
    isLoading: false,
  }),
}));

const queryClient = new QueryClient({
  defaultOptions: { queries: { retry: false } },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{ui}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('Módulo Rachões — Fluxo Independente e Configurações', () => {
  beforeEach(() => {
    mockNavigate.mockClear();
    mockDeleteMutateAsync.mockClear();
  });

  it('1. Renderiza o Dashboard de Rachões com os 4 indicadores reais sem exigir liga', () => {
    renderWithProviders(<RachoesDashboardPage />);

    expect(screen.getByRole('heading', { name: /^Rachões$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /NOVO RACHÃO/i })).toBeInTheDocument();

    // 4 Indicadores reais do backend
    expect(screen.getByText('32')).toBeInTheDocument(); // total_rachoes
    expect(screen.getByText('286')).toBeInTheDocument(); // total_partidas
    expect(screen.getByText('644')).toBeInTheDocument(); // total_gols
    expect(screen.getByText('45')).toBeInTheDocument(); // total_jogadores

    // Lista de eventos existentes
    expect(screen.getByText(/Rachão #105/i)).toBeInTheDocument();
    expect(screen.getByText(/Rachão #104/i)).toBeInTheDocument();
  });

  it('2. Filtra rachões por status e data no Dashboard', () => {
    renderWithProviders(<RachoesDashboardPage />);

    // Clicar em "Finalizados"
    const btnFinalizados = screen.getByRole('button', { name: /Finalizados/i });
    fireEvent.click(btnFinalizados);

    // Deve exibir o 104 e ocultar o 105
    expect(screen.getByText(/Rachão #104/i)).toBeInTheDocument();
    expect(screen.queryByText(/Rachão #105/i)).not.toBeInTheDocument();
  });

  it('3. Abre o modal "+ NOVO RACHÃO" solicitando exclusivamente a data do evento', () => {
    renderWithProviders(<RachoesDashboardPage />);

    const novoBtn = screen.getByRole('button', { name: /NOVO RACHÃO/i });
    fireEvent.click(novoBtn);

    // Modal deve abrir
    expect(screen.getByRole('heading', { name: /Novo Rachão/i })).toBeInTheDocument();
    expect(screen.getByText(/Data do Encontro/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Configurar Equipes/i })).toBeInTheDocument();
  });

  it('4. Mapeamento das 8 cores oficiais aos logotipos PNG com caminhos e estilos', () => {
    const cores = getAvailableColors();
    expect(cores).toHaveLength(8);
    expect(cores).toEqual([
      'Amarelo',
      'Verde',
      'Azul',
      'Rosa',
      'Preto',
      'Laranja',
      'Vermelho',
      'Branco',
    ]);

    cores.forEach((cor) => {
      const config = getTeamConfig(cor);
      expect(config.nome).toBe(cor);
      expect(config.logo).toBeDefined();
      expect(typeof config.logo).toBe('string');
      expect(config.primaryHex).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(config.border).toBeDefined();
    });
  });

  it('5. Configuração das Equipes: ajusta número de times e recalcula total de vagas', () => {
    renderWithProviders(<ConfigurarEquipesPage />);

    expect(screen.getByText(/Configuração das Equipes/i)).toBeInTheDocument();

    // Default 4 times × 5 atletas = 20 vagas
    expect(screen.getByText(/20/)).toBeInTheDocument();

    // Clicar em 3 Times
    const btn3Times = screen.getByRole('button', { name: /3 Times/i });
    fireEvent.click(btn3Times);

    // 3 times × 5 atletas = 15 vagas
    expect(screen.getByText(/15/)).toBeInTheDocument();

    // Clicar em 6 Atletas
    const btn6Atletas = screen.getByRole('button', { name: /6 Atletas/i });
    fireEvent.click(btn6Atletas);

    // 3 times × 6 atletas = 18 vagas
    expect(screen.getByText(/18/)).toBeInTheDocument();
  });

  it('6. Configuração das Equipes: exibe logotipos oficiais com object-contain', () => {
    renderWithProviders(<ConfigurarEquipesPage />);

    const logos = screen.getAllByRole('img');
    expect(logos.length).toBeGreaterThan(0);
    logos.forEach((logo) => {
      expect(logo).toHaveClass('object-contain');
    });
  });

  it('7. Salva a configuração das equipes e avança para a seleção de atletas', async () => {
    renderWithProviders(<ConfigurarEquipesPage />);

    const salvarBtn = screen.getByRole('button', { name: /Salvar e Prosseguir para Atletas/i });
    fireEvent.click(salvarBtn);

    await waitFor(() => {
      expect(mockNavigate).toHaveBeenCalledWith('/rachoes/105/gerenciar');
    });
  });

  it('8. BUG 2: ParticipantesRachaoStep isola estritamente goleiros e nunca exibe goleiros na lista de linha', () => {
    renderWithProviders(
      <ParticipantesRachaoStep
        jogadores={mockJogadoresCadastrados}
        jogadoresPorTime={4}
        onSortearAuto={vi.fn()}
        onMontarManual={vi.fn()}
        isLoading={false}
      />
    );

    // Seção de Goleiros dedicada
    expect(screen.getByText(/Goleiros do Rachão/i)).toBeInTheDocument();
    expect(screen.getByText('Alisson Becker')).toBeInTheDocument();
    expect(screen.getByText('Ederson Moraes')).toBeInTheDocument();

    // Seção de Jogadores de Linha
    expect(screen.getByText(/Jogadores de Linha \(6 atletas\)/i)).toBeInTheDocument();
    expect(screen.getByText('Neymar Jr')).toBeInTheDocument();
    expect(screen.getByText('Vinicius Jr')).toBeInTheDocument();
    expect(screen.getByText('Casemiro')).toBeInTheDocument();
    expect(screen.getByText('Lucas Paquetá')).toBeInTheDocument();
    expect(screen.getByText('Rodrygo Goes')).toBeInTheDocument();
    expect(screen.getByText('Marquinhos')).toBeInTheDocument();

    // Na seção de linha, não deve haver repetição dos goleiros
    const linhaCards = screen.getAllByText('Linha');
    expect(linhaCards).toHaveLength(6);
  });

  it('9. ParticipantesRachaoStep não exibe controles de alteração de jogadores por time (fixado na etapa 1)', () => {
    renderWithProviders(
      <ParticipantesRachaoStep
        jogadores={mockJogadoresCadastrados}
        jogadoresPorTime={4}
        onSortearAuto={vi.fn()}
        onMontarManual={vi.fn()}
        isLoading={false}
      />
    );

    // Deve exibir o badge informativo
    expect(screen.getByText(/Configuração Fixada/i)).toBeInTheDocument();
    expect(screen.getByText(/4 atletas por time/i)).toBeInTheDocument();
    expect(screen.getByText(/Definido na Etapa 1/i)).toBeInTheDocument();

    // NÃO deve haver botões de incremento/decremento com Minus
    expect(screen.queryByTitle(/diminuir jogadores/i)).not.toBeInTheDocument();
  });

  it('10. ParticipantesRachaoStep abre modal para adicionar atletas avulsos/cadastrados', () => {
    renderWithProviders(
      <ParticipantesRachaoStep
        jogadores={mockJogadoresCadastrados.slice(0, 4)} // apenas 4 presentes
        jogadoresPorTime={4}
        onSortearAuto={vi.fn()}
        onMontarManual={vi.fn()}
        isLoading={false}
      />
    );

    const btnAvulso = screen.getByRole('button', { name: /\+ Adicionar Avulso/i });
    fireEvent.click(btnAvulso);

    expect(screen.getByRole('heading', { name: /Adicionar Atleta ao Rachão/i })).toBeInTheDocument();
    expect(screen.getByPlaceholderText(/Digitar nome do atleta/i)).toBeInTheDocument();
  });

  it('11. Dashboard de Rachões: abre modal de exclusão e confirma remoção do rachão', async () => {
    renderWithProviders(<RachoesDashboardPage />);

    // Localizar botão de exclusão do Rachão #105
    const deleteButtons = screen.getAllByRole('button', { name: /Excluir Rachão #105/i });
    expect(deleteButtons.length).toBeGreaterThan(0);

    // Clicar no botão de exclusão
    fireEvent.click(deleteButtons[0]);

    // O modal deve ser exibido com aviso e dados do rachão
    expect(screen.getByRole('heading', { name: /Excluir Rachão #105/i })).toBeInTheDocument();
    expect(screen.getByText(/Tem certeza que deseja excluir o/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Cancelar/i })).toBeInTheDocument();

    const confirmarBtn = screen.getByRole('button', { name: /Confirmar Exclusão/i });
    expect(confirmarBtn).toBeInTheDocument();

    // Confirmar exclusão
    fireEvent.click(confirmarBtn);

    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith(105);
    });
  });

  it('12. Configuração de Equipes: permite excluir rachão e redireciona para o dashboard', async () => {
    renderWithProviders(<ConfigurarEquipesPage />);

    const deleteBtn = screen.getByRole('button', { name: /Excluir Rachão/i });
    expect(deleteBtn).toBeInTheDocument();

    fireEvent.click(deleteBtn);

    // Modal de confirmação
    expect(screen.getByRole('heading', { name: /Excluir Rachão #105/i })).toBeInTheDocument();
    const confirmarBtn = screen.getByRole('button', { name: /Confirmar Exclusão/i });
    fireEvent.click(confirmarBtn);

    await waitFor(() => {
      expect(mockDeleteMutateAsync).toHaveBeenCalledWith(105);
      expect(mockNavigate).toHaveBeenCalledWith('/rachoes');
    });
  });
});
