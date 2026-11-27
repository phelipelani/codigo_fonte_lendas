// Arquivo: src/features/rodadas/config/teamColors.ts
//
// Mapeamento oficial das 8 cores do FutLendas para seus respectivos
// logotipos em PNG e paleta do Design System.

import LogoAmarelo from '@/assets/times/Logo_FL-Amarelo.png';
import LogoVerde from '@/assets/times/Logo_FL-Verde.png';
import LogoAzul from '@/assets/times/Logo_FL-Azul.png';
import LogoRosa from '@/assets/times/Logo_FL-Rosa.png';
import LogoPreto from '@/assets/times/Logo_FL-Preto.png';
import LogoLaranja from '@/assets/times/Logo_FL-Laranja.png';
import LogoVermelho from '@/assets/times/Logo_FL-Vermelho.png';
import LogoBranco from '@/assets/times/Logo_FL-Branco.png';

export type OfficialColor =
  | 'Amarelo'
  | 'Verde'
  | 'Azul'
  | 'Rosa'
  | 'Preto'
  | 'Laranja'
  | 'Vermelho'
  | 'Branco';

export interface TeamVisualConfig {
  nome: OfficialColor;
  primaryHex: string;
  logo: string;
  border: string;
  bg: string;
  text: string;
  badgeBg: string;
  badgeText: string;
  gradientBg: string;
}

export const OFFICIAL_TEAM_COLORS: TeamVisualConfig[] = [
  {
    nome: 'Amarelo',
    primaryHex: '#FACC15',
    logo: LogoAmarelo,
    border: 'border-yellow-400',
    bg: 'bg-yellow-400/10',
    text: 'text-yellow-400',
    badgeBg: 'bg-yellow-400/20',
    badgeText: 'text-yellow-400',
    gradientBg: 'from-yellow-500/20 via-yellow-600/10 to-transparent',
  },
  {
    nome: 'Verde',
    primaryHex: '#22C55E',
    logo: LogoVerde,
    border: 'border-green-500',
    bg: 'bg-green-500/10',
    text: 'text-green-400',
    badgeBg: 'bg-green-500/20',
    badgeText: 'text-green-400',
    gradientBg: 'from-green-500/20 via-green-600/10 to-transparent',
  },
  {
    nome: 'Azul',
    primaryHex: '#38BDF8',
    logo: LogoAzul,
    border: 'border-sky-400',
    bg: 'bg-sky-400/10',
    text: 'text-sky-400',
    badgeBg: 'bg-sky-400/20',
    badgeText: 'text-sky-400',
    gradientBg: 'from-sky-500/20 via-sky-600/10 to-transparent',
  },
  {
    nome: 'Rosa',
    primaryHex: '#FF087F',
    logo: LogoRosa,
    border: 'border-[#FF087F]',
    bg: 'bg-[#FF087F]/10',
    text: 'text-[#FF087F]',
    badgeBg: 'bg-[#FF087F]/20',
    badgeText: 'text-[#FF087F]',
    gradientBg: 'from-[#FF087F]/20 via-[#FF087F]/10 to-transparent',
  },
  {
    nome: 'Preto',
    primaryHex: '#4B5563',
    logo: LogoPreto,
    border: 'border-gray-500',
    bg: 'bg-gray-700/20',
    text: 'text-gray-300',
    badgeBg: 'bg-gray-600/30',
    badgeText: 'text-gray-300',
    gradientBg: 'from-gray-700/30 via-gray-800/20 to-transparent',
  },
  {
    nome: 'Laranja',
    primaryHex: '#FB923C',
    logo: LogoLaranja,
    border: 'border-orange-500',
    bg: 'bg-orange-500/10',
    text: 'text-orange-400',
    badgeBg: 'bg-orange-500/20',
    badgeText: 'text-orange-400',
    gradientBg: 'from-orange-500/20 via-orange-600/10 to-transparent',
  },
  {
    nome: 'Vermelho',
    primaryHex: '#EF4444',
    logo: LogoVermelho,
    border: 'border-red-500',
    bg: 'bg-red-500/10',
    text: 'text-red-400',
    badgeBg: 'bg-red-500/20',
    badgeText: 'text-red-400',
    gradientBg: 'from-red-500/20 via-red-600/10 to-transparent',
  },
  {
    nome: 'Branco',
    primaryHex: '#F8FAFC',
    logo: LogoBranco,
    border: 'border-slate-300',
    bg: 'bg-slate-200/10',
    text: 'text-slate-100',
    badgeBg: 'bg-slate-300/20',
    badgeText: 'text-slate-100',
    gradientBg: 'from-slate-200/20 via-slate-300/10 to-transparent',
  },
];

