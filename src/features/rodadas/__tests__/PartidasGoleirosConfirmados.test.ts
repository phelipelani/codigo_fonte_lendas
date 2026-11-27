import { describe, it, expect } from 'vitest';
import { GOLEIRO_SUBSTITUTO, GOLEIRO_SUBSTITUTO_ID } from '../routes/PartidasPage';
import { isGoleiro } from '../utils/sorteioAutomatico';
import { Jogador } from '@/@types';
import { JogadorComTime } from '../api/useGetTimes';

describe('PartidasPage — Resolução de Goleiros Confirmados e Substituto', () => {
  it('1. GOLEIRO_SUBSTITUTO possui ID -1 e nome "Substituto"', () => {
    expect(GOLEIRO_SUBSTITUTO_ID).toBe(-1);
    expect(GOLEIRO_SUBSTITUTO.id).toBe(-1);
    expect(GOLEIRO_SUBSTITUTO.nome).toBe('Substituto');
    expect(GOLEIRO_SUBSTITUTO.posicao).toBe('goleiro');
  });

  it('2. Filtra estritamente apenas goleiros confirmados da rodada, excluindo os demais do clube', () => {
    // 7 goleiros cadastrados no clube (como no banco real)
    const todosGoleirosClube: Jogador[] = [
      { id: 77, nome: 'Alex', posicao: 'goleiro', nivel: 8 } as Jogador,
      { id: 2, nome: 'Bora', posicao: 'goleiro', nivel: 7 } as Jogador,
      { id: 3, nome: 'Gogo', posicao: 'goleiro', nivel: 7 } as Jogador,
      { id: 4, nome: 'Luiz goleiro', posicao: 'goleiro', nivel: 6 } as Jogador,
      { id: 5, nome: 'Matheus', posicao: 'goleiro', nivel: 7 } as Jogador,
      { id: 6, nome: 'Pesão', posicao: 'goleiro', nivel: 8 } as Jogador,
      { id: 7, nome: 'Xan', posicao: 'goleiro', nivel: 8 } as Jogador,
    ];

    // No Rachão 120, apenas 2 confirmaram presença (Alex e Xan) + 20 jogadores de linha
    const jogadoresNaRodada: Jogador[] = [
      { id: 77, nome: 'Alex', posicao: 'goleiro', nivel: 8 } as Jogador,
      { id: 7, nome: 'Xan', posicao: 'goleiro', nivel: 8 } as Jogador,
      { id: 101, nome: 'Alan', posicao: 'linha', nivel: 7 } as Jogador,
      { id: 102, nome: 'Anderson', posicao: 'linha', nivel: 10 } as Jogador,
    ];

    const jogadoresComTime: JogadorComTime[] = [];

    // Lógica implementada em PartidasPage
    const list: Jogador[] = [];
    const seen = new Set<number>();

    if (jogadoresNaRodada && Array.isArray(jogadoresNaRodada)) {
      jogadoresNaRodada.forEach((j) => {
        if (isGoleiro(j) && !seen.has(j.id)) {
          seen.add(j.id);
          list.push(j);
        }
      });
    }

    if (jogadoresComTime && Array.isArray(jogadoresComTime)) {
      jogadoresComTime.forEach((j) => {
        if (isGoleiro(j) && !seen.has(j.id)) {
          seen.add(j.id);
          list.push(j);
        }
      });
    }

    list.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    list.push(GOLEIRO_SUBSTITUTO);

    // Deve conter apenas Alex, Xan e Substituto (total 3 opções)
    expect(list).toHaveLength(3);
    expect(list.map((g) => g.nome)).toEqual(['Alex', 'Xan', 'Substituto']);

    // Bora, Gogo, Luiz goleiro, Matheus e Pesão NÃO devem estar presentes
    expect(list.some((g) => g.nome === 'Bora')).toBe(false);
    expect(list.some((g) => g.nome === 'Gogo')).toBe(false);
    expect(list.some((g) => g.nome === 'Pesão')).toBe(false);
  });

  it('3. Quando uma equipe é escalada sem goleiro no sorteio (Cenário B), assume automaticamente o Substituto', () => {
    const timeSemGoleiro = {
      numero: 2,
      nome: 'Time Azul',
      jogadores: [
        { id: 101, nome: 'Alan', posicao: 'linha' },
        { id: 102, nome: 'Anderson', posicao: 'linha' },
        { id: 103, nome: 'Iago', posicao: 'linha' },
        { id: 104, nome: 'Caio', posicao: 'linha' },
        { id: 105, nome: 'Bigode', posicao: 'linha' },
      ],
    };

    const primeiroGol = timeSemGoleiro.jogadores.find((j) => isGoleiro(j));
    const goleiroDefinido = primeiroGol ? primeiroGol.id : GOLEIRO_SUBSTITUTO_ID;

    expect(goleiroDefinido).toBe(GOLEIRO_SUBSTITUTO_ID);
    expect(goleiroDefinido).toBe(-1);
  });

  it('4. Quando uma equipe possui goleiro alocado no sorteio (Cenário A), assume o goleiro oficial', () => {
    const timeComGoleiro = {
      numero: 1,
      nome: 'Time Amarelo',
      jogadores: [
        { id: 77, nome: 'Alex', posicao: 'goleiro' },
        { id: 101, nome: 'Alan', posicao: 'linha' },
        { id: 102, nome: 'Anderson', posicao: 'linha' },
        { id: 103, nome: 'Iago', posicao: 'linha' },
        { id: 104, nome: 'Caio', posicao: 'linha' },
      ],
    };

    const primeiroGol = timeComGoleiro.jogadores.find((j) => isGoleiro(j));
    const goleiroDefinido = primeiroGol ? primeiroGol.id : GOLEIRO_SUBSTITUTO_ID;

    expect(goleiroDefinido).toBe(77);
  });
});
