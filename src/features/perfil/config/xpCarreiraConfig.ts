// Arquivo: src/features/perfil/config/xpCarreiraConfig.ts
// Configuração Oficial da Curva de XP de Carreira (Lv 1 a Lv 12+), Pesos e Recompensas

export interface XpDetalhamentoItem {
  quantidade: number;
  peso: number;
  xp: number;
}

export interface XpProximaRecompensa {
  nivel: number;
  lendacoins: number;
  pacotinhos: number;
  brasao?: {
    id: string;
    nome: string;
    raridade: string;
  } | null;
}

export interface XpCarreiraPayload {
  xp_total: number;
  nivel: number;
  proximo_nivel: number;
  xp_nivel_atual_inicio: number;
  xp_proximo_nivel: number;
  xp_no_nivel: number;
  xp_faixa_nivel: number;
  xp_faltante: number;
  progresso_percentual: number;
  perfil_defensivo?: boolean;
  proxima_recompensa?: XpProximaRecompensa;
  proximo_brasao?: {
    id: string;
    nome: string;
    raridade: string;
    nivel_minimo: number;
    xp_minimo: number;
    xp_faltante: number;
  } | null;
  detalhamento?: {
    partidas: XpDetalhamentoItem;
    vitorias: XpDetalhamentoItem;
    empates: XpDetalhamentoItem;
    derrotas: XpDetalhamentoItem;
    gols: XpDetalhamentoItem;
    assistencias: XpDetalhamentoItem;
    clean_sheets: XpDetalhamentoItem;
    premios_rodada: XpDetalhamentoItem;
    premios_campeonato: XpDetalhamentoItem;
    titulos_copa: XpDetalhamentoItem;
    titulos_liga: XpDetalhamentoItem;
  };
}

export interface XpNivelConquistadoItem {
  id: number;
  nivel: number;
  origem: 'retroativo' | 'progressao';
  lendacoins: number;
  pacotinhos: number;
  brasao?: {
    id: string;
    nome: string;
    raridade: string;
  } | null;
}

export interface XpModalPendentePayload {
  recompensa_ids: number[];
  eh_retroativo: boolean;
  jogador_id: number;
  jogador_nome: string;
  nivel_anterior: number;
  nivel_alcancado: number;
  xp_total: number;
  total_lendacoins: number;
  total_lendacoins_fmt: string;
  total_pacotinhos: number;
  brasoes_desbloqueados: Array<{
    id: string;
    nome: string;
    raridade: string;
    nivel_minimo: number;
  }>;
  niveis_conquistados: XpNivelConquistadoItem[];
  detalhamento_xp?: XpCarreiraPayload['detalhamento'];
}

export interface XpStatusResponse {
  vinculado: boolean;
  jogador: {
    id: number;
    nome: string;
    foto_url?: string | null;
  } | null;
  xp: XpCarreiraPayload | null;
  modal_pendente: XpModalPendentePayload | null;
}

export const CURVA_NIVEIS_XP: Record<number, number> = {
  1: 0,
  2: 120,
  3: 320,
  4: 650,
  5: 1150,
  6: 1850,
  7: 2750,
  8: 3900,
  9: 5250,
  10: 6700,
  11: 8200,
  12: 9800,
};

export const PASSO_XP_PRESTIGIO = 1800;

export const REGRAS_GANHO_XP = [
  { acao: 'Partida disputada', valor: '+13 XP', destaque: 'text-sky-400' },
  { acao: 'Vitória (+13 jogo +17 resultado)', valor: '30 XP', destaque: 'text-[#A3FF12]' },
  { acao: 'Empate (+13 jogo +7 resultado)', valor: '20 XP', destaque: 'text-slate-300' },
  { acao: 'Derrota (+13 jogo +3 resultado)', valor: '16 XP', destaque: 'text-slate-400' },
  { acao: 'Gol marcado', valor: '+8 XP', destaque: 'text-emerald-400' },
  { acao: 'Assistência', valor: '+7 XP', destaque: 'text-[#FF087F]' },
  { acao: 'Clean Sheet (Goleiro / Recuado)', valor: '+10 XP', destaque: 'text-cyan-300' },
  { acao: 'Clean Sheet (Linha Ofensivo)', valor: '+3 XP', destaque: 'text-cyan-400/80' },
  { acao: 'Prêmio da Rodada (MVP, Artilheiro...)', valor: '+25 XP', destaque: 'text-amber-300' },
  { acao: 'Prêmio de Campeonato', valor: '+65 XP', destaque: 'text-yellow-400' },
  { acao: 'Título de Copa', valor: '+160 XP', destaque: 'text-purple-300' },
  { acao: 'Título de Liga', valor: '+200 XP', destaque: 'text-yellow-300' },
];

/**
 * Resolve o Nível de Carreira do atleta (Lv 1..12+) priorizando `nivel_carreira` e `xp.nivel`
 * retornados pela API, mantendo fallback seguro para mocks legados em testes.
 */
export function resolverNivelCarreira(perfil: any): number {
  if (typeof perfil?.nivel_carreira === 'number' && perfil.nivel_carreira >= 1) {
    return perfil.nivel_carreira;
  }
  if (typeof perfil?.xp?.nivel === 'number' && perfil.xp.nivel >= 1) {
    return perfil.xp.nivel;
  }
  return Math.max(1, Number(perfil?.nivel || 1));
}

export function xpMinimoParaNivel(nivel: number): number {
  if (nivel <= 1) return 0;
  if (CURVA_NIVEIS_XP[nivel] !== undefined) return CURVA_NIVEIS_XP[nivel];
  return CURVA_NIVEIS_XP[12] + (nivel - 12) * PASSO_XP_PRESTIGIO;
}

export function formatarResumoRecompensa(rec?: XpProximaRecompensa | null): string {
  if (!rec) return '';
  const partes: string[] = [];
  if (rec.pacotinhos > 0) {
    partes.push(`${rec.pacotinhos} ${rec.pacotinhos === 1 ? 'Pacotinho' : 'Pacotinhos'}`);
  }
  if (rec.lendacoins > 0) {
    partes.push(`+${rec.lendacoins} LendaCoins`);
  }
  if (rec.brasao?.nome) {
    partes.push(`Brasão ${rec.brasao.nome}`);
  }
  return partes.join(' • ');
}
