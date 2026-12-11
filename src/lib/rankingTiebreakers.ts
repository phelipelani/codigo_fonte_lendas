/**
 * Critérios oficiais de desempate para rankings de Artilheiros, Garçons e Zagueiros.
 */

export interface PlayerRankingEntry {
  gols?: number | string | null;
  assistencias?: number | string | null;
  clean_sheets?: number | string | null;
  jogos?: number | string | null;
  pontos?: number | string | null;
}

const EPSILON = 1e-9;

function toNum(value: number | string | null | undefined): number {
  const n = Number(value ?? 0);
  return Number.isFinite(n) ? n : 0;
}

function compareDesc(a: number, b: number, epsilon = 0): number {
  const diff = b - a;
  if (epsilon > 0) {
    return Math.abs(diff) > epsilon ? diff : 0;
  }
  return diff;
}

/**
 * Calcula a média/taxa por partida (`valor / jogos`).
 * Retorna `0` quando `jogos <= 0` ou os valores não forem numéricos válidos.
 */
export function calcularTaxaPorPartida(
  valor: number | string | null | undefined,
  jogos: number | string | null | undefined,
): number {
  const v = toNum(valor);
  const j = toNum(jogos);
  if (j <= 0) return 0;
  return v / j;
}

/**
 * Artilheiros: Gols -> % por partida -> Pontos -> Assistências.
 */
export function compareArtilheiros(
  a: PlayerRankingEntry,
  b: PlayerRankingEntry,
): number {
  const aGols = toNum(a.gols);
  const bGols = toNum(b.gols);
  return (
    compareDesc(aGols, bGols) ||
    compareDesc(
      calcularTaxaPorPartida(aGols, a.jogos),
      calcularTaxaPorPartida(bGols, b.jogos),
      EPSILON,
    ) ||
    compareDesc(toNum(a.pontos), toNum(b.pontos), EPSILON) ||
    compareDesc(toNum(a.assistencias), toNum(b.assistencias))
  );
}

/**
 * Garçons (Assistências): Assistências -> % por partida -> Pontos -> Gols.
 */
export function compareGarcons(
  a: PlayerRankingEntry,
  b: PlayerRankingEntry,
): number {
  const aAss = toNum(a.assistencias);
  const bAss = toNum(b.assistencias);
  return (
    compareDesc(aAss, bAss) ||
    compareDesc(
      calcularTaxaPorPartida(aAss, a.jogos),
      calcularTaxaPorPartida(bAss, b.jogos),
      EPSILON,
    ) ||
    compareDesc(toNum(a.pontos), toNum(b.pontos), EPSILON) ||
    compareDesc(toNum(a.gols), toNum(b.gols))
  );
}

/**
 * Zagueiros (Xerife / Clean Sheets): Clean Sheets -> % por partida -> Pontos -> Assistências -> Gols.
 */
export function compareZagueiros(
  a: PlayerRankingEntry,
  b: PlayerRankingEntry,
): number {
  const aCs = toNum(a.clean_sheets);
  const bCs = toNum(b.clean_sheets);
  return (
    compareDesc(aCs, bCs) ||
    compareDesc(
      calcularTaxaPorPartida(aCs, a.jogos),
      calcularTaxaPorPartida(bCs, b.jogos),
      EPSILON,
    ) ||
    compareDesc(toNum(a.pontos), toNum(b.pontos), EPSILON) ||
    compareDesc(toNum(a.assistencias), toNum(b.assistencias)) ||
    compareDesc(toNum(a.gols), toNum(b.gols))
  );
}
