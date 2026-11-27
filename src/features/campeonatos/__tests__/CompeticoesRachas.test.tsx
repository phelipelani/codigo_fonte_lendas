// Arquivo: src/features/campeonatos/__tests__/CompeticoesRachas.test.tsx
import React from 'react';
import { render, screen } from '@testing-library/react';
import { BrowserRouter } from 'react-router-dom';
import { describe, it, expect } from 'vitest';
import { ChampionshipSummary } from '../components/home/ChampionshipSummary';
import { ActiveChampionshipCard } from '../components/home/ActiveChampionshipCard';
import { ChampionshipFilters } from '../components/home/ChampionshipFilters';

describe('Etapa 5: Competições e Rachas - Integridade de Componentes', () => {
  it('1. ChampionshipSummary deve exibir os 4 KPIs com os valores fornecidos', () => {
    render(
      <ChampionshipSummary
        total={10}
        ativos={4}
        finalizados={5}
        inscricoes={1}
      />
    );

    expect(screen.getByText('Total')).toBeInTheDocument();
    expect(screen.getByText('10')).toBeInTheDocument();
    expect(screen.getByText('Ativos')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('Finalizados')).toBeInTheDocument();
    expect(screen.getByText('5')).toBeInTheDocument();
    expect(screen.getByText('Inscrições')).toBeInTheDocument();
    expect(screen.getByText('1')).toBeInTheDocument();
  });

  it('2. ActiveChampionshipCard deve exibir nome, formato e link de gerenciamento', () => {
    const mockCamp = {
      id: 99,
      nome: 'Copa dos Campeões 2026',
      formato: 'copa',
      num_times: 8,
      total_rodadas: 3,
      rodadas_completas: 1,
      data: '2026-11-01',
    };

    render(
      <BrowserRouter>
        <ActiveChampionshipCard campeonato={mockCamp} index={0} />
      </BrowserRouter>
    );

    expect(screen.getByText('Copa dos Campeões 2026')).toBeInTheDocument();
    expect(screen.getByText('Em andamento')).toBeInTheDocument();
    expect(screen.getByText('Gerenciar Campeonato')).toBeInTheDocument();
  });

  it('3. ChampionshipFilters deve renderizar campo de busca e filtros de status', () => {
    render(
      <ChampionshipFilters
        busca=""
        setBusca={() => {}}
        status="todos"
        setStatus={() => {}}
        formato="todos"
        setFormato={() => {}}
        ordem="recentes"
        setOrdem={() => {}}
      />
    );

    expect(screen.getByPlaceholderText('Buscar campeonato...')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Todos os Status')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Todos os Formatos')).toBeInTheDocument();
  });
});
