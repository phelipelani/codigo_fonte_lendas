// Tipos compartilhados para a experiência unificada de Partida Ao Vivo (Rachões e Campeonatos)

export type LiveCardType = 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho';

export type LiveEventType =
  | 'gol'
  | 'gol_goleiro'
  | 'gol_contra'
  | 'assistencia'
  | LiveCardType;

export interface LivePlayer {
  id: number;
  nome: string;
  foto_url?: string | null;
  posicao?: string;
  nivel?: number;
  time_id?: number;
  gols?: number;
  assistencias?: number;
  cartoes_amarelos?: number;
  cartoes_azuis?: number;
  cartoes_vermelhos?: number;
  cartoes_amarelos_rodada?: number;
  cartoes_azuis_rodada?: number;
  cartoes_vermelhos_rodada?: number;
}

export interface LiveTeam {
  id: number; // numero_time em Rachões ou time_id em Campeonatos
  nome: string;
  logo_url?: string | null;
  cor?: string | null;
  jogadores: LivePlayer[];
}

export interface LiveGoalkeeper {
  id: number;
  nome: string;
  foto_url?: string | null;
  posicao?: string;
}

export interface LiveEvent {
  id: string;
  tipo: LiveEventType;
  jogador_id: number;
  nome_jogador: string;
  time_id: number; // Em gol_contra, representa o time do jogador que cometeu o gol contra
  nome_time?: string;
  tempo_segundos: number;
  assist_por_jogador_id?: number | null;
  nome_assistente?: string | null;
}

export interface LiveGoalDraft {
  side: 'A' | 'B';
  teamBenefited: LiveTeam;
  teamOpponent: LiveTeam;
  authorId: number;
  authorName: string;
  isGoalkeeperGoal: boolean;
  isOwnGoal: boolean;
}

export interface PartidaLiveArenaProps {
  // Identificação e navegação
  tituloHeader?: string;
  subtituloHeader?: string;
  onExit: () => void;

  // Times e Seleção
  timeA: LiveTeam | null;
  timeB: LiveTeam | null;
  timesDisponiveis?: LiveTeam[];
  allowTeamSelection?: boolean;
  onSelectTeam?: (side: 'A' | 'B', team: LiveTeam) => void;
  onClearTeam?: (side: 'A' | 'B') => void;

  // Placar
  placarA: number;
  placarB: number;
  placarPenaltisA?: number | null;
  placarPenaltisB?: number | null;

  // Goleiros
  goleirosDisponiveis: LiveGoalkeeper[];
  goleiroAId: number | null;
  goleiroBId: number | null;
  onSelectGoleiro: (side: 'A' | 'B', goleiroId: number) => void;

  // Cronômetro e Estado
  segundos: number;
  isRunning: boolean;
  hasStarted: boolean;
  isStarting?: boolean;
  onPlayPause: () => void;

  // Eventos e Súmula
  eventos: LiveEvent[];
  onRegistrarGol: (params: {
    side: 'A' | 'B';
    authorId: number;
    authorName: string;
    assistId: number | null;
    assistName: string | null;
    isGoalkeeperGoal: boolean;
    isOwnGoal: boolean;
  }) => void;
  onRegistrarCartao: (params: {
    side: 'A' | 'B';
    playerId: number;
    playerName: string;
    cardType: LiveCardType;
  }) => void;
  onRemoverEvento: (eventoId: string) => void;

  // Substituições
  getReservasDisponiveis?: (side: 'A' | 'B') => LivePlayer[];
  onSubstituirJogador?: (side: 'A' | 'B', jogadorSai: LivePlayer, jogadorEntra: LivePlayer) => void;
  onCancelarPartida?: () => void;
  isCancelandoPartida?: boolean;
  allowSubstituicao?: boolean;

  // Encerramento
  onEncerrarPartida: () => void;
  isEncerrandoPartida?: boolean;
  onEncerrarRodada?: () => void;
  isEncerrandoRodada?: boolean;
  showEncerrarRodada?: boolean;
  labelEncerrarRodada?: string;
}
