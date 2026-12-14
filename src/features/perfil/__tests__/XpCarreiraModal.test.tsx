import '@testing-library/jest-dom';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MemoryRouter } from 'react-router-dom';

import { PlayerHeroCard } from '../components/PlayerHeroCard';
import { XpLevelUpModal } from '../components/XpLevelUpModal';
import api from '@/api';
import { useAuthStore } from '@/store/useAuthStore';

vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

describe('Sistema de XP de Carreira, Barra no Vestiário e Modal de Exibição Única', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    useAuthStore.setState({
      user: {
        id: 2,
        name: 'Lani',
        username: 'lani',
        role: 'admin',
        jogadorId: 1,
        jogador_id: 1,
      } as any,
      token: 'fake-jwt-token',
    });
  });

  it('exibe Nível de Carreira por XP, barra de progresso, próxima recompensa e regras no PlayerHeroCard', () => {
    render(
      <PlayerHeroCard
        perfil={{
          id: 1,
          nome: 'Lani',
          posicao: 'linha',
          joga_recuado: true,
          nivel: 5, // nível técnico de sorteio (não deve sobrescrever o nível 9 de carreira)
          nivel_carreira: 9,
          xp: {
            xp_total: 5953,
            nivel: 9,
            proximo_nivel: 10,
            xp_nivel_atual_inicio: 5250,
            xp_proximo_nivel: 6700,
            xp_no_nivel: 703,
            xp_faixa_nivel: 1450,
            xp_faltante: 747,
            progresso_percentual: 48.5,
            proxima_recompensa: {
              nivel: 10,
              lendacoins: 50,
              pacotinhos: 1,
              brasao: { id: 'brasao_9', nome: 'Brasão Dourado', raridade: 'lendario' },
            },
          },
          stats: {
            totais: { jogos: 166, gols: 24, assists: 26, clean_sheets: 60 },
            desempenho: { vitorias: 67, empates: 50, derrotas: 49 },
          },
        }}
        overall={88}
        vestiarioConfig={{
          nome_exibicao: 'LANI',
          numero_camisa: 10,
          brasao_id: 'brasao_8',
          moldura: 'original',
          fundo: 'quadra_noturna',
        }}
        onOpenCustomizer={() => {}}
        onOpenShare={() => {}}
      />
    );

    expect(screen.getByText('NV 9')).toBeInTheDocument();
    expect(screen.getByText('NÍVEL 9')).toBeInTheDocument();
    expect(screen.getByText(/5\.953 XP/i)).toBeInTheDocument();
    expect(screen.getByText(/747 XP/i)).toBeInTheDocument();
    expect(screen.getByText(/1 Pacotinho • \+50 LendaCoins • Brasão Brasão Dourado/i)).toBeInTheDocument();

    // Expande tabela "Como ganhar XP"
    fireEvent.click(screen.getByRole('button', { name: /Como ganhar XP/i }));
    expect(screen.getByText('Partida disputada')).toBeInTheDocument();
    expect(screen.getByText('Título de Liga')).toBeInTheDocument();
  });

  it('exibe o modal de bônus retroativo UMA ÚNICA VEZ, marca como visto e não reabre em novos logins do mesmo nível', async () => {
    const mockPayloadNv9 = {
      vinculado: true,
      jogador: { id: 1, nome: 'Lani', foto_url: null },
      xp: {
        xp_total: 5953,
        nivel: 9,
        proximo_nivel: 10,
        xp_nivel_atual_inicio: 5250,
        xp_proximo_nivel: 6700,
        xp_no_nivel: 703,
        xp_faixa_nivel: 1450,
        xp_faltante: 747,
        progresso_percentual: 48.5,
      },
      modal_pendente: {
        recompensa_ids: [1, 2, 3, 4, 5, 6, 7, 8],
        eh_retroativo: true,
        jogador_id: 1,
        jogador_nome: 'Lani',
        nivel_anterior: 1,
        nivel_alcancado: 9,
        xp_total: 5953,
        total_lendacoins: 125,
        total_lendacoins_fmt: '125.00',
        total_pacotinhos: 4,
        brasoes_desbloqueados: [
          { id: 'brasao_1', nome: 'Neon Cyber Stadium', raridade: 'especial', nivel_minimo: 2 },
          { id: 'brasao_8', nome: 'Grafite da Quebrada', raridade: 'lendario', nivel_minimo: 9 },
        ],
        niveis_conquistados: [],
        detalhamento_xp: {
          partidas: { quantidade: 166, peso: 13, xp: 2158 },
          vitorias: { quantidade: 67, peso: 17, xp: 1139 },
          empates: { quantidade: 50, peso: 7, xp: 350 },
          derrotas: { quantidade: 49, peso: 3, xp: 147 },
          gols: { quantidade: 24, peso: 8, xp: 192 },
          assistencias: { quantidade: 26, peso: 7, xp: 182 },
          clean_sheets: { quantidade: 60, peso: 10, xp: 600 },
          premios_rodada: { quantidade: 8, peso: 25, xp: 200 },
          premios_campeonato: { quantidade: 1, peso: 65, xp: 65 },
          titulos_copa: { quantidade: 2, peso: 160, xp: 320 },
          titulos_liga: { quantidade: 3, peso: 200, xp: 600 },
        },
      },
    };

    (api.get as any).mockResolvedValueOnce({ data: mockPayloadNv9 });
    (api.post as any).mockResolvedValue({ data: { success: true, marcados: 8 } });

    const qc1 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount } = render(
      <QueryClientProvider client={qc1}>
        <MemoryRouter>
          <XpLevelUpModal />
        </MemoryRouter>
      </QueryClientProvider>
    );

    // Deve abrir no 1º acesso explicando os bônus retroativos
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Bônus Retroativo de Carreira/i)).toBeInTheDocument();
    expect(screen.getByText(/\+4 Pacotinhos Grátis/i)).toBeInTheDocument();
    expect(screen.getByText(/\+125 LendaCoins/i)).toBeInTheDocument();
    expect(screen.getByText(/166 Partidas/i)).toBeInTheDocument();

    // Deve ter disparado a confirmação imediata no backend e salvo no localStorage
    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith('/xp/recompensas/marcar-visto', { ate_nivel: 9 });
    });
    expect(localStorage.getItem('futlendas_xp_modal_seen_u2_j1')).toBe('9');

    // Fecha o modal
    fireEvent.click(screen.getByRole('button', { name: /Entendi, continuar/i }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();

    // Simula novo login/refresh mesmo que uma resposta antiga em cache ainda trouxesse nivel_alcancado=9: NÃO deve reabrir!
    (api.get as any).mockResolvedValueOnce({ data: mockPayloadNv9 });
    const qc2 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const { unmount: unmount2 } = render(
      <QueryClientProvider client={qc2}>
        <MemoryRouter>
          <XpLevelUpModal />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledTimes(2);
    });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount2();

    // Quando o atleta realmente evolui para o Nível 10 no futuro (10 > 9), abre uma única vez para o Nível 10!
    (api.get as any).mockResolvedValueOnce({
      data: {
        ...mockPayloadNv9,
        modal_pendente: {
          ...mockPayloadNv9.modal_pendente,
          eh_retroativo: false,
          nivel_anterior: 9,
          nivel_alcancado: 10,
          xp_total: 6720,
          total_lendacoins: 50,
          total_pacotinhos: 1,
          brasoes_desbloqueados: [
            { id: 'brasao_9', nome: 'Brasão Dourado', raridade: 'lendario', nivel_minimo: 10 },
          ],
        },
      },
    });

    const qc3 = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={qc3}>
        <MemoryRouter>
          <XpLevelUpModal />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText(/Novo Nível Conquistado/i)).toBeInTheDocument();
    expect(screen.getAllByText(/NÍVEL 10/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/NV 10: Brasão Dourado/i)).toBeInTheDocument();
  });
});
