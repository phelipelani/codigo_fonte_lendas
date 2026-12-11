import { describe, expect, it } from 'vitest';
import { isFormatoCopa } from '../utils';

describe('isFormatoCopa', () => {
  it('reconhece copa clássica, mata-mata e subformatos dinâmicos copa_*', () => {
    expect(isFormatoCopa('copa')).toBe(true);
    expect(isFormatoCopa('copa_5_semi_classica')).toBe(true);
    expect(isFormatoCopa('copa_4_semi_final')).toBe(true);
    expect(isFormatoCopa('mata_mata')).toBe(true);
    expect(isFormatoCopa('mata-mata')).toBe(true);
    expect(isFormatoCopa('grupos')).toBe(true);
    expect(isFormatoCopa('  COPA_5_SEMI_CLASSICA ')).toBe(true);
  });

  it('retorna false para ligas, pontos corridos e valores vazios', () => {
    expect(isFormatoCopa('liga')).toBe(false);
    expect(isFormatoCopa('pontos_corridos')).toBe(false);
    expect(isFormatoCopa('')).toBe(false);
    expect(isFormatoCopa(null)).toBe(false);
    expect(isFormatoCopa(undefined)).toBe(false);
  });
});