// Dicionário por nome de cor (normalizado)
const COLOR_BY_NAME: Record<string, TeamVisualConfig> = {};
OFFICIAL_TEAM_COLORS.forEach((c) => {
  COLOR_BY_NAME[c.nome.toLowerCase()] = c;
});

/**
 * Normaliza o texto removendo acentos e espaços extras para matching tolerante
 */
const normalizeColorString = (text: string): string => {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
};

/**
 * Padrões de expressões regulares para capturar as 8 cores oficiais em qualquer posição de texto
 */
const COLOR_PATTERNS: Array<{ regex: RegExp; color: OfficialColor }> = [
  { regex: /\b(amarel[ao]s?|yellow)\b/i, color: 'Amarelo' },
  { regex: /\b(verd[eo]s?|green)\b/i, color: 'Verde' },
  { regex: /\b(azu(l|is)|blue)\b/i, color: 'Azul' },
  { regex: /\b(ros[ao]s?|pink)\b/i, color: 'Rosa' },
  { regex: /\b(pret[ao]s?|black)\b/i, color: 'Preto' },
  { regex: /\b(laranj[ao]s?|orange)\b/i, color: 'Laranja' },
  { regex: /\b(vermelh[ao]s?|red)\b/i, color: 'Vermelho' },
  { regex: /\b(branc[ao]s?|white)\b/i, color: 'Branco' },
];

/**
 * Detecta uma das 8 cores oficiais do FutLendas a partir de qualquer string (ex: "Time Amarelo", "Rosa", "Equipe Azul")
 */
export const detectColorInString = (text?: string): OfficialColor | null => {
  if (!text) return null;
  const normalized = normalizeColorString(text);

  // 1. Busca direta no dicionário
  if (COLOR_BY_NAME[normalized]) {
    return COLOR_BY_NAME[normalized].nome;
  }

  // 2. Busca por padrão de palavras
  for (const { regex, color } of COLOR_PATTERNS) {
    if (regex.test(normalized)) {
      return color;
    }
  }

  // 3. Substrings tolerantes
  if (normalized.includes('amarel')) return 'Amarelo';
  if (normalized.includes('verd')) return 'Verde';
  if (normalized.includes('azul')) return 'Azul';
  if (normalized.includes('ros')) return 'Rosa';
  if (normalized.includes('pret')) return 'Preto';
  if (normalized.includes('laranj')) return 'Laranja';
  if (normalized.includes('vermelh')) return 'Vermelho';
  if (normalized.includes('branc')) return 'Branco';

  return null;
};

/**
 * Retorna o logotipo oficial PNG a partir do nome da cor ou nome do time
 */
export const getLogoByColor = (colorName?: string): string => {
  if (!colorName) return LogoAmarelo;
  const config = getTeamConfig(colorName);
  return config ? config.logo : LogoAmarelo;
};

/**
 * Retorna a configuração visual completa de um time por cor, nome ou índice
 */
export const getTeamConfig = (target: string | number): TeamVisualConfig => {
  if (typeof target === 'number') {
    return OFFICIAL_TEAM_COLORS[Math.abs(target) % OFFICIAL_TEAM_COLORS.length];
  }

  if (typeof target === 'string') {
    const trimmed = target.trim();
    if (!trimmed) return OFFICIAL_TEAM_COLORS[0];

    // 1. Tenta identificar uma das 8 cores oficiais pelo nome
    const detected = detectColorInString(trimmed);
    if (detected && COLOR_BY_NAME[detected.toLowerCase()]) {
      return COLOR_BY_NAME[detected.toLowerCase()];
    }

    // 2. Tenta extrair número de equipe (ex: "Time 1", "Time 2", "2")
    const matchNumber = trimmed.match(/\b(\d+)\b/);
    if (matchNumber) {
      const num = parseInt(matchNumber[1], 10);
      if (!isNaN(num) && num > 0) {
        // Time 1 -> índice 0 (Amarelo), Time 2 -> índice 1 (Verde), etc.
        return OFFICIAL_TEAM_COLORS[(num - 1) % OFFICIAL_TEAM_COLORS.length];
      }
    }
  }

  return OFFICIAL_TEAM_COLORS[0];
};

/**
 * Retorna o array de 8 cores oficiais disponíveis
 */
export const getAvailableColors = (): OfficialColor[] => {
  return OFFICIAL_TEAM_COLORS.map((c) => c.nome);
};

// Compatibilidade com imports legados
export const TEAM_COLORS = OFFICIAL_TEAM_COLORS;
