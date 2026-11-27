// Arquivo: src/features/rodadas/config/timesConfig.ts
import { OFFICIAL_TEAM_COLORS, OfficialColor, TeamVisualConfig, getTeamConfig } from './teamColors';

export type TimeConfig = TeamVisualConfig;

export const TIMES_CONFIG = OFFICIAL_TEAM_COLORS;

export const getTimeConfig = (index: number): TeamVisualConfig => {
  return getTeamConfig(index);
};
