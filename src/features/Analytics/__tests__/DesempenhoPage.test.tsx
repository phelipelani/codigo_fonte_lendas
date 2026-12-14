// Arquivo: src/features/Analytics/__tests__/DesempenhoPage.test.tsx
// Testes unitários oficiais do módulo DESEMPENHO
import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { AnalyticsPage } from '../routes/AnalyticsPage';
import api from '@/api';

// Mock de APIs
vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

// Mock do ResizeObserver e ResponsiveContainer de Recharts
global.ResizeObserver = class ResizeObserver {
  observe() {}
  unobserve() {}
  disconnect() {}
};

vi.mock('recharts', async () => {
  const actual: any = await vi.importActual('recharts');
  return {
    ...actual,
    ResponsiveContainer: ({ children }: any) => <div style={{ width: 500, height: 300 }}>{children}</div>,
  };
});

const mockGeralData = {
  ano_selecionado: null,
  anos_disponiveis: [2026, 2025],
  totais: {
    total_jogos: 277,
    total_gols: 611,
    total_assistencias: 381,
    media_gols: 2.21,
    total_jogadores: 63,
  },
  evolucao: [
    { mes_ano: '2026-01', total_gols: 45 },
    { mes_ano: '2026-02', total_gols: 52 },
  ],
  rankings: {
    artilheiros: [
      { id: 48, nome: 'Gabriel S', gols: 51, media: '0.45', foto_url: null },
      { id: 45, nome: 'Maranhão', gols: 51, media: '0.43', foto_url: null },
    ],
    garcons: [
      { id: 10, nome: 'André Borges', assistencias: 41, media: '0.33', foto_url: null },
    ],
    mediaGols: [
      { id: 48, nome: 'Gabriel S', gols: '51', jogos: 113, media: '0.45', foto_url: null },
      { id: 45, nome: 'Maranhão', gols: '51', jogos: 119, media: '0.43', foto_url: null },
    ],
    zagueiros: [
      { id: 1, nome: 'Lani', clean_sheets: 51, jogos: 131, foto_url: null },
    ],
    goleiros: [
      { id: 99, nome: 'Xan', clean_sheets: 30, jogos: 80, foto_url: null },
    ],
  },
  rankingPontuacao: [
    {
      id: 1,
      nome: 'Lani',
      jogos: 131,
      gols: 19,
      assistencias: 19,
      vitorias: 54,
      empates: 41,
      derrotas: 36,
      clean_sheets: 51,
      titulos: 5,
      mvps: 0,
      pontos: 846,
      pts_performance: 238,
      total_como_goleiro: 0,
      foto_url: null,
    },
    {
      id: 48,
      nome: 'Gabriel S',
      jogos: 113,
      gols: 51,
      assistencias: 30,
      vitorias: 50,
      empates: 30,
      derrotas: 33,
      clean_sheets: 20,
      titulos: 4,
      mvps: 8,
      pontos: 750,
      pts_performance: 350,
      total_como_goleiro: 0,
      foto_url: null,
    },
  ],
  premios: {
    mvps: [
      { id: 48, nome: 'Gabriel S', mvps: 8 },
      { id: 45, nome: 'Maranhão', mvps: 6 },
    ],
    pe_de_rato: [
      { id: 52, nome: 'Neco', pe_de_rato: 5 },
    ],
  },
  recordes: {
    maior_goleada: 5,
    mais_gols_jogo: 8,
  },
  melhorDupla: {
    garcom_nome: 'André Borges',
    artilheiro_nome: 'Maranhão',
    gols_juntos: 12,
  },
  championDuos: [
    {
      j1: { id: 1, nome: 'Lani', foto_url: null },
      j2: { id: 48, nome: 'Gabriel S', foto_url: null },
      total_titulos: 3,
      copas: 1,
      ligas: 2,
      competicoes: [{ id: 1, formato: 'liga', nome: 'FutLendão 1', tag: 'L1' }],
    },
  ],
  cartoes: [
    { id: 1, nome: 'Lani', amarelos: 3, vermelhos: 0, total: 3, foto_url: null },
  ],
  campeoes: [
    {
      id: 10,
      nome: 'Time Azul',
      titulos: 2,
      formato: 'liga',
      conquistas: [{ nome: 'Liga 1', data: '2026-06-01' }],
    },
  ],
  copas: [
    {
      id: 1,
      nome: '1ª Copa FutLendas',
      data: '2026-07-01',
      time_campeao: { id: 10, nome: 'Time Azul', cor: 'azul' },
      campeoes: [{ id: 1, nome: 'Lani' }],
    },
  ],
  historico: [
    { id: 1, nome: '1ª Edição', status: 'finalizado', formato: 'liga', campeao_nome: 'Time Azul' },
  ],
};

function renderComponent() {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false } },
  });

  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>
        <AnalyticsPage />
      </BrowserRouter>
    </QueryClientProvider>
  );
}

