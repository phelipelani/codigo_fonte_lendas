import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { HallDaFamaPage } from '../routes/HallDaFamaPage';
import api from '@/api';

// Mock IntersectionObserver para framer-motion whileInView
class MockIntersectionObserver {
  observe = vi.fn();
  unobserve = vi.fn();
  disconnect = vi.fn();
}
window.IntersectionObserver = MockIntersectionObserver as any;
global.IntersectionObserver = MockIntersectionObserver as any;

vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
  },
}));

const mockHallData = {
  goat: {
    id: 1,
    nome: 'LANI',
    foto_url: 'https://bucket.s3.amazonaws.com/lani.png',
    score_lendario: 846,
    total_gols: 19,
    total_assists: 19,
    qtd_titulos: 5,
    total_jogos: 131,
  },
  estatisticasGerais: {
    total_partidas: 277,
    total_gols: 611,
    media_gols: 2.2,
    total_jogadores: 63,
    total_campeonatos: 7,
    total_times: 10,
  },
  recordesPartida: {
    hatTrickKing: { id: 44, nome: 'Guedes', recorde: 5, foto_url: null, campeonato_nome: '4ª Edição' },
    assistenteReal: { id: 48, nome: 'Gabriel S', recorde: 4, foto_url: null, campeonato_nome: 'Rachão #12' },
    showCompleto: { id: 1, nome: 'LANI', recorde: 7, foto_url: null, campeonato_nome: '1ª Copa' },
  },
  rankings: {
    maioresCampeoes: [{ id: 1, nome: 'LANI', total: 5, foto_url: null }],
    artilheirosAllTime: [{ id: 44, nome: 'Guedes', total: 56, foto_url: null }],
    garconsAllTime: [{ id: 48, nome: 'Gabriel S', total: 40, foto_url: null }],
    participacoesDecisivas: [{ id: 48, nome: 'Gabriel S', total: 72, foto_url: null }],
    incansaveis: [{ id: 42, nome: 'Rafael', jogos: 136, foto_url: null }],
  },
  premios: {
    mvpCampeonato: [{ id: 48, nome: 'Gabriel S', total: 1, foto_url: null }],
    mvpSemanal: [{ id: 48, nome: 'Gabriel S', total: 6, foto_url: null }],
    chuteirasOuro: [{ id: 44, nome: 'Guedes', total: 1, foto_url: null }],
    luvasOuro: [{ id: 77, nome: 'Alex', total: 1, foto_url: null }],
    artilheiroSemanal: [{ id: 44, nome: 'Guedes', total: 8, foto_url: null }],
    garcomSemanal: [{ id: 48, nome: 'Gabriel S', total: 7, foto_url: null }],
    melhorGoleiroCamp: [{ id: 77, nome: 'Alex', total: 2, foto_url: null }],
    melhorZagueiroCamp: [{ id: 2, nome: 'Alan', total: 2, foto_url: null }],
    melhorGoleiroSemanal: [{ id: 77, nome: 'Alex', total: 5, foto_url: null }],
    melhorZagueiroSemanal: [{ id: 2, nome: 'Alan', total: 4, foto_url: null }],
    peDeRatoCampeonato: [{ id: 8, nome: 'Bigode', total: 2, foto_url: null }],
    peDeRatoSemanal: [{ id: 8, nome: 'Bigode', total: 4, foto_url: null }],
    mvpUltimaRodada: { id: 314, nome: 'Santana', total: '7.00', foto_url: null },
    artilheiroUltimaRodada: { id: 2, nome: 'Alan', total: '3.00', foto_url: null },
    garcomUltimaRodada: { id: 314, nome: 'Santana', total: '3.00', foto_url: null },
    goleiroUltimaRodada: { id: 77, nome: 'Alex', total: '7.00', foto_url: null },
    zagueiroUltimaRodada: { id: 2, nome: 'Alan', total: '6.00', foto_url: null },
    peDeRatoUltimaRodada: { id: 8, nome: 'Bigode', total: '-2.00', foto_url: null },
  },
  eficiencia: {
    melhorMediaGols: { id: 44, nome: 'Guedes', media: 0.8, foto_url: null },
    melhorMediaAssists: { id: 48, nome: 'Gabriel S', media: 0.6, foto_url: null },
    melhorAproveitamento: { id: 1, nome: 'LANI', aproveitamento: 72, foto_url: null },
  },
  goleiros: {
    lendarios: [{ id: 77, nome: 'Alex', jogos: 85, foto_url: null }],
    cleanSheets: [{ id: 77, nome: 'Alex', total: 24, foto_url: null }],
    melhorMedia: [{ id: 77, nome: 'Alex', media: 1.1, foto_url: null }],
  },
  muralhas: [{ id: 2, nome: 'Alan', total: 4, foto_url: null }],
  duplas: {
    conexao: { artilheiro_nome: 'Guedes', garcom_nome: 'Gabriel S', total: 18 },
    inseparavel: { jogador1_nome: 'LANI', jogador2_nome: 'Rafael', total: 95 },
    vencedora: { jogador1_nome: 'LANI', jogador2_nome: 'Rafael', total: 68 },
  },
  partidasHistoricas: {
    maisGols: { timeA_nome: 'Time Amarelo', timeB_nome: 'Time Verde', placar_timeA: 5, placar_timeB: 4, total_gols: 9 },
    maiorGoleada: { timeA_nome: 'Shaktar dos Leks', timeB_nome: 'Apend City', placar_timeA: 6, placar_timeB: 0, diferenca: 6 },
    empateMaisGols: { timeA_nome: 'Paris', timeB_nome: 'Time Azul', placar_timeA: 3, placar_timeB: 3, total_gols: 6 },
  },
  times: {
    dinastia: { nome: 'Shaktar dos Leks', total: 3, logo_url: null },
    artilheiro: { nome: 'São Paulando', total: 142, logo_url: null },
    melhorDefesa: { nome: 'Time Azul', media: 1.2, logo_url: null },
    maisVitorias: { nome: 'Vasco', total: 48, logo_url: null },
  },
};

