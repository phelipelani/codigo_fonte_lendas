import { describe, it, expect } from 'vitest';
import { TimeAtivoPartida } from '../routes/PartidasPage';

describe('PartidasPage — Dinâmica de Permanência de Slots dos Times Vencedores', () => {
  const timeAmareloMock: TimeAtivoPartida = {
    numero: 1,
    nome: 'Time Amarelo',
    cor: 'Amarelo',
    jogadores: [
      {
        id: 10,
        nome: 'Alan',
        time_id: 1,
        time_nome: 'Time Amarelo',
        gols: 2,
        assistencias: 1,
        cartoes_amarelos: 1,
        cartoes_azuis: 0,
        cartoes_vermelhos: 0,
      } as any,
    ],
  };

  const timeAzulMock: TimeAtivoPartida = {
    numero: 2,
    nome: 'Time Azul',
    cor: 'Azul',
    jogadores: [
      {
        id: 20,
        nome: 'Andrei',
        time_id: 2,
        time_nome: 'Time Azul',
        gols: 1,
        assistencias: 0,
        cartoes_amarelos: 0,
        cartoes_azuis: 0,
        cartoes_vermelhos: 0,
      } as any,
    ],
  };

  // Simulação pura da função de transição de slots pós-finalização de partida
  function calcularProximosSlots(
    placar1: number,
    placar2: number,
    currentTime1: TimeAtivoPartida | null,
    currentTime2: TimeAtivoPartida | null,
    goleiro1: number | null,
    goleiro2: number | null
  ) {
    let nextTime1: TimeAtivoPartida | null = null;
    let nextTime2: TimeAtivoPartida | null = null;
    let nextGoleiro1: number | null = null;
    let nextGoleiro2: number | null = null;

    if (placar1 > placar2) {
      // Time 1 venceu: permanece no slot 1 com seu goleiro
      nextTime1 = currentTime1
        ? {
            ...currentTime1,
            jogadores: currentTime1.jogadores.map((j) => ({
              ...j,
              gols: 0,
              assistencias: 0,
              cartoes_amarelos: 0,
              cartoes_azuis: 0,
              cartoes_vermelhos: 0,
            })),
          }
        : null;
      nextGoleiro1 = goleiro1;
      nextTime2 = null;
      nextGoleiro2 = null;
    } else if (placar2 > placar1) {
      // Time 2 venceu: permanece no slot 2 com seu goleiro (sem mover para o slot 1)
      nextTime2 = currentTime2
        ? {
            ...currentTime2,
            jogadores: currentTime2.jogadores.map((j) => ({
              ...j,
              gols: 0,
              assistencias: 0,
              cartoes_amarelos: 0,
              cartoes_azuis: 0,
              cartoes_vermelhos: 0,
            })),
          }
        : null;
      nextGoleiro2 = goleiro2;
      nextTime1 = null;
      nextGoleiro1 = null;
    } else {
      // Empate: ambos saem
      nextTime1 = null;
      nextTime2 = null;
      nextGoleiro1 = null;
      nextGoleiro2 = null;
    }

    return {
      time1: nextTime1,
      time2: nextTime2,
      goleiro1: nextGoleiro1,
      goleiro2: nextGoleiro2,
    };
  }

  it('1. Caso o Time 2 vença (ex: Time Azul 1 x 0 Time Amarelo), Time 2 deve continuar no slot 2 e Time 1 deve sair', () => {
    const res = calcularProximosSlots(0, 1, timeAmareloMock, timeAzulMock, 77, 88);

    // Time 1 deve ter sido esvaziado
    expect(res.time1).toBeNull();
    expect(res.goleiro1).toBeNull();

    // Time 2 deve permanecer no slot 2
    expect(res.time2).not.toBeNull();
    expect(res.time2?.nome).toBe('Time Azul');
    expect(res.time2?.numero).toBe(2);
    expect(res.goleiro2).toBe(88);

    // Os gols e cartões do Time 2 devem ter sido resetados para a nova partida
    expect(res.time2?.jogadores[0].gols).toBe(0);
    expect(res.time2?.jogadores[0].assistencias).toBe(0);
    expect(res.time2?.jogadores[0].cartoes_amarelos).toBe(0);
  });

  it('2. Caso o Time 1 vença (ex: Time Amarelo 2 x 0 Time Azul), Time 1 permanece no slot 1 e Time 2 sai', () => {
    const res = calcularProximosSlots(2, 0, timeAmareloMock, timeAzulMock, 77, 88);

    // Time 2 deve ter sido esvaziado
    expect(res.time2).toBeNull();
    expect(res.goleiro2).toBeNull();

    // Time 1 permanece no slot 1
    expect(res.time1).not.toBeNull();
    expect(res.time1?.nome).toBe('Time Amarelo');
    expect(res.time1?.numero).toBe(1);
    expect(res.goleiro1).toBe(77);

    // Estatísticas locais resetadas para 0
    expect(res.time1?.jogadores[0].gols).toBe(0);
  });

  it('3. Caso haja empate (ex: 1 x 1), ambos os times saem para rodízio da mesa', () => {
    const res = calcularProximosSlots(1, 1, timeAmareloMock, timeAzulMock, 77, 88);

    expect(res.time1).toBeNull();
    expect(res.time2).toBeNull();
    expect(res.goleiro1).toBeNull();
    expect(res.goleiro2).toBeNull();
  });
});