describe('Módulo DESEMPENHO (Antigo Analytics)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    (api.get as any).mockImplementation((url: string) => {
      if (url.includes('/analytics/geral')) {
        return Promise.resolve({ data: mockGeralData });
      }
      return Promise.resolve({ data: [] });
    });
  });

  it('1. Deve renderizar o título oficial DESEMPENHO e o subtítulo padronizado', async () => {
    renderComponent();

    expect(await screen.findByRole('heading', { name: /^DESEMPENHO$/i })).toBeInTheDocument();
    expect(
      screen.getByText(/Explore os números, descubra os destaques e acompanhe a evolução das lendas\./i)
    ).toBeInTheDocument();
  });

  it('2. Deve exibir as 5 abas padronizadas: Geral, Jogador, Time, Sinergia, Rivalidades', async () => {
    renderComponent();

    expect(screen.getByRole('button', { name: /^Geral$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Jogador$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Time$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sinergia$/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Rivalidades$/i })).toBeInTheDocument();
  });

  it('3. Deve renderizar as 9 seções oficiais da Aba Geral com badges numéricos', async () => {
    renderComponent();

    // Seção 01: Visão Panorâmica
    expect(await screen.findByText(/^Visão Panorâmica$/i)).toBeInTheDocument();
    expect(screen.getByText('01')).toBeInTheDocument();
    expect(screen.getByText('Total de Jogos')).toBeInTheDocument();

    // Seção 02: Classificação Geral
    expect(screen.getByText(/^Classificação Geral$/i)).toBeInTheDocument();
    expect(screen.getByText('02')).toBeInTheDocument();

    // Seção 03: Desempenho Ofensivo
    expect(screen.getByText(/^Desempenho Ofensivo$/i)).toBeInTheDocument();
    expect(screen.getByText('03')).toBeInTheDocument();

    // Seção 04: Defesa e Disciplina
    expect(screen.getByText(/^Defesa e Disciplina$/i)).toBeInTheDocument();
    expect(screen.getByText('04')).toBeInTheDocument();

    // Seção 05: Premiações Individuais
    expect(screen.getAllByText(/^Premiações Individuais$/i).length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('05')).toBeInTheDocument();

    // Seção 06: Eficiência e Recordes
    expect(screen.getByText(/^Eficiência e Recordes$/i)).toBeInTheDocument();
    expect(screen.getByText('06')).toBeInTheDocument();

    // Seção 07: Duplas e Sinergia
    expect(screen.getByText(/^Duplas e Sinergia$/i)).toBeInTheDocument();
    expect(screen.getByText('07')).toBeInTheDocument();

    // Seção 08: Partidas Históricas
    expect(screen.getByText(/^Partidas Históricas$/i)).toBeInTheDocument();
    expect(screen.getByText('08')).toBeInTheDocument();

    // Seção 09: Dinastias e Histórico de Competições
    expect(screen.getByText(/^Dinastias e Histórico de Competições$/i)).toBeInTheDocument();
    expect(screen.getByText('09')).toBeInTheDocument();
  });

  it('4. Deve abrir e fechar a Legenda Oficial de Pontuação via botão "Como funciona a pontuação?"', async () => {
    renderComponent();

    const btnLegenda = await screen.findByRole('button', { name: /Como funciona a pontuação\?/i });
    expect(btnLegenda).toBeInTheDocument();

    // Clica para abrir
    fireEvent.click(btnLegenda);

    expect(screen.getByText(/Sistema Oficial de Pontuação/i)).toBeInTheDocument();
    expect(screen.getByText('+3.0 pts')).toBeInTheDocument();
    expect(screen.getAllByText('+1.5 pts').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText(/Título de Liga \(Pontos Corridos\)/i)).toBeInTheDocument();

    // Fecha pelo botão Entendi
    const btnEntendi = screen.getByRole('button', { name: /Entendi/i });
    fireEvent.click(btnEntendi);

    await waitFor(() => {
      expect(screen.queryByText(/Sistema Oficial de Pontuação/i)).not.toBeInTheDocument();
    });
  });

  it('5. Deve permitir alternar entre pontuação com e sem títulos na tabela de classificação', async () => {
    renderComponent();

    const btnSemTitulos = await screen.findByRole('button', { name: /Sem Títulos/i });
    const btnComTitulos = screen.getByRole('button', { name: /Com Títulos/i });

    expect(btnComTitulos).toBeInTheDocument();
    expect(btnSemTitulos).toBeInTheDocument();

    // Clica em Sem Títulos
    fireEvent.click(btnSemTitulos);

    // O status do cabeçalho da tabela deve refletir a ordenação
    expect(screen.getByText(/somente performance em campo/i)).toBeInTheDocument();
  });

  it('6. Deve permitir filtrar o desempenho por Temporada / Ano e limpar de volta para Todos os Anos', async () => {
    (api.get as any).mockImplementation((url: string) => {
      if (url === '/analytics/geral?ano=2025') {
        return Promise.resolve({
          data: {
            ...mockGeralData,
            ano_selecionado: 2025,
            totais: {
              total_jogos: 84,
              total_gols: 170,
              total_assistencias: 95,
              media_gols: 2.02,
              total_jogadores: 34,
            },
          },
        });
      }
      if (url.includes('/analytics/geral')) {
        return Promise.resolve({ data: mockGeralData });
      }
      return Promise.resolve({ data: [] });
    });

    renderComponent();

    const selectAno = await screen.findByLabelText(/Filtrar desempenho por ano/i);
    expect(selectAno).toHaveValue('todos');

    // Filtra para 2025 pelo seletor da Tabela de Atletas
    fireEvent.change(selectAno, { target: { value: '2025' } });

    await waitFor(() => {
      expect(api.get).toHaveBeenCalledWith('/analytics/geral?ano=2025');
    });

    expect(await screen.findByText('84')).toBeInTheDocument();
    expect(screen.getAllByText(/Temporada 2025/i).length).toBeGreaterThanOrEqual(1);

    // Botão Limpar restaura para Todos os Anos
    fireEvent.click(screen.getByRole('button', { name: /Limpar/i }));
    await waitFor(() => {
      expect(selectAno).toHaveValue('todos');
    });
  });
});
