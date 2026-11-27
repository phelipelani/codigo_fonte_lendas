import { describe, it, expect } from 'vitest';
import {
  getTeamConfig,
  getLogoByColor,
  detectColorInString,
  OFFICIAL_TEAM_COLORS,
} from '../config/teamColors';

describe('Resolução Oficial de Cores e Escudos dos Times no FutLendas', () => {
  it('1. Detecta as cores oficiais em strings compostas com "Time "', () => {
    expect(detectColorInString('Time Amarelo')).toBe('Amarelo');
    expect(detectColorInString('Time Verde')).toBe('Verde');
    expect(detectColorInString('Time Azul')).toBe('Azul');
    expect(detectColorInString('Time Rosa')).toBe('Rosa');
    expect(detectColorInString('Time Preto')).toBe('Preto');
    expect(detectColorInString('Time Laranja')).toBe('Laranja');
    expect(detectColorInString('Time Vermelho')).toBe('Vermelho');
    expect(detectColorInString('Time Branco')).toBe('Branco');
  });

  it('2. Detecta cores em caixa alta ("TIME AZUL", "TIME ROSA")', () => {
    expect(detectColorInString('TIME AMARELO')).toBe('Amarelo');
    expect(detectColorInString('TIME AZUL')).toBe('Azul');
    expect(detectColorInString('TIME ROSA')).toBe('Rosa');
    expect(detectColorInString('TIME VERDE')).toBe('Verde');
  });

  it('3. Retorna o escudo correto para cada time pelo nome da cor composta', () => {
    const configAmarelo = getTeamConfig('Time Amarelo');
    const configAzul = getTeamConfig('Time Azul');
    const configRosa = getTeamConfig('Time Rosa');
    const configVerde = getTeamConfig('Time Verde');

    expect(configAmarelo.nome).toBe('Amarelo');
    expect(configAmarelo.logo).toContain('Logo_FL-Amarelo');

    expect(configAzul.nome).toBe('Azul');
    expect(configAzul.logo).toContain('Logo_FL-Azul');

    expect(configRosa.nome).toBe('Rosa');
    expect(configRosa.logo).toContain('Logo_FL-Rosa');

    expect(configVerde.nome).toBe('Verde');
    expect(configVerde.logo).toContain('Logo_FL-Verde');
  });

  it('4. Retorna escudos distintos para Time Azul e Time Rosa (nunca repetindo Amarelo)', () => {
    const configAmarelo = getTeamConfig('TIME AMARELO');
    const configAzul = getTeamConfig('TIME AZUL');
    const configRosa = getTeamConfig('TIME ROSA');

    expect(configAzul.logo).not.toBe(configAmarelo.logo);
    expect(configRosa.logo).not.toBe(configAmarelo.logo);
    expect(configAzul.logo).not.toBe(configRosa.logo);
  });

  it('5. Mapeia strings com número de equipe ("Time 1", "Time 2", "Time 3", "Time 4")', () => {
    expect(getTeamConfig('Time 1').nome).toBe('Amarelo');
    expect(getTeamConfig('Time 2').nome).toBe('Verde');
    expect(getTeamConfig('Time 3').nome).toBe('Azul');
    expect(getTeamConfig('Time 4').nome).toBe('Rosa');
  });

  it('6. getLogoByColor retorna o logotipo PNG correspondente', () => {
    expect(getLogoByColor('Azul')).toContain('Logo_FL-Azul');
    expect(getLogoByColor('Time Azul')).toContain('Logo_FL-Azul');
    expect(getLogoByColor('Rosa')).toContain('Logo_FL-Rosa');
    expect(getLogoByColor('Time Rosa')).toContain('Logo_FL-Rosa');
  });
});
