import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect, vi } from 'vitest';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { TrendsCard } from '../components/TrendsCard';
import { FutLendasHistoryCard } from '../components/FutLendasHistoryCard';
import { RankingTimesCard, CampeaoTime } from '../components/RankingTimesCard';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { retry: false },
  },
});

const renderWithProviders = (ui: React.ReactElement) => {
  return render(
    <QueryClientProvider client={queryClient}>
      <BrowserRouter>{ui}</BrowserRouter>
    </QueryClientProvider>
  );
};

describe('Dashboard — Refinamento do Bloco Inferior', () => {
  describe('Movimentações da Rodada (TrendsCard)', () => {
    const mockTendencias = {
      em_alta: [
        { id: 1, nome: 'Andrei', foto: null, pontos: 4.5 },
        { id: 2, nome: 'Alex', foto: null, pontos: 4.0 },
        { id: 3, nome: 'Dieguinho', foto: null, pontos: 3.5 },
      ],
      em_queda: [
        { id: 4, nome: 'Iago', foto: null, pontos: -1.0 },
        { id: 5, nome: 'Modelo', foto: null, pontos: -2.0 },
        { id: 6, nome: 'Matheus', foto: null, pontos: -2.5 },
      ],
    };

    it('1. Deve renderizar o cabeçalho unificado "MOVIMENTAÇÕES DA RODADA"', () => {
      renderWithProviders(<TrendsCard tendencias={mockTendencias} />);
      expect(screen.getByText(/MOVIMENTAÇÕES DA RODADA/i)).toBeInTheDocument();
      expect(screen.getByText(/Oscilação de desempenho/i)).toBeInTheDocument();
    });

    it('2. Deve exibir as categorias EM ALTA e EM QUEDA com seus atletas e pontuações', () => {
      renderWithProviders(<TrendsCard tendencias={mockTendencias} />);
      expect(screen.getByText(/Em Alta/i)).toBeInTheDocument();
      expect(screen.getByText(/Em Queda/i)).toBeInTheDocument();

      expect(screen.getByText('Andrei')).toBeInTheDocument();
      expect(screen.getByText('+4.5 pts')).toBeInTheDocument();

      expect(screen.getByText('Iago')).toBeInTheDocument();
      expect(screen.getByText('-1.0 pts')).toBeInTheDocument();
    });
  });

  describe('História do FutLendas (FutLendasHistoryCard)', () => {
    const mockHistoria = {
      campeonatos_realizados: 7,
      times_participaram: 10,
      partidas_disputadas: 277,
      gols_marcados: 611,
      media_gols: 2.2,
      mvps_distribuidos: 26,
    };

    it('3. Deve exibir os 6 indicadores históricos reais em formato de grade', () => {
      renderWithProviders(<FutLendasHistoryCard historia={mockHistoria} />);
      expect(screen.getByText(/História do FutLendas/i)).toBeInTheDocument();

      expect(screen.getByText('7')).toBeInTheDocument();
      expect(screen.getByText('Campeonatos')).toBeInTheDocument();

      expect(screen.getByText('10')).toBeInTheDocument();
      expect(screen.getByText('Times')).toBeInTheDocument();

      expect(screen.getByText('277')).toBeInTheDocument();
      expect(screen.getByText('Partidas')).toBeInTheDocument();

      expect(screen.getByText('611')).toBeInTheDocument();
      expect(screen.getByText('Gols')).toBeInTheDocument();

      expect(screen.getByText('2.2')).toBeInTheDocument();
      expect(screen.getByText('Média Gols/Jogo')).toBeInTheDocument();

      expect(screen.getByText('26')).toBeInTheDocument();
      expect(screen.getByText('MVPs Distribuídos')).toBeInTheDocument();
    });

    it('4. Deve conter o link de ação navegando para /hall-da-fama', () => {
      renderWithProviders(<FutLendasHistoryCard historia={mockHistoria} />);
      const link = screen.getByRole('link', { name: /Ver Hall da Fama e Legado/i });
      expect(link).toBeInTheDocument();
      expect(link).toHaveAttribute('href', '/hall-da-fama');
    });
  });

  describe('Ranking de Times (RankingTimesCard)', () => {
    const mockCampeoes: CampeaoTime[] = [
      {
        id: 5,
        nome: 'São Paulando',
        escudo_url: 'https://example.com/sp.png',
        formato: 'pontos_corridos',
        titulos: 2,
        conquistas: [{ nome: 'Camp FEV/Mar', data: '2026-02-10' }],
      },
      {
        id: 6,
        nome: 'Shaktar dos Leks',
        escudo_url: 'https://example.com/shaktar.png',
        formato: 'pontos_corridos',
        titulos: 1,
        conquistas: [{ nome: '4° Edição Futlendão', data: '2026-07-14' }],
      },
      {
        id: 1,
        nome: 'Vasco',
        escudo_url: null,
        formato: 'pontos_corridos',
        titulos: 1,
        conquistas: [{ nome: 'Out/Nov - 2025', data: '2025-10-20' }],
      },
      {
        id: 7,
        nome: 'Time Azul',
        escudo_url: null,
        formato: 'mata_mata',
        titulos: 1,
        conquistas: [{ nome: '2ª Copa', data: '2025-09-22' }],
      },
    ];

    it('5. Deve renderizar cabeçalho com título em linha única e os 3 seletores de modo', () => {
      renderWithProviders(<RankingTimesCard campeoes={mockCampeoes} />);
      expect(screen.getByText('Ranking de Times')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Campeões \/ Títulos/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Pontos Corridos/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Copas/i })).toBeInTheDocument();
    });

    it('6. Modo Campeões / Títulos: deve renderizar pódio com times e quantidade de títulos', () => {
      renderWithProviders(<RankingTimesCard campeoes={mockCampeoes} />);
      expect(screen.getByText('São Paulando')).toBeInTheDocument();
      expect(screen.getByText('Shaktar dos Leks')).toBeInTheDocument();
      expect(screen.getByText('Vasco')).toBeInTheDocument();
      expect(screen.getByText(/Ver classificação completa de times/i)).toBeInTheDocument();
    });

    it('7. Alternância para modo Copas: deve filtrar apenas equipes com conquistas em mata-mata', () => {
      renderWithProviders(<RankingTimesCard campeoes={mockCampeoes} />);
      const btnCopas = screen.getByRole('button', { name: /Copas/i });
      fireEvent.click(btnCopas);

      expect(screen.getByText('Time Azul')).toBeInTheDocument();
      expect(screen.getByText(/2ª Copa/i)).toBeInTheDocument();
    });
  });
});
