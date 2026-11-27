// Arquivo: src/features/rodadas/utils/sorteioAutomatico.ts
//
// Algoritmo oficial de distribuição equilibrada do FutLendas.
// Categorias estritamente independentes:
//   - Categoria A (Goleiros): Exclusiva para preencher vagas de goleiro.
//   - Categoria B (Linha): Submetida ao algoritmo de balanceamento por Overall, Craques e Pés de Rato.
// Regras de distribuição:
//   - Cenário A (G = N): 1 goleiro por equipe, distribuído separadamente antes da linha.
//   - Cenário B (G != N): Nenhum goleiro alocado automaticamente; permanecem disponíveis em lista separada.

import { Jogador } from '@/@types';
import { getBalancingScore, getOfficialOverall } from './overallResolver';

export type PosicaoOficial = 'goleiro' | 'linha';

export interface JogadorComMarcacoes extends Jogador {
  is_craque?: boolean;
  is_pe_de_rato?: boolean;
  overall_snapshot?: number | null;
  posicao_efetiva?: 'goleiro' | 'linha';
}

export interface TimeSorteadoBalanceado {
  numero: number;
  nome: string;
  jogadores: JogadorComMarcacoes[];
  goleiro?: JogadorComMarcacoes | null;
  linha: JogadorComMarcacoes[];
  somaOverall: number; // Considera apenas atletas de linha
  mediaOverall: number; // Considera apenas atletas de linha
  somaOverallLinha: number;
  mediaOverallLinha: number;
  qtdCraques: number;
  qtdPesDeRato: number;
  qtdGoleiros: number;
  qtdRecuados: number;
  qtdSemAvaliacao: number;
}

export interface SorteioBalanceadoResultado {
  times: TimeSorteadoBalanceado[];
  metricas: {
    totalJogadores: number;
    jogadoresPorTime: number;
    qtdTimes: number;
    maiorMedia: number;
    menorMedia: number;
    diferencaMedia: number;
    dispersaoStatus: 'excelente' | 'equilibrado' | 'atencao';
  };
  avisos: string[];
  sobras: JogadorComMarcacoes[];
  goleirosNaoAlocados: JogadorComMarcacoes[];
}

/**
 * Identifica a posição oficial do jogador a partir do campo permanente do cadastro.
 * Nunca utiliza nome, apelido ou fotografia.
 */
export function getPosicaoOficial(jogador: { posicao?: string | null }): PosicaoOficial | 'invalida' {
  if (!jogador || typeof jogador.posicao !== 'string') {
    return 'invalida';
  }
  const clean = jogador.posicao.trim().toLowerCase();
  if (clean === 'goleiro' || clean === 'gk' || clean === 'gol') {
    return 'goleiro';
  }
  if (clean === 'linha' || clean === 'lin' || clean === 'jogador') {
    return 'linha';
  }
  return 'invalida';
}

export function isGoleiro(jogador: { posicao?: string | null }): boolean {
  return getPosicaoOficial(jogador) === 'goleiro';
}

export function isJogadorLinha(jogador: { posicao?: string | null }): boolean {
  return getPosicaoOficial(jogador) === 'linha';
}

/**
 * Embaralha array com Fisher-Yates
 */
function shuffle<T>(arr: T[]): T[] {
  const result = [...arr];
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [result[i], result[j]] = [result[j], result[i]];
  }
  return result;
}

/**
 * Recalcula métricas e estatísticas de um time.
 * REGRA MANDATÓRIA: O Overall, a média e a soma das equipes consideram exclusivamente
 * os jogadores de linha ao avaliar o balanceamento de linha. Goleiros não pontuam aqui.
 */