describe('FUTLENDAS — Harmonização Visual do Hall da Fama', () => {
  let queryClient: QueryClient;

  beforeEach(() => {
    vi.clearAllMocks();
    queryClient = new QueryClient({
      defaultOptions: {
        queries: { retry: false },
      },
    });
    (api.get as any).mockResolvedValue({ data: mockHallData });
  });

  const renderComponent = () =>
    render(
      <QueryClientProvider client={queryClient}>
        <MemoryRouter>
          <HallDaFamaPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

  it('1. Deve renderizar o Hero G.O.A.T. com o título oficial "Hall da Fama" e as 5 métricas responsivas', async () => {
    renderComponent();

    expect(await screen.findByRole('heading', { level: 1, name: /Hall da Fama/i })).toBeInTheDocument();
    expect(screen.getByText(/Panteão das Lendas · FutLendas/i)).toBeInTheDocument();
    expect(screen.getByText(/G\.O\.A\.T — Greatest of All Time/i)).toBeInTheDocument();

    // Dados do G.O.A.T.
    const laniMatches = screen.getAllByText('LANI');
    expect(laniMatches.length).toBeGreaterThan(0);
    expect(screen.getByText(/Score Lendário/i)).toBeInTheDocument();

    // 5 métricas
    expect(screen.getByText('846')).toBeInTheDocument();
    expect(screen.getByText('Score')).toBeInTheDocument();
    expect(screen.getByText('131')).toBeInTheDocument();
    expect(screen.getByText('Jogos')).toBeInTheDocument();
  });

  it('2. Deve renderizar Capítulo 01 (Números da Eternidade) com os 6 indicadores padronizados', async () => {
    renderComponent();

    expect(await screen.findByText('Números da Eternidade')).toBeInTheDocument();
    expect(screen.getByText('277')).toBeInTheDocument();
    expect(screen.getByText('Partidas')).toBeInTheDocument();
    expect(screen.getByText('611')).toBeInTheDocument();
    expect(screen.getAllByText('Gols').length).toBeGreaterThan(0);
  });

  it('3. Deve renderizar Capítulo 03 (Rankings Imortais) com distinção entre CAMPEONATO e GERAL', async () => {
    renderComponent();

    expect(await screen.findByText('Rankings Imortais')).toBeInTheDocument();
    expect(screen.getByText('Maiores Campeões')).toBeInTheDocument();
    expect(screen.getByText('Artilheiros All-Time')).toBeInTheDocument();
    expect(screen.getByText('Garçons All-Time')).toBeInTheDocument();
  });

  it('4. Deve renderizar Capítulo 04 (Premiações & Láureas) com os 3 botões de filtro e permitir alternância', async () => {
    renderComponent();

    expect(await screen.findByText('Premiações & Láureas')).toBeInTheDocument();

    const btnTodas = screen.getByRole('button', { name: /Todas \(12\)/i });
    const btnCamp = screen.getByRole('button', { name: /Campeonatos \(6\)/i });
    const btnRachao = screen.getByRole('button', { name: /Rachões \/ Semanais \(6\)/i });

    expect(btnTodas).toBeInTheDocument();
    expect(btnCamp).toBeInTheDocument();
    expect(btnRachao).toBeInTheDocument();

    // Filtrar apenas campeonatos
    fireEvent.click(btnCamp);
    expect(screen.getByText('🏆 MVP do Campeonato')).toBeInTheDocument();
    expect(screen.getByText('👟 Chuteiras de Ouro')).toBeInTheDocument();
    expect(screen.queryByText('⭐ Craque da Semana')).not.toBeInTheDocument();

    // Filtrar apenas rachões
    fireEvent.click(btnRachao);
    expect(screen.getByText('⭐ Craque da Semana')).toBeInTheDocument();
    expect(screen.getByText('🎯 Artilheiro da Semana')).toBeInTheDocument();
    expect(screen.queryByText('🏆 MVP do Campeonato')).not.toBeInTheDocument();
  });

  it('5. Deve renderizar Capítulo 07 (Duplas Lendárias) com indicadores e nomes dos atletas', async () => {
    renderComponent();

    expect(await screen.findByText('Duplas Lendárias')).toBeInTheDocument();
    expect(screen.getByText('Conexão Perfeita')).toBeInTheDocument();
    expect(screen.getByText('Parceiros Inseparáveis')).toBeInTheDocument();
    expect(screen.getByText('Dupla Vencedora')).toBeInTheDocument();
  });
});
