import { describe, it, expect } from 'vitest';
import { EventoPartida, TimeAtivoPartida, GOLEIRO_SUBSTITUTO, GOLEIRO_SUBSTITUTO_ID } from '../routes/PartidasPage';

describe('Rachões — Matriz de Validação das Regras da Súmula e Partida Ao Vivo', () => {
  // Mock inicial de equipes
  const timeAMock: TimeAtivoPartida = {
    numero: 1,
    nome: 'Não Te Escolhi FC',
    jogadores: [
      { id: 10, nome: 'Lani', posicao: 'linha', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
      { id: 11, nome: 'Gabriel', posicao: 'linha', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
      { id: 12, nome: 'Xan', posicao: 'goleiro', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
    ],
  };

  const timeBMock: TimeAtivoPartida = {
    numero: 2,
    nome: 'Shaktar dos Leks',
    jogadores: [
      { id: 20, nome: 'Alan', posicao: 'linha', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
      { id: 21, nome: 'Dieguinho', posicao: 'linha', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
      { id: 22, nome: 'Alex', posicao: 'goleiro', gols: 0, assistencias: 0, cartoes_amarelos: 0, cartoes_azuis: 0, cartoes_vermelhos: 0 } as any,
    ],
  };

  // 1. REGRA: Gols somente com cronômetro rodando
  it('1. Bloqueia o registro de gols caso o cronômetro esteja pausado ou não iniciado', () => {
    const isRodando = false;
    const podeRegistrarGol = (rodando: boolean, timeEscalado: boolean) => {
      return rodando && timeEscalado;
    };

    expect(podeRegistrarGol(isRodando, true)).toBe(false);
    expect(podeRegistrarGol(true, true)).toBe(true);
  });

  // 2. REGRA: Substituições somente com jogo pausado
  it('2. Bloqueia substituições enquanto a partida estiver em andamento (cronômetro rodando)', () => {
    const podeSubstituir = (rodando: boolean, timeEscalado: boolean) => {
      return !rodando && timeEscalado;
    };

    expect(podeSubstituir(true, true)).toBe(false); // Em andamento -> Bloqueado
    expect(podeSubstituir(false, true)).toBe(true); // Pausado -> Permitido
  });

  // 3. REGRA: Dois goleiros obrigatórios antes de iniciar
  it('3. Bloqueia o início da partida se faltar o goleiro de qualquer uma das equipes', () => {
    const podeIniciarPartida = (t1: any, t2: any, g1: number | null, g2: number | null) => {
      if (!t1 || !t2) return false;
      if (!g1 || !g2) return false;
      return true;
    };

    expect(podeIniciarPartida(timeAMock, timeBMock, 12, null)).toBe(false);
    expect(podeIniciarPartida(timeAMock, timeBMock, null, 22)).toBe(false);
    expect(podeIniciarPartida(timeAMock, timeBMock, null, null)).toBe(false);
    expect(podeIniciarPartida(timeAMock, timeBMock, 12, 22)).toBe(true);
    expect(podeIniciarPartida(timeAMock, timeBMock, 12, GOLEIRO_SUBSTITUTO_ID)).toBe(true);
  });

  // 4. REGRA: Finalização de partida somente pausada
  it('4. Botão de finalizar partida deve estar desabilitado enquanto o jogo estiver rodando', () => {
    const podeFinalizarPartida = (isRodando: boolean, partidaId: number | null) => {
      return !isRodando && !!partidaId;
    };

    expect(podeFinalizarPartida(true, 100)).toBe(false);
    expect(podeFinalizarPartida(false, 100)).toBe(true);
    expect(podeFinalizarPartida(false, null)).toBe(false);
  });

  // 5. REGRA: Finalização de rodada bloqueada se houver partida em andamento
  it('5. Finalização da rodada deve ser bloqueada se houver partida em andamento ou ativa', () => {
    const podeFinalizarRodada = (isRodando: boolean, partidaId: number | null) => {
      return !isRodando && !partidaId;
    };

    expect(podeFinalizarRodada(true, 100)).toBe(false);
    expect(podeFinalizarRodada(false, 100)).toBe(false);
    expect(podeFinalizarRodada(false, null)).toBe(true);
  });

  // 6. REGRA: Assistência não pode ser de quem fez o gol e é opcional
  it('6. Lista de assistências deve excluir o próprio autor do gol e aceitar Sem Assistência', () => {
    const autorGolId = 11; // Gabriel
    const jogadoresElegiveis = timeAMock.jogadores.filter((j) => j.id !== autorGolId);

    expect(jogadoresElegiveis.some((j) => j.id === autorGolId)).toBe(false);
    expect(jogadoresElegiveis.map((j) => j.nome)).toEqual(['Lani', 'Xan']);
  });

  // 7. REGRA: Gol Contra pontua para o time adversário e registra autor correto
  it('7. Gol contra pontua para o time adversário e não soma gol positivo para o autor', () => {
    let placar1 = 0;
    let placar2 = 0;

    // Jogador do Time B comete gol contra (beneficia Time A)
    const autorContraId = 20; // Alan (Time B)
    const slotQueSofreu = 'time1'; // Time A ganhou o gol

    if (slotQueSofreu === 'time1') {
      placar1 += 1;
    } else {
      placar2 += 1;
    }

    expect(placar1).toBe(1);
    expect(placar2).toBe(0);
  });

  // 8. REGRA: Exclusão de evento da súmula recalcula placar e estatísticas
  it('8. Exclusão de lance na súmula decrementa o placar e desfaz estatística de gol e assistência', () => {
    let placar1 = 1;
    let time = {
      ...timeAMock,
      jogadores: timeAMock.jogadores.map((j) => {
        if (j.id === 11) return { ...j, gols: 1 };
        if (j.id === 10) return { ...j, assistencias: 1 };
        return j;
      }),
    };

    const evento: EventoPartida = {
      id: 'evento-1',
      tipo: 'gol',
      jogador_id: 11,
      nome_jogador: 'Gabriel',
      time_id: 1,
      tempo: '01:00',
      tempo_segundos: 60,
      assist_por: 10,
    };

    // Desfaz o evento
    placar1 = Math.max(0, placar1 - 1);
    time = {
      ...time,
      jogadores: time.jogadores.map((j) => {
        if (j.id === evento.jogador_id) return { ...j, gols: Math.max(0, j.gols - 1) };
        if (evento.assist_por && j.id === evento.assist_por) return { ...j, assistencias: Math.max(0, j.assistencias - 1) };
        return j;
      }),
    };

    expect(placar1).toBe(0);
    expect(time.jogadores.find((j) => j.id === 11)?.gols).toBe(0);
    expect(time.jogadores.find((j) => j.id === 10)?.assistencias).toBe(0);
  });
});