export function calcularMetricasTime(
  jogadores: JogadorComMarcacoes[],
  numero: number,
  nome?: string
): TimeSorteadoBalanceado {
  let somaLinha = 0;
  let craques = 0;
  let pes = 0;
  let goleirosCount = 0;
  let recuados = 0;
  let semAvaliacao = 0;

  const jogadoresLinha = jogadores.filter((j) => !isGoleiro(j));
  const goleiros = jogadores.filter((j) => isGoleiro(j));

  jogadoresLinha.forEach((j) => {
    const res = getOfficialOverall(j);
    if (res.hasOverall && res.nivel !== null) {
      somaLinha += res.nivel;
    } else {
      semAvaliacao++;
      somaLinha += 5.0; // Padrão neutro para ponderação da linha
    }

    if (j.is_craque) craques++;
    if (j.is_pe_de_rato) pes++;
    if (j.joga_recuado) recuados++;
  });

  goleiros.forEach((g) => {
    goleirosCount++;
    if (g.is_craque) craques++;
    if (g.is_pe_de_rato) pes++;
  });

  const mediaLinha = jogadoresLinha.length > 0 ? Number((somaLinha / jogadoresLinha.length).toFixed(1)) : 0;
  const goleiro = goleiros.length > 0 ? goleiros[0] : null;

  return {
    numero,
    nome: nome || `Time ${numero}`,
    jogadores,
    goleiro,
    linha: jogadoresLinha,
    somaOverall: Number(somaLinha.toFixed(1)),
    mediaOverall: mediaLinha,
    somaOverallLinha: Number(somaLinha.toFixed(1)),
    mediaOverallLinha: mediaLinha,
    qtdCraques: craques,
    qtdPesDeRato: pes,
    qtdGoleiros: goleirosCount,
    qtdRecuados: recuados,
    qtdSemAvaliacao: semAvaliacao,
  };
}

/**
 * Executa o sorteio balanceado com categorias estritamente independentes.
 *
 * @param jogadoresInput Lista de participantes (goleiros e jogadores de linha)
 * @param jogadoresPorTime Quantidade total de atletas por time configurada (ex: 5 em futsal/society)
 * @param numTimesConfig Quantidade de equipes configurada (N). Se omitido, deduzida pelo tamanho do plantel.
 * @param linhasPorTimeConfig Quantidade de vagas de linha por equipe. Se omitido, (jogadoresPorTime - 1).
 */
