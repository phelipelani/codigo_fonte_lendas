// Arquivo: src/features/rodadas/__tests__/RachaoHistoricoPartidasESubstituicao.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { RodadaFinalizadaView } from '../components/RodadaFinalizadaView';
import { RachaoSubstituicaoModal } from '../components/RachaoSubstituicaoModal';
import { RachaoPartidaReviewModal } from '../components/RachaoPartidaReviewModal';

// Mock do hook useAuth
const mockUseAuth = vi.fn();
vi.mock('@/hooks/useAuth', () => ({
  useAuth: () => mockUseAuth(),
}));

// Mock da API
const mockApiPut = vi.fn();
const mockApiGet = vi.fn();

vi.mock('@/api', () => ({
  default: {
    get: (url: string) => mockApiGet(url),
    put: (url: string, data: any) => mockApiPut(url, data),
  },
}));

// Dados simulados
const mockPartidas = [
  {
    id: 901,
    rodada_id: 122,
    status: 'finalizada',
    placar_timeA: 3,
    placar_timeB: 0,
    timeA_id: 1,
    nome_timeA: 'Time Amarelo',
    timeB_id: 2,
    nome_timeB: 'Time Verde',
    duracao_segundos: 600,
  },
  {
    id: 902,
    rodada_id: 122,
    status: 'finalizada',
    placar_timeA: 1,
    placar_timeB: 0,
    timeA_id: 1,
    nome_timeA: 'Time Amarelo',
    timeB_id: 2,
    nome_timeB: 'Time Verde',
    duracao_segundos: 600,
  },
];

const mockDetalhesPartida = {
  partida: {
    id: 901,
    rodada_id: 122,
    status: 'finalizada',
    placar_timeA: 3,
    placar_timeB: 0,
    timeA_id: 1,
    nome_timeA: 'Time Amarelo',
    timeB_id: 2,
    nome_timeB: 'Time Verde',
    duracao_segundos: 600,
  },
  timeA: [
    { jogador_id: 10, nome: 'Afranio', posicao: 'linha', nivel: 4 },
    { jogador_id: 11, nome: 'Anderson', posicao: 'linha', nivel: 5 },
    { jogador_id: 12, nome: 'Caio', posicao: 'linha', nivel: 4 },
    { jogador_id: 13, nome: 'Lani', posicao: 'linha', nivel: 5 },
    { jogador_id: 14, nome: 'Tiago', posicao: 'linha', nivel: 4 },
  ],
  timeB: [
    { jogador_id: 20, nome: 'Alan', posicao: 'linha', nivel: 4 },
    { jogador_id: 21, nome: 'André Borges', posicao: 'linha', nivel: 5 },
    { jogador_id: 22, nome: 'Bigode', posicao: 'linha', nivel: 4 },
    { jogador_id: 23, nome: 'Michel', posicao: 'linha', nivel: 4 },
    { jogador_id: 24, nome: 'Rafael', posicao: 'linha', nivel: 5 },
  ],
  eventos: [
    {
      id: 501,
      tipo: 'gol',
      jogador_id: 10,
      jogador_nome: 'Afranio',
      time_id: 1,
      assist_por_jogador_id: 11,
      nome_assistente: 'Anderson',
    },
    {
      id: 502,
      tipo: 'gol',
      jogador_id: 10,
      jogador_nome: 'Afranio',
      time_id: 1,
      assist_por_jogador_id: null,
      nome_assistente: null,
    },
    {
      id: 503,
      tipo: 'cartao_amarelo',
      jogador_id: 21,
      jogador_nome: 'André Borges',
      time_id: 2,
    },
  ],
};

const mockTimesRachao = [
  { id: 10, nome: 'Afranio', numero_time: 1, nome_time: 'Time Amarelo', posicao: 'linha', nivel: 4 },
  { id: 11, nome: 'Anderson', numero_time: 1, nome_time: 'Time Amarelo', posicao: 'linha', nivel: 5 },
  { id: 12, nome: 'Caio', numero_time: 1, nome_time: 'Time Amarelo', posicao: 'linha', nivel: 4 },
  { id: 13, nome: 'Lani', numero_time: 1, nome_time: 'Time Amarelo', posicao: 'linha', nivel: 5 },
  { id: 14, nome: 'Tiago', numero_time: 1, nome_time: 'Time Amarelo', posicao: 'linha', nivel: 4 },

  { id: 20, nome: 'Alan', numero_time: 2, nome_time: 'Time Verde', posicao: 'linha', nivel: 4 },
  { id: 21, nome: 'André Borges', numero_time: 2, nome_time: 'Time Verde', posicao: 'linha', nivel: 5 },
  { id: 22, nome: 'Bigode', numero_time: 2, nome_time: 'Time Verde', posicao: 'linha', nivel: 4 },
  { id: 23, nome: 'Michel', numero_time: 2, nome_time: 'Time Verde', posicao: 'linha', nivel: 4 },
  { id: 24, nome: 'Rafael', numero_time: 2, nome_time: 'Time Verde', posicao: 'linha', nivel: 5 },

  { id: 30, nome: 'Matheus Vitinha', numero_time: 3, nome_time: 'Time Azul', posicao: 'linha', nivel: 5 },
  { id: 31, nome: 'Pesão', numero_time: 3, nome_time: 'Time Azul', posicao: 'linha', nivel: 4 },
  { id: 32, nome: 'Xan', numero_time: 3, nome_time: 'Time Azul', posicao: 'linha', nivel: 5 },
];

