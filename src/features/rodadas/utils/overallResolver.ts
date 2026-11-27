// Arquivo: src/features/rodadas/utils/overallResolver.ts
//
// Fonte oficial de resolução de Overall permanente e validação de atletas
// para o módulo Rachões do FutLendas.

import { Jogador } from '@/@types';

export interface OverallResult {
  hasOverall: boolean;
  nivel: number | null;
  ovr: number | null;
  label: string;
}

/**
 * Resolução do Overall Oficial do atleta permanente.
 *
 * Regras:
 * - Se jogador.nivel for um número positivo (1 a 10):
 *     nivel: jogador.nivel (escala 1-10)
 *     ovr: 75 + (nivel * 2), limitado a 99 (padrão oficial de Analytics/PlayerHero)
 *     label: Nível numérico oficial (ex: "7" ou "89")
 * - Se jogador.overall_snapshot estiver presente (registro histórico de rodada):
 *     preserva o valor histórico registrado no evento.
 * - Se o atleta não possuir avaliação válida (nulo, zero, indefinido ou inválido):
 *     hasOverall = false
 *     label = "Sem avaliação"
 *     NÃO inventa nota fictícia nem trata silenciosamente como jogador avaliado.
 */
export function getOfficialOverall(jogador: Partial<Jogador> & { overall_snapshot?: number | null }): OverallResult {
  // 1. Fotografia histórica (quando inspecionando evento passado)
  if (jogador.overall_snapshot !== undefined && jogador.overall_snapshot !== null && jogador.overall_snapshot > 0) {
    const ovr = jogador.overall_snapshot <= 10
      ? Math.min(99, 75 + (jogador.overall_snapshot * 2))
      : Math.min(99, jogador.overall_snapshot);

    return {
      hasOverall: true,
      nivel: jogador.overall_snapshot <= 10 ? jogador.overall_snapshot : Math.round((jogador.overall_snapshot - 75) / 2),
      ovr,
      label: String(jogador.overall_snapshot <= 10 ? jogador.overall_snapshot : ovr),
    };
  }

  // 2. Cadastro permanente oficial (jogadores.nivel)
  const nivel = Number(jogador.nivel);
  if (!isNaN(nivel) && nivel > 0 && nivel <= 10) {
    const ovr = Math.min(99, 75 + (nivel * 2));
    return {
      hasOverall: true,
      nivel,
      ovr,
      label: String(nivel),
    };
  }

  // 3. Sem avaliação válida
  return {
    hasOverall: false,
    nivel: null,
    ovr: null,
    label: 'Sem avaliação',
  };
}

/**
 * Nota matemática para cálculo de balanceamento algorítmico.
 * Para jogadores sem avaliação válida, aplica a política oficial documentada:
 * utiliza a mediana padrão do grupo ou neutro (5.0), mas mantendo o atleta
 * devidamente sinalizado como 'Sem avaliação' na interface.
 */
export function getBalancingScore(jogador: Partial<Jogador> & { overall_snapshot?: number | null }, fallbackMedian: number = 5.0): number {
  const resolved = getOfficialOverall(jogador);
  if (resolved.hasOverall && resolved.nivel !== null) {
    return resolved.nivel;
  }
  return fallbackMedian;
}