export function sorteiarTimesAutomatico(
  jogadoresInput: JogadorComMarcacoes[],
  jogadoresPorTime: number,
  numTimesConfig?: number,
  linhasPorTimeConfig?: number
): SorteioBalanceadoResultado {
  const avisos: string[] = [];

  // Deduplicação estrita de participantes pelo ID permanente
  const uniqueMap = new Map<number, JogadorComMarcacoes>();
  jogadoresInput.forEach((j) => {
    if (j && j.id && !uniqueMap.has(j.id)) {
      uniqueMap.set(j.id, { ...j });
    }
  });

  const jogadores = Array.from(uniqueMap.values());
  const totalJogadores = jogadores.length;

  // 1. SEPARAÇÃO ESTRITA EM CATEGORIAS INDEPENDENTES
  const goleiros: JogadorComMarcacoes[] = [];
  const jogadoresLinha: JogadorComMarcacoes[] = [];
  const posicoesInvalidas: JogadorComMarcacoes[] = [];

  jogadores.forEach((j) => {
    const pos = getPosicaoOficial(j);
    if (pos === 'goleiro') {
      goleiros.push({ ...j, posicao_efetiva: 'goleiro' });
    } else if (pos === 'linha') {
      jogadoresLinha.push({ ...j, posicao_efetiva: 'linha' });
    } else {
      posicoesInvalidas.push(j);
    }
  });

  if (posicoesInvalidas.length > 0) {
    avisos.push(
      `${posicoesInvalidas.length} atleta(s) possuem posição indefinida ou inconsistente no cadastro (${posicoesInvalidas
        .map((p) => p.nome)
        .join(', ')}). Eles não foram classificados como jogadores de linha nem como goleiros.`
    );
  }

  // 2. Determinação de N (quantidade de times) e vagas de linha
  let N = 0;
  if (numTimesConfig && numTimesConfig > 0) {
    N = numTimesConfig;
  } else if (jogadoresPorTime > 0) {
    N = Math.floor(totalJogadores / jogadoresPorTime);
  }

  // Vagas de linha por equipe:
  // Se linhasPorTimeConfig for passado, respeita.
  // Caso contrário, cada time pode receber até jogadoresPorTime (se não tiver goleiro alocado)
  // ou (jogadoresPorTime - 1) se já tiver goleiro alocado, garantindo que o time atinja o tamanho configurado.
  const getMaxLinhaDoTime = (tIdx: number) => {
    if (linhasPorTimeConfig && linhasPorTimeConfig > 0) {
      return linhasPorTimeConfig;
    }
    const temGoleiro = times[tIdx]?.some((j) => j.posicao_efetiva === 'goleiro');
    return temGoleiro ? Math.max(1, jogadoresPorTime - 1) : Math.max(1, jogadoresPorTime);
  };

  if (N < 2) {
    return {
      times: [],
      metricas: {
        totalJogadores,
        jogadoresPorTime,
        qtdTimes: 0,
        maiorMedia: 0,
        menorMedia: 0,
        diferencaMedia: 0,
        dispersaoStatus: 'atencao',
      },
      avisos: [
        `Quantidade de jogadores insuficiente (${totalJogadores}) para formar ao menos 2 times de ${jogadoresPorTime} atletas.`,
      ],
      sobras: jogadores,
      goleirosNaoAlocados: goleiros,
    };
  }

  const times: JogadorComMarcacoes[][] = Array.from({ length: N }, () => []);
  const alocadosIds = new Set<number>();
  const goleirosNaoAlocados: JogadorComMarcacoes[] = [];

  // Helper com checagem defensiva estrita
  const addPlayerToTeam = (timeIdx: number, p: JogadorComMarcacoes, posicaoEfetiva: 'goleiro' | 'linha') => {
    if (posicaoEfetiva === 'linha' && isGoleiro(p)) {
      throw new Error(`Violação de categoria: Atleta ${p.nome} é goleiro e não pode ocupar vaga de linha.`);
    }
    if (posicaoEfetiva === 'goleiro' && !isGoleiro(p)) {
      throw new Error(`Violação de categoria: Atleta ${p.nome} não é goleiro e não pode ocupar vaga de goleiro.`);
    }
    if (alocadosIds.has(p.id)) {
      throw new Error(`Duplicidade de atleta: Atleta ${p.nome} (ID ${p.id}) já foi alocado em uma equipe.`);
    }

    times[timeIdx].push({ ...p, posicao_efetiva: posicaoEfetiva });
    alocadosIds.add(p.id);
  };

  const countLinhaNoTime = (tIdx: number) => times[tIdx].filter((j) => j.posicao_efetiva === 'linha').length;

  // 3. REGRA DE DISTRIBUIÇÃO DOS GOLEIROS (G vs N)
  const G = goleiros.length;
  if (G === N && N > 0) {
    // Cenário A — G = N:
    // Exatamente um goleiro por equipe, distribuído separadamente antes do balanceamento de linha
    const shufGoleiros = shuffle(goleiros);
    const ordemTimesGoleiros = shuffle([...Array(N).keys()]);
    for (let i = 0; i < N; i++) {
      addPlayerToTeam(ordemTimesGoleiros[i], shufGoleiros[i], 'goleiro');
    }
  } else {
    // Cenário B — G diferente de N (G != N):
    // Nenhum goleiro alocado automaticamente; permanecem disponíveis em lista separada
    goleiros.forEach((g) => goleirosNaoAlocados.push(g));

    if (G === 0) {
      avisos.push(
        `Nenhum goleiro disponível para as ${N} equipes. As vagas de goleiro permanecerão abertas para atribuição manual.`
      );
    } else {
      avisos.push(
        `Existem ${G} goleiro(s) disponível(is) para ${N} equipes. Como a quantidade é diferente do número de times (${N}), nenhum goleiro foi alocado automaticamente. Atribua os goleiros manualmente ou ajuste as equipes.`
      );
    }
  }

  // 4. DISTRIBUIÇÃO DE JOGADORES DE LINHA (CATEGORIA B)
  // DEFESA MANDATÓRIA: Candidatos para linha são ESTRITAMENTE jogadores de linha válidos
  const candidatosLinha: JogadorComMarcacoes[] = jogadoresLinha.filter((j) => {
    if (isGoleiro(j)) return false; // NUNCA permite goleiro
    if (alocadosIds.has(j.id)) return false;
    return isJogadorLinha(j);
  });

  if (candidatosLinha.length === 0) {
    avisos.push('Nenhum jogador de linha disponível para compor as equipes.');
  }

  // Craques e Pés de Rato de linha
  const craquesLinha = candidatosLinha.filter((j) => !!j.is_craque);
  const pesDeRatoLinha = candidatosLinha.filter((j) => !!j.is_pe_de_rato);
  const semAvaliacaoLinha = candidatosLinha.filter((j) => !getOfficialOverall(j).hasOverall);

  if (craquesLinha.length > N) {
    avisos.push(
      `${craquesLinha.length} craques marcados para ${N} times: ${N} foram distribuídos (1 por equipe) e ${craquesLinha.length - N} no balanceamento geral.`
    );
  } else if (craquesLinha.length > 0 && craquesLinha.length < N) {
    avisos.push(
      `${craquesLinha.length} craque(s) distribuído(s) entre os ${N} times. ${N - craquesLinha.length} equipe(s) não possuem atleta com essa marcação.`
    );
  }

  if (pesDeRatoLinha.length > N) {
    avisos.push(
      `${pesDeRatoLinha.length} pés de rato marcados para ${N} times: ${N} foram distribuídos (1 por equipe) e ${pesDeRatoLinha.length - N} no balanceamento geral.`
    );
  } else if (pesDeRatoLinha.length > 0 && pesDeRatoLinha.length < N) {
    avisos.push(
      `${pesDeRatoLinha.length} pé(s) de rato distribuído(s). ${N - pesDeRatoLinha.length} equipe(s) ficaram sem essa marcação.`
    );
  }

  if (semAvaliacaoLinha.length > 0) {
    avisos.push(
      `${semAvaliacaoLinha.length} jogador(es) sem avaliação oficial foram ponderados pelo nível neutro (5.0) para garantir o balanceamento numérico.`
    );
  }

  // FASE 2: Distribuição de Craques de linha (1 por equipe)
  const craquesNaoAlocados = shuffle(craquesLinha.filter((c) => !alocadosIds.has(c.id)));
  const ordemCraques = shuffle([...Array(N).keys()]);
  let craqueIdx = 0;
  for (const tIdx of ordemCraques) {
    if (craqueIdx >= craquesNaoAlocados.length) break;
    if (countLinhaNoTime(tIdx) < getMaxLinhaDoTime(tIdx)) {
      addPlayerToTeam(tIdx, craquesNaoAlocados[craqueIdx++], 'linha');
    }
  }

  // FASE 3: Distribuição de Pés de Rato de linha (1 por equipe)
  const pesNaoAlocados = shuffle(pesDeRatoLinha.filter((p) => !alocadosIds.has(p.id)));
  const ordemPes = shuffle([...Array(N).keys()]);
  let peIdx = 0;
  for (const tIdx of ordemPes) {
    if (peIdx >= pesNaoAlocados.length) break;
    if (countLinhaNoTime(tIdx) < getMaxLinhaDoTime(tIdx)) {
      addPlayerToTeam(tIdx, pesNaoAlocados[peIdx++], 'linha');
    }
  }

  // FASE 4: Distribuição dos Recuados / Defensores de linha
  const recuadosNaoAlocados = shuffle(
    candidatosLinha.filter((j) => j.joga_recuado && !alocadosIds.has(j.id))
  );
  for (const r of recuadosNaoAlocados) {
    const timesComVaga = times
      .map((t, idx) => ({
        idx,
        countRecuados: t.filter((x) => x.joga_recuado && x.posicao_efetiva === 'linha').length,
        lenLinha: countLinhaNoTime(idx),
      }))
      .filter((t) => t.lenLinha < getMaxLinhaDoTime(t.idx))
      .sort((a, b) => a.countRecuados - b.countRecuados);

    if (timesComVaga.length > 0) {
      addPlayerToTeam(timesComVaga[0].idx, r, 'linha');
    }
  }

  // FASE 5: Preenchimento Balanceado dos Restantes de Linha (Serpentine / Min Score)
  const scoreOf = (p: JogadorComMarcacoes) => getBalancingScore(p, 5.0);

  const restantesLinha = candidatosLinha
    .filter((j) => !alocadosIds.has(j.id))
    .sort((a, b) => scoreOf(b) - scoreOf(a)); // Maiores scores primeiro

  for (const p of restantesLinha) {
    const timesComVaga = times
      .map((t, idx) => {
        const sumLinha = t
          .filter((x) => x.posicao_efetiva === 'linha')
          .reduce((acc, curr) => acc + scoreOf(curr), 0);
        return { idx, sumLinha, lenLinha: countLinhaNoTime(idx) };
      })
      .filter((t) => t.lenLinha < getMaxLinhaDoTime(t.idx))
      .sort((a, b) => a.sumLinha - b.sumLinha);

    if (timesComVaga.length > 0) {
      const menorPontuacao = timesComVaga[0].sumLinha;
      const empatados = timesComVaga.filter((t) => Math.abs(t.sumLinha - menorPontuacao) < 0.1);
      const escolhido = empatados[Math.floor(Math.random() * empatados.length)];
      addPlayerToTeam(escolhido.idx, p, 'linha');
    }
  }

  // Sobras e excedentes de linha
  const sobrasLinha = candidatosLinha.filter((j) => !alocadosIds.has(j.id));
  if (sobrasLinha.length > 0) {
    avisos.push(
      `${sobrasLinha.length} jogador(es) de linha excedente(s) não foram alocados para manter os times no tamanho oficial configurado.`
    );
  }

  const todasSobras: JogadorComMarcacoes[] = [
    ...sobrasLinha,
    ...goleirosNaoAlocados,
    ...posicoesInvalidas,
  ];

  // 5. Formatação dos times e cálculo de métricas
  const timesFormatados: TimeSorteadoBalanceado[] = times.map((t, idx) => {
    const goleiroNoTime = t.find((j) => j.posicao_efetiva === 'goleiro') || null;
    const linhaNoTime = shuffle(t.filter((j) => j.posicao_efetiva === 'linha'));
    const elencoFinal = goleiroNoTime ? [goleiroNoTime, ...linhaNoTime] : linhaNoTime;

    const metricasTime = calcularMetricasTime(elencoFinal, idx + 1);
    return {
      ...metricasTime,
      goleiro: goleiroNoTime,
      linha: linhaNoTime,
    };
  });

  // Métricas de dispersão global da linha
  const medias = timesFormatados.map((t) => t.mediaOverall);
  const maiorMedia = Math.max(...medias, 0);
  const menorMedia = Math.min(...medias, 0);
  const diferencaMedia = Number((maiorMedia - menorMedia).toFixed(1));

  let dispersaoStatus: 'excelente' | 'equilibrado' | 'atencao' = 'excelente';
  if (diferencaMedia > 1.2) {
    dispersaoStatus = 'atencao';
  } else if (diferencaMedia > 0.6) {
    dispersaoStatus = 'equilibrado';
  }

  const totalAlocados = alocadosIds.size;

  return {
    times: timesFormatados,
    metricas: {
      totalJogadores: totalAlocados,
      jogadoresPorTime,
      qtdTimes: N,
      maiorMedia,
      menorMedia,
      diferencaMedia,
      dispersaoStatus,
    },
    avisos,
    sobras: todasSobras,
    goleirosNaoAlocados,
  };
}
