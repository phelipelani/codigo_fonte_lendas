/**
 * FUTLENDAS DESIGN SYSTEM TOKENS OFICIAIS
 * Identidade visual: Futebol de rua, esporte competitivo e interface gamer premium.
 * 
 * Cores Principais:
 * - Rosa FutLendas: #FF087F
 * - Verde-limão: #A3FF12
 * - Preto profundo: #080B12
 * - Grafite azulado: #111722
 * - Superfície elevada: #1C2635
 * - Texto principal: #F4F6FA
 * - Texto secundário: #9AA7B8
 * - Bordas e divisores: #273244
 * 
 * Cores Semânticas:
 * - Sucesso: #22C55E
 * - Atenção: #F59E0B
 * - Erro e vencimento: #EF4444
 * - Informação: #38BDF8
 */

export const tokens = {
  colors: {
    // Fundos e Superfícies
    background: {
      primary: '#080B12',      // Preto profundo
      surface: '#111722',      // Grafite azulado base
      elevated: '#1C2635',     // Superfície elevada para cards e modais
      cardOverlay: 'rgba(28, 38, 53, 0.85)',
      cardHover: '#222E40',
    },

    // Identidade Principal: Rosa FutLendas
    pink: {
      default: '#FF087F',
      hover: '#FF2692',
      active: '#D9006C',
      glow: 'rgba(255, 8, 127, 0.45)',
      dim: 'rgba(255, 8, 127, 0.12)',
      border: 'rgba(255, 8, 127, 0.5)',
    },

    // Identidade Secundária / Conquistas: Verde-Limão
    lime: {
      default: '#A3FF12',
      hover: '#B5FF38',
      active: '#8CE600',
      glow: 'rgba(163, 255, 18, 0.45)',
      dim: 'rgba(163, 255, 18, 0.12)',
      border: 'rgba(163, 255, 18, 0.5)',
    },

    // Textos e Tipografia
    text: {
      primary: '#F4F6FA',       // Texto principal de alto contraste
      secondary: '#9AA7B8',     // Texto secundário legível
      muted: '#64748B',         // Auxiliar / placeholder
      inverse: '#080B12',
    },

    // Bordas e Divisores
    border: {
      default: '#273244',
      subtle: 'rgba(39, 50, 68, 0.6)',
      highlightPink: 'rgba(255, 8, 127, 0.5)',
      highlightLime: 'rgba(163, 255, 18, 0.5)',
    },

    // Cores Semânticas
    semantic: {
      success: '#22C55E',
      warning: '#F59E0B',
      danger: '#EF4444',
      info: '#38BDF8',
    },

    // Aliases para compatibilidade
    neonPink: {
      default: '#FF087F',
      hover: '#FF2692',
      active: '#D9006C',
      glow: 'rgba(255, 8, 127, 0.45)',
      dim: 'rgba(255, 8, 127, 0.12)',
      border: 'rgba(255, 8, 127, 0.5)',
    },
    neonGreen: {
      default: '#A3FF12',
      hover: '#B5FF38',
      active: '#8CE600',
      glow: 'rgba(163, 255, 18, 0.45)',
      dim: 'rgba(163, 255, 18, 0.12)',
      border: 'rgba(163, 255, 18, 0.5)',
    },
    gold: {
      default: '#F59E0B',
      glow: 'rgba(245, 158, 11, 0.4)',
      dim: 'rgba(245, 158, 11, 0.12)',
    },
    status: {
      error: '#EF4444',
      errorGlow: 'rgba(239, 68, 68, 0.35)',
      warning: '#F59E0B',
      success: '#22C55E',
      info: '#38BDF8',
    },
  },

  typography: {
    fonts: {
      sport: '"Barlow Condensed", "Oswald", sans-serif',
      display: '"Barlow Condensed", "Oswald", sans-serif',
      body: '"Inter", system-ui, -apple-system, sans-serif',
      heading: '"Barlow Condensed", "Oswald", sans-serif',
    },
    weights: {
      regular: '400',
      medium: '500',
      semibold: '600',
      bold: '700',
      extrabold: '800',
      black: '900',
    },
  },

  shadows: {
    glowPink: '0 0 20px rgba(255, 8, 127, 0.45), 0 0 40px rgba(255, 8, 127, 0.15)',
    glowLime: '0 0 20px rgba(163, 255, 18, 0.45), 0 0 40px rgba(163, 255, 18, 0.15)',
    card: '0 8px 32px 0 rgba(8, 11, 18, 0.75)',
    cardHover: '0 12px 40px 0 rgba(8, 11, 18, 0.9), 0 0 20px rgba(255, 8, 127, 0.15)',
  },

  radii: {
    sm: '0.375rem',  // 6px
    md: '0.5rem',    // 8px
    lg: '0.75rem',   // 12px
    xl: '1rem',      // 16px
    '2xl': '1.5rem', // 24px
    full: '9999px',
  },

  transitions: {
    fast: '150ms cubic-bezier(0.4, 0, 0.2, 1)',
    normal: '250ms cubic-bezier(0.4, 0, 0.2, 1)',
    slow: '400ms cubic-bezier(0.4, 0, 0.2, 1)',
  },
} as const;

export type DesignTokens = typeof tokens;
