import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { CurrentCompetitionHero } from '../components/CurrentCompetitionHero';
import { RachaHighlightsHero, RachaHighlightsData, UltimoCampeonatoData } from '../components/RachaHighlightsHero';

// Mock de ResizeObserver
global.ResizeObserver = class {
  observe() {}
  unobserve() {}
  disconnect() {}
};

describe('Dashboard Inteligente: Estado do Campeonato e Destaques Gerais do Racha', () => {
  const renderWithRouter = (ui: React.ReactElement) => {
    return render(<BrowserRouter>{ui}</BrowserRouter>);
  };

  it('1. Deve renderizar o painel de competição quando existir campeonato ativo com líder e rodada', () => {
    const activeCamp = {
      id: 50,
      nome: 'Campeonato Primavera 2026',
      formato: 'Pontos Corridos',
      status: 'Em andamento',
      rodada_atual: 3,
      total_rodadas: 8,
      lider: {
        time_id: 1,
        nome: 'Shaktar dos Leks',
        escudo: 'https://example.com/shaktar.png',
        pontos: 9,
      },
      partidas_ultima_rodada: 4,
    };

    renderWithRouter(<CurrentCompetitionHero camp={activeCamp} />);

    expect(screen.getByText('Campeonato Primavera 2026')).toBeInTheDocument();
    expect(screen.getByText('AO VIVO')).toBeInTheDocument();
    expect(screen.getByText('03 / 08')).toBeInTheDocument();
    expect(screen.getByText('Shaktar dos Leks')).toBeInTheDocument();
    expect(screen.getByText('9 pts')).toBeInTheDocument();
    expect(screen.getByText('4 partidas')).toBeInTheDocument();
  });

  it('2. Deve renderizar os Destaques do Racha e a memória histórica quando não houver campeonato ativo', () => {
    const destaques: RachaHighlightsData = {
      artilheiro: {
        id: 44,
        nome: 'Guedes',
        foto_url: 'https://example.com/guedes.png',
        gols: 57,
        jogos: 141,
      },
      mvp: {
        id: 48,
        nome: 'Gabriel S',
        foto_url: 'https://example.com/gabriel.png',
        total_mvps: 6,
      },
      garcom: {
        id: 48,
        nome: 'Gabriel S',
        foto_url: 'https://example.com/gabriel.png',
        assistencias: 40,
        jogos: 113,
      },
    };

    const ultimoCamp: UltimoCampeonatoData = {
      id: 46,
      nome: '4° Edição Futlendão',
      formato: 'liga',
      time_campeao: {
        id: 6,
        nome: 'Shaktar dos Leks',
        escudo: 'https://example.com/shaktar.png',
      },
      artilheiro: {
        id: 44,
        nome: 'Guedes',
        foto_url: 'https://example.com/guedes.png',
        gols: 30,
      },
      mvp: {
        id: 48,
        nome: 'Gabriel S',
        foto_url: 'https://example.com/gabriel.png',
        total: 149,
      },
    };

    renderWithRouter(
      <RachaHighlightsHero destaques={destaques} ultimoCampeonato={ultimoCamp} />
    );

    // Destaques do Racha
    expect(screen.getByText('Destaques do Racha')).toBeInTheDocument();
    expect(screen.getByText('Guedes')).toBeInTheDocument();
    expect(screen.getByText('57')).toBeInTheDocument();
    expect(screen.getAllByText('Gabriel S').length).toBeGreaterThanOrEqual(1);
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('40')).toBeInTheDocument();

    // Memória Histórica do Último Campeonato
    expect(screen.getByText('Último Campeonato')).toBeInTheDocument();
    expect(screen.getByText('4° Edição Futlendão')).toBeInTheDocument();
    expect(screen.getByText('Shaktar dos Leks')).toBeInTheDocument();
  });

  it('3. Deve omitir a faixa de memória histórica quando não houver campeonato anterior cadastrado', () => {
    const destaques: RachaHighlightsData = {
      artilheiro: {
        id: 1,
        nome: 'Jogador Exemplo',
        foto_url: null,
        gols: 10,
        jogos: 5,
      },
      mvp: null,
      garcom: null,
    };

    renderWithRouter(
      <RachaHighlightsHero destaques={destaques} ultimoCampeonato={null} />
    );

    expect(screen.getByText('Destaques do Racha')).toBeInTheDocument();
    expect(screen.queryByText('Último Campeonato')).not.toBeInTheDocument();
  });

  it('4. Deve apresentar mensagem apropriada na ausência completa de estatísticas', () => {
    renderWithRouter(
      <RachaHighlightsHero destaques={null} ultimoCampeonato={null} />
    );

    expect(
      screen.getByText('Nenhuma estatística geral registrada até o momento no racha.')
    ).toBeInTheDocument();
  });

  it('5. Deve tratar ausência pontual de artilheiro ou MVP para determinado escopo sem quebrar a UI', () => {
    const destaques: RachaHighlightsData = {
      artilheiro: null,
      mvp: {
        id: 10,
        nome: 'Capitão Solitário',
        foto_url: null,
        total_mvps: 2,
      },
      garcom: null,
    };

    renderWithRouter(
      <RachaHighlightsHero destaques={destaques} ultimoCampeonato={null} />
    );

    expect(screen.getByText('Sem artilheiro registrado')).toBeInTheDocument();
    expect(screen.getByText('Capitão Solitário')).toBeInTheDocument();
    expect(screen.getByText('Sem assistências registradas')).toBeInTheDocument();
  });

  it('6. Deve conter links de navegação para rankings completos', () => {
    const destaques: RachaHighlightsData = {
      artilheiro: { id: 1, nome: 'Atacante', foto_url: null, gols: 12 },
      mvp: { id: 2, nome: 'Craque', foto_url: null, total_mvps: 3 },
      garcom: { id: 3, nome: 'Meia', foto_url: null, assistencias: 8 },
    };

    renderWithRouter(
      <RachaHighlightsHero destaques={destaques} ultimoCampeonato={null} />
    );

    expect(screen.getByRole('link', { name: /rankings completos/i })).toHaveAttribute(
      'href',
      '/analytics'
    );
    expect(screen.getByRole('link', { name: /ranking de artilharia/i })).toHaveAttribute(
      'href',
      '/analytics?tab=artilharia'
    );
    expect(screen.getByRole('link', { name: /galeria de mvps/i })).toHaveAttribute(
      'href',
      '/halldafama'
    );
    expect(screen.getByRole('link', { name: /ranking de garçons/i })).toHaveAttribute(
      'href',
      '/analytics?tab=garcons'
    );
  });
});