describe('Histórico de Partidas do Rachão, Súmula e Substituição de Atletas', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    queryClient = new QueryClient({
      defaultOptions: { queries: { retry: false, gcTime: 0 } },
    });
    vi.clearAllMocks();

    mockUseAuth.mockReturnValue({
      isAdmin: true,
      user: { id: 1, nome: 'Admin FutLendas', role: 'admin' },
    });

    mockApiGet.mockImplementation((url: string) => {
      if (url.includes('/partidas') && url.includes('/campeonatos/rodada/')) {
        return Promise.resolve({ data: mockPartidas });
      }
      if (url.includes('/partidas/901/detalhes')) {
        return Promise.resolve({ data: mockDetalhesPartida });
      }
      if (url.includes('/rodadas/122/times')) {
        return Promise.resolve({ data: mockTimesRachao });
      }
      return Promise.resolve({ data: {} });
    });

    mockApiPut.mockResolvedValue({ data: { success: true } });
  });

  it('deve renderizar a lista de partidas no resumo da rodada com placar e nomes dos times', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <RodadaFinalizadaView rodadaId={122} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('2 confrontos finalizados')).toBeInTheDocument();
    });

    expect(screen.getAllByText('Time Amarelo').length).toBeGreaterThan(0);
    expect(screen.getAllByText('Time Verde').length).toBeGreaterThan(0);
    expect(screen.getAllByText(/Revisar súmula e atletas|Ver súmula/i).length).toBe(2);
  });

  it('deve abrir a súmula detalhada ao clicar em uma partida', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <RodadaFinalizadaView rodadaId={122} />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('2 confrontos finalizados')).toBeInTheDocument();
    });

    // Clica no card da partida #1
    const matchCards = screen.getAllByText(/Partida #1/i);
    fireEvent.click(matchCards[0]);

    // Modal de súmula deve carregar
    await waitFor(() => {
      expect(screen.getByText('Súmula Oficial da Partida')).toBeInTheDocument();
      expect(screen.getByText('Histórico de Ações da Partida')).toBeInTheDocument();
    });

    // Deve exibir os gols e cartões existentes
    expect(screen.getAllByText('Afranio').length).toBeGreaterThan(0);
    expect(screen.getByText(/Assist: Anderson/i)).toBeInTheDocument();
    expect(screen.getByText(/Advertência/i)).toBeInTheDocument();
  });

  it('deve listar todos os atletas do rachão agrupados por time no modal de substituição', async () => {
    const handleConfirm = vi.fn();
    const handleClose = vi.fn();

    render(
      <QueryClientProvider client={queryClient}>
        <RachaoSubstituicaoModal
          isOpen={true}
          onClose={handleClose}
          rodadaId={122}
          jogadorSaindo={{
            id: 14,
            nome: 'Tiago',
            time_id: 1,
            timeNome: 'Time Amarelo',
          }}
          jogadoresJaEscaladosNaPartida={[10, 11, 12, 13, 14, 20, 21, 22, 23, 24]}
          onConfirm={handleConfirm}
        />
      </QueryClientProvider>
    );

    // Aguarda carregar os times e atletas do rachão
    await waitFor(() => {
      expect(screen.getByText('Substituir Atleta na Partida')).toBeInTheDocument();
      expect(screen.getByText('Time Azul')).toBeInTheDocument();
    });

    expect(screen.getByText('Matheus Vitinha')).toBeInTheDocument();
    expect(screen.getByText('Pesão')).toBeInTheDocument();
    expect(screen.getByText('Xan')).toBeInTheDocument();

    // Seleciona Xan (do Time Azul) para entrar no Time Amarelo
    const xanCard = screen.getByText('Xan');
    fireEvent.click(xanCard);

    // Clica em confirmar
    const btnConfirmar = screen.getByRole('button', { name: /Confirmar Substituição/i });
    fireEvent.click(btnConfirmar);

    expect(handleConfirm).toHaveBeenCalledWith(
      expect.objectContaining({
        id: 32,
        nome: 'Xan',
        nome_time: 'Time Azul',
      })
    );
  });

  it('deve permitir realizar substituição de jogador e salvar súmula atualizada', async () => {
    render(
      <QueryClientProvider client={queryClient}>
        <RachaoPartidaReviewModal
          isOpen={true}
          onClose={vi.fn()}
          partidaId={901}
          rodadaId={122}
        />
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(screen.getByText('Escalação & Substituição de Atletas')).toBeInTheDocument();
    });

    // Encontra os botões de substituir na escalação
    const btnSubstituir = screen.getAllByRole('button', { name: /Substituir/i });
    expect(btnSubstituir.length).toBeGreaterThan(0);

    // Clica para substituir o primeiro atleta (Afranio ou Tiago)
    fireEvent.click(btnSubstituir[0]);

    // Modal de substituição abre e aguarda carregar atletas
    await waitFor(() => {
      expect(screen.getByText('Substituir Atleta na Partida')).toBeInTheDocument();
      expect(screen.getByText('Time Azul')).toBeInTheDocument();
    });

    // Seleciona o atleta "Pesão" do Time Azul
    const pesaoOption = screen.getByText('Pesão');
    fireEvent.click(pesaoOption);

    const btnConfirmarSub = screen.getByRole('button', { name: /Confirmar Substituição/i });
    fireEvent.click(btnConfirmarSub);

    // Agora salva a súmula
    const btnSalvar = screen.getByRole('button', { name: /Salvar Alterações da Súmula/i });
    fireEvent.click(btnSalvar);

    await waitFor(() => {
      expect(mockApiPut).toHaveBeenCalledWith(
        '/partidas/901',
        expect.objectContaining({
          placar_timeA: expect.any(Number),
          placar_timeB: expect.any(Number),
          timeA_jogadores: expect.any(Array),
          timeB_jogadores: expect.any(Array),
          eventos: expect.any(Array),
        })
      );
    });
  });
});
