import { describe, expect, it } from 'vitest';
import {
  calcularTaxaPorPartida,
  compareArtilheiros,
  compareGarcons,
  compareZagueiros,
} from '../rankingTiebreakers';

describe('rankingTiebreakers', () => {
  describe('calcularTaxaPorPartida', () => {
    it('retorna 0 quando jogos <= 0 ou valores inválidos', () => {
      expect(calcularTaxaPorPartida(10, 0)).toBe(0);
      expect(calcularTaxaPorPartida(10, -2)).toBe(0);
      expect(calcularTaxaPorPartida(null, 10)).toBe(0);
      expect(calcularTaxaPorPartida(5, undefined)).toBe(0);
    });

    it('calcula a taxa corretamente com números ou strings numéricas', () => {
      expect(calcularTaxaPorPartida(12, 25)).toBeCloseTo(0.48, 6);
      expect(calcularTaxaPorPartida('12', '30')).toBeCloseTo(0.4, 6);
    });
  });

  describe('compareArtilheiros', () => {
    it('ordena caso real: Mike (12 gols / 25 jogos) fica à frente de Tiago (12 gols / 30 jogos)', () => {
      const jogadores = [
        { nome: 'Tiago', gols: 12, jogos: 30, pontos: 50, assistencias: 5 },
        { nome: 'Matheus', gols: 14, jogos: 28, pontos: 60, assistencias: 4 },
        { nome: 'Mike', gols: 12, jogos: 25, pontos: 45, assistencias: 2 },
      ];

      const ordenados = [...jogadores].sort(compareArtilheiros);
      expect(ordenados.map((j) => j.nome)).toEqual(['Matheus', 'Mike', 'Tiago']);
    });

    it('desempata por pontos e depois por assistências quando gols e % por partida empatam', () => {
      const empatados = [
        { nome: 'Alpha', gols: 10, jogos: 20, pontos: 35, assistencias: 8 },
        { nome: 'Beta', gols: 10, jogos: 20, pontos: 40, assistencias: 2 },
        { nome: 'Gamma', gols: 10, jogos: 20, pontos: 40, assistencias: 6 },
      ];

      const ordenados = [...empatados].sort(compareArtilheiros);
      expect(ordenados.map((j) => j.nome)).toEqual(['Gamma', 'Beta', 'Alpha']);
    });

    it('com 0 gols e número diferente de jogos, taxa é 0 para ambos e desempata por pontos -> assistências', () => {
      const zeroGols = [
        { nome: 'Poucos Jogos', gols: 0, jogos: 5, pontos: 10, assistencias: 1 },
        { nome: 'Mais Pontos', gols: 0, jogos: 15, pontos: 25, assistencias: 0 },
        { nome: 'Mais Assists', gols: 0, jogos: 0, pontos: 25, assistencias: 3 },
      ];

      const ordenados = [...zeroGols].sort(compareArtilheiros);
      expect(ordenados.map((j) => j.nome)).toEqual([
        'Mais Assists',
        'Mais Pontos',
        'Poucos Jogos',
      ]);
    });
  });

  describe('compareGarcons', () => {
    it('desempata por assistências -> % por partida -> pontos -> gols', () => {
      const garcons = [
        { nome: 'Líder Isolado', assistencias: 11, jogos: 20, pontos: 30, gols: 2 },
        { nome: 'Menor %', assistencias: 8, jogos: 20, pontos: 60, gols: 10 },
        { nome: 'Mesma % Menos Pts', assistencias: 8, jogos: 16, pontos: 35, gols: 9 },
        { nome: 'Mesma % Menos Gols', assistencias: 8, jogos: 16, pontos: 42, gols: 3 },
        { nome: 'Vencedor Empate', assistencias: 8, jogos: 16, pontos: 42, gols: 7 },
      ];

      const ordenados = [...garcons].sort(compareGarcons);
      expect(ordenados.map((j) => j.nome)).toEqual([
        'Líder Isolado',
        'Vencedor Empate',
        'Mesma % Menos Gols',
        'Mesma % Menos Pts',
        'Menor %',
      ]);
    });
  });

  describe('compareZagueiros', () => {
    it('desempata por clean_sheets -> % por partida -> pontos -> assistências -> gols', () => {
      const zagueiros = [
        { nome: 'Xerife 1', clean_sheets: 9, jogos: 18, pontos: 40, assistencias: 1, gols: 0 },
        { nome: 'Menor %', clean_sheets: 6, jogos: 15, pontos: 50, assistencias: 5, gols: 3 },
        { nome: 'Menos Pts', clean_sheets: 6, jogos: 10, pontos: 30, assistencias: 6, gols: 2 },
        { nome: 'Menos Assists', clean_sheets: 6, jogos: 10, pontos: 38, assistencias: 2, gols: 4 },
        { nome: 'Mais Assists', clean_sheets: 6, jogos: 10, pontos: 38, assistencias: 4, gols: 1 },
      ];

      const ordenados = [...zagueiros].sort(compareZagueiros);
      expect(ordenados.map((j) => j.nome)).toEqual([
        'Xerife 1',
        'Mais Assists',
        'Menos Assists',
        'Menos Pts',
        'Menor %',
      ]);
    });
  });
});
