// Arquivo: src/features/rodadas/routes/PartidasPage.tsx
// Tela de Partidas Ao Vivo do Módulo Rachões — integrada à interface compartilhada PartidaLiveArena

import * as React from 'react';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';
import { toast } from 'sonner';

import { useGetTimes, JogadorComTime } from '../api/useGetTimes';
import { useCreatePartida } from '../api/useCreatePartida';
import { useRachao } from '../api/useRachoes';
import { useRodadaJogadores } from '../api/useRodadaJogadores';
import { isGoleiro } from '../utils/sorteioAutomatico';
import { getTeamConfig } from '../config/teamColors';
import { Jogador } from '@/@types';

import { PartidaLiveArena } from '@/features/partidas/live/PartidaLiveArena';
import {
  LiveCardType,
  LiveEvent,
  LiveGoalkeeper,
  LivePlayer,
  LiveTeam,
} from '@/features/partidas/live/types';

// Goleiro Substituto oficial (mantido para compatibilidade com testes e regras do módulo)
export const GOLEIRO_SUBSTITUTO_ID = -1;
export const GOLEIRO_SUBSTITUTO: Jogador = {
  id: GOLEIRO_SUBSTITUTO_ID,
  nome: 'Substituto',
  apelido: 'Substituto',
  posicao: 'goleiro',
  nivel: 5,
} as unknown as Jogador;

// Tipagens exportadas mantidas para retrocompatibilidade com testes e componentes auxiliares
export interface EventoPartida {
  id: string;
  tipo: 'gol' | 'assistencia' | 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho' | 'gol_contra' | 'gol_goleiro';
  jogador_id: number;
  nome_jogador: string;
  foto_url?: string | null;
  time_id: number;
  tempo: string;
  tempo_segundos: number;
  assist_por?: number | null;
  nome_assistente?: string | null;
}

export interface JogadorAtivoPartida extends JogadorComTime {
  gols: number;
  assistencias: number;
  cartoes_amarelos: number;
  cartoes_azuis: number;
  cartoes_vermelhos: number;
}

export interface TimeAtivoPartida {
  numero: number;
  nome: string;
  logo?: string;
  cor?: string;
  jogadores: JogadorAtivoPartida[];
}

export const PartidasPage: React.FC = () => {
  const { id, rodadaId, idLiga } = useParams<{ id?: string; rodadaId?: string; idLiga?: string }>();
  const navigate = useNavigate();
  const idRodada = Number(rodadaId || id);

  const { data: rachao, isLoading: loadingRachao } = useRachao(idRodada);
  const { data: jogadoresComTime, isLoading: loadingTimes } = useGetTimes(idRodada);
  const { data: jogadoresNaRodada } = useRodadaJogadores(idRodada);
  const createPartidaMutation = useCreatePartida(idRodada);

  // Histórico de partidas finalizadas para contagem do número do jogo
  const { data: partidasHistorico, refetch: refetchPartidas } = useQuery<any[]>({
    queryKey: ['rodada-partidas-historico', idRodada],
    queryFn: async () => (await api.get(`/campeonatos/rodada/${idRodada}/partidas`)).data,
    enabled: !!idRodada,
  });

  // Estados da Partida Atual
  const [partidaId, setPartidaId] = useState<number | null>(null);
  const [time1, setTime1] = useState<TimeAtivoPartida | null>(null);
  const [time2, setTime2] = useState<TimeAtivoPartida | null>(null);
  const [goleiro1, setGoleiro1] = useState<number | null>(null);
  const [goleiro2, setGoleiro2] = useState<number | null>(null);
  const [placar1, setPlacar1] = useState(0);
  const [placar2, setPlacar2] = useState(0);
  const [segundos, setSegundos] = useState(0);
  const [isRodando, setIsRodando] = useState(false);
  const [isCancelandoPartida, setIsCancelandoPartida] = useState(false);
  const [eventos, setEventos] = useState<LiveEvent[]>([]);
  const [isFinalizandoPartida, setIsFinalizandoPartida] = useState(false);
  const [isFinalizandoRodada, setIsFinalizandoRodada] = useState(false);

  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  // Cronômetro
  useEffect(() => {
    if (isRodando) {
      timerRef.current = setInterval(() => {
        setSegundos((prev) => prev + 1);
      }, 1000);
    } else if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRodando]);

  // Agrupamento dos times disponíveis na rodada
  const timesDisponiveisBrutos = useMemo(() => {
    if (!jogadoresComTime) return [];
    const map = new Map<number, { numero: number; nome: string; logo: string; cor: string; jogadores: JogadorComTime[] }>();

    jogadoresComTime.forEach((j) => {
      if (!map.has(j.numero_time)) {
        const configTime = rachao?.config_times?.find((c: any) => Number(c.numero) === Number(j.numero_time));
        const nomeResolvido = configTime?.nome || j.nome_time || `Time ${j.numero_time}`;
        const teamStyle = getTeamConfig(configTime?.cor || nomeResolvido);
        map.set(j.numero_time, {
          numero: j.numero_time,
          nome: nomeResolvido,
          logo: teamStyle.logo || '',
          cor: teamStyle.hex || '#FF0B87',
          jogadores: [],
        });
      }
      map.get(j.numero_time)!.jogadores.push(j);
    });

    return Array.from(map.values()).sort((a, b) => a.numero - b.numero);
  }, [jogadoresComTime, rachao]);

  const timesDisponiveisLive: LiveTeam[] = useMemo(() => {
    return timesDisponiveisBrutos.map((t) => ({
      id: t.numero,
      nome: t.nome,
      logo_url: t.logo || null,
      cor: t.cor,
      jogadores: t.jogadores.map((j) => ({
        id: j.id,
        nome: j.nome,
        foto_url: j.foto_url,
        posicao: j.posicao,
        nivel: j.nivel,
        time_id: t.numero,
      })),
    }));
  }, [timesDisponiveisBrutos]);

  // Goleiros disponíveis: confirmados na rodada + escalados nos times + Substituto (-1)
  const goleirosDisponiveis: LiveGoalkeeper[] = useMemo(() => {
    const map = new Map<number, LiveGoalkeeper>();

    if (jogadoresNaRodada && Array.isArray(jogadoresNaRodada)) {
      jogadoresNaRodada.forEach((j) => {
        if (isGoleiro(j)) {
          map.set(j.id, { id: j.id, nome: j.nome, foto_url: j.foto_url, posicao: j.posicao });
        }
      });
    }

    if (jogadoresComTime && Array.isArray(jogadoresComTime)) {
      jogadoresComTime.forEach((j) => {
        if (isGoleiro(j) && !map.has(j.id)) {
          map.set(j.id, { id: j.id, nome: j.nome, foto_url: j.foto_url, posicao: j.posicao });
        }
      });
    }

    const lista = Array.from(map.values()).sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    lista.push({ id: GOLEIRO_SUBSTITUTO_ID, nome: GOLEIRO_SUBSTITUTO.nome, posicao: 'goleiro' });
    return lista;
  }, [jogadoresNaRodada, jogadoresComTime]);

  const mapTimeToLive = (t: TimeAtivoPartida | null): LiveTeam | null => {
    if (!t) return null;
    return {
      id: t.numero,
      nome: t.nome,
      logo_url: t.logo || null,
      cor: t.cor,
      jogadores: t.jogadores.map((j) => ({
        id: j.id,
        nome: j.nome,
        foto_url: j.foto_url,
        posicao: j.posicao,
        nivel: j.nivel,
        time_id: t.numero,
        gols: j.gols,
        assistencias: j.assistencias,
        cartoes_amarelos: j.cartoes_amarelos,
        cartoes_azuis: j.cartoes_azuis,
        cartoes_vermelhos: j.cartoes_vermelhos,
      })),
    };
  };

  const descartarPartidaAberta = async () => {
    if (partidaId) {
      await api.delete(`/partidas/${partidaId}`);
      refetchPartidas();
    }
    setPartidaId(null);
    setIsRodando(false);
    setSegundos(0);
    setPlacar1(0);
    setPlacar2(0);
    setEventos([]);
  };

  // Seleção de Time
  const handleSelectTeam = async (side: 'A' | 'B', liveTeam: LiveTeam) => {
    const bruto = timesDisponiveisBrutos.find((t) => t.numero === liveTeam.id);
    if (!bruto) return;

    if (partidaId) {
      try {
        setIsCancelandoPartida(true);
        await descartarPartidaAberta();
        toast.info('Partida anterior descartada para troca de time.');
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Erro ao trocar time da partida.');
        return;
      } finally {
        setIsCancelandoPartida(false);
      }
    }

    const ativo: TimeAtivoPartida = {
      numero: bruto.numero,
      nome: bruto.nome,
      logo: bruto.logo,
      cor: bruto.cor,
      jogadores: bruto.jogadores.map((j) => ({
        ...j,
        gols: 0,
        assistencias: 0,
        cartoes_amarelos: 0,
        cartoes_azuis: 0,
        cartoes_vermelhos: 0,
      })),
    };

    const goleiroDoTime = bruto.jogadores.find((j) => isGoleiro(j));
    const gkId = goleiroDoTime ? goleiroDoTime.id : GOLEIRO_SUBSTITUTO_ID;

    if (side === 'A') {
      setTime1(ativo);
      setGoleiro1(gkId);
    } else {
      setTime2(ativo);
      setGoleiro2(gkId);
    }
  };

  const handleClearTeam = async (side: 'A' | 'B') => {
    if (isRodando) return;
    if (partidaId) {
      try {
        setIsCancelandoPartida(true);
        await descartarPartidaAberta();
        toast.info('Partida reiniciada para troca de time.');
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Erro ao limpar time da partida.');
        return;
      } finally {
        setIsCancelandoPartida(false);
      }
    }
    if (side === 'A') {
      setTime1(null);
      setGoleiro1(null);
    } else {
      setTime2(null);
      setGoleiro2(null);
    }
  };

  const handleCancelarPartida = async () => {
    try {
      setIsCancelandoPartida(true);
      await descartarPartidaAberta();
      setTime1(null);
      setTime2(null);
      setGoleiro1(null);
      setGoleiro2(null);
      toast.info('Partida cancelada. Selecione os times novamente.');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao cancelar a partida.');
    } finally {
      setIsCancelandoPartida(false);
    }
  };

  const handleSelectGoleiro = (side: 'A' | 'B', gkId: number) => {
    if (isRodando) return;
    if (side === 'A') setGoleiro1(gkId);
    else setGoleiro2(gkId);
  };

  // Play / Pause com criação da partida no primeiro Play
  const handlePlayPause = async () => {
    if (isRodando) {
      setIsRodando(false);
      return;
    }

    if (!time1 || !time2) {
      toast.error('Selecione as duas equipes antes de iniciar a partida.');
      return;
    }
    if (!goleiro1 || !goleiro2) {
      toast.error('Selecione os dois goleiros antes de iniciar a partida.');
      return;
    }

    if (!partidaId) {
      try {
        const res = await createPartidaMutation.mutateAsync({
          time1_id: time1.numero,
          time2_id: time2.numero,
          goleiro1_id: goleiro1,
          goleiro2_id: goleiro2,
        });
        setPartidaId(res.id);
        setIsRodando(true);
      } catch (err: any) {
        toast.error(err?.response?.data?.message || 'Não foi possível iniciar a partida.');
      }
      return;
    }

    setIsRodando(true);
  };

  // Registrar Gol (Normal, Gol do Goleiro ou Gol Contra)
  const handleRegistrarGol = ({
    side,
    authorId,
    authorName,
    assistId,
    assistName,
    isGoalkeeperGoal,
    isOwnGoal,
  }: {
    side: 'A' | 'B';
    authorId: number;
    authorName: string;
    assistId: number | null;
    assistName: string | null;
    isGoalkeeperGoal: boolean;
    isOwnGoal: boolean;
  }) => {
    if (!time1 || !time2) return;

    if (isOwnGoal) {
      // Gol contra: crédito do placar vai para `side`, mas o time do evento é o adversário
      const teamCometeu = side === 'A' ? time2 : time1;
      if (side === 'A') setPlacar1((p) => p + 1);
      else setPlacar2((p) => p + 1);

      const novoEvento: LiveEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: 'gol_contra',
        jogador_id: authorId,
        nome_jogador: authorName,
        time_id: teamCometeu.numero,
        nome_time: teamCometeu.nome,
        tempo_segundos: segundos,
        assist_por_jogador_id: null,
        nome_assistente: null,
      };
      setEventos((prev) => [novoEvento, ...prev]);
      toast.info(`Gol contra registrado (${authorName})`);
      return;
    }

    const teamAlvo = side === 'A' ? time1 : time2;
    const setTeamAlvo = side === 'A' ? setTime1 : setTime2;

    if (side === 'A') setPlacar1((p) => p + 1);
    else setPlacar2((p) => p + 1);

    setTeamAlvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) => ({
          ...j,
          gols: j.id === authorId ? j.gols + 1 : j.gols,
          assistencias: assistId && j.id === assistId ? j.assistencias + 1 : j.assistencias,
        })),
      };
    });

    const novoEvento: LiveEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: isGoalkeeperGoal ? 'gol_goleiro' : 'gol',
      jogador_id: authorId,
      nome_jogador: authorName,
      time_id: teamAlvo.numero,
      nome_time: teamAlvo.nome,
      tempo_segundos: segundos,
      assist_por_jogador_id: assistId,
      nome_assistente: assistName,
    };

    setEventos((prev) => [novoEvento, ...prev]);
    toast.success(`Gol registrado para ${authorName}!`);
  };

  // Registrar Cartão
  const handleRegistrarCartao = ({
    side,
    playerId,
    playerName,
    cardType,
  }: {
    side: 'A' | 'B';
    playerId: number;
    playerName: string;
    cardType: LiveCardType;
  }) => {
    const teamAlvo = side === 'A' ? time1 : time2;
    const setTeamAlvo = side === 'A' ? setTime1 : setTime2;
    if (!teamAlvo) return;

    setTeamAlvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) => {
          if (j.id !== playerId) return j;
          return {
            ...j,
            cartoes_amarelos: cardType === 'cartao_amarelo' ? j.cartoes_amarelos + 1 : j.cartoes_amarelos,
            cartoes_azuis: cardType === 'cartao_azul' ? j.cartoes_azuis + 1 : j.cartoes_azuis,
            cartoes_vermelhos: cardType === 'cartao_vermelho' ? j.cartoes_vermelhos + 1 : j.cartoes_vermelhos,
          };
        }),
      };
    });

    const novoEvento: LiveEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: cardType,
      jogador_id: playerId,
      nome_jogador: playerName,
      time_id: teamAlvo.numero,
      nome_time: teamAlvo.nome,
      tempo_segundos: segundos,
    };

    setEventos((prev) => [novoEvento, ...prev]);
    const label = cardType === 'cartao_amarelo' ? 'Amarelo' : cardType === 'cartao_azul' ? 'Azul' : 'Vermelho';
    toast.warning(`Cartão ${label} para ${playerName}!`);
  };

  // Remover Evento da Súmula com recálculo completo
  const handleRemoverEvento = (eventoId: string) => {
    const ev = eventos.find((e) => e.id === eventoId);
    if (!ev) return;

    if (ev.tipo === 'gol' || ev.tipo === 'gol_goleiro') {
      const ehTime1 = ev.time_id === time1?.numero;
      if (ehTime1) setPlacar1((p) => Math.max(0, p - 1));
      else setPlacar2((p) => Math.max(0, p - 1));

      const setTarget = ehTime1 ? setTime1 : setTime2;
      setTarget((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          jogadores: prev.jogadores.map((j) => ({
            ...j,
            gols: j.id === ev.jogador_id ? Math.max(0, j.gols - 1) : j.gols,
            assistencias:
              ev.assist_por_jogador_id && j.id === ev.assist_por_jogador_id
                ? Math.max(0, j.assistencias - 1)
                : j.assistencias,
          })),
        };
      });
    } else if (ev.tipo === 'gol_contra') {
      const cometeuTime1 = ev.time_id === time1?.numero;
      if (cometeuTime1) setPlacar2((p) => Math.max(0, p - 1));
      else setPlacar1((p) => Math.max(0, p - 1));
    } else if (ev.tipo === 'cartao_amarelo' || ev.tipo === 'cartao_azul' || ev.tipo === 'cartao_vermelho') {
      const ehTime1 = ev.time_id === time1?.numero;
      const setTarget = ehTime1 ? setTime1 : setTime2;
      setTarget((prev) => {
        if (!prev) return prev;
        return {
          ...prev,
          jogadores: prev.jogadores.map((j) => {
            if (j.id !== ev.jogador_id) return j;
            return {
              ...j,
              cartoes_amarelos: ev.tipo === 'cartao_amarelo' ? Math.max(0, j.cartoes_amarelos - 1) : j.cartoes_amarelos,
              cartoes_azuis: ev.tipo === 'cartao_azul' ? Math.max(0, j.cartoes_azuis - 1) : j.cartoes_azuis,
              cartoes_vermelhos: ev.tipo === 'cartao_vermelho' ? Math.max(0, j.cartoes_vermelhos - 1) : j.cartoes_vermelhos,
            };
          }),
        };
      });
    }

    setEventos((prev) => prev.filter((e) => e.id !== eventoId));
    toast.info('Evento removido da súmula.');
  };

  // Reservas elegíveis para substituição
  const getReservasDisponiveis = (_side: 'A' | 'B'): LivePlayer[] => {
    if (!jogadoresComTime) return [];
    const emCampo = new Set<number>([
      ...(time1?.jogadores.map((j) => j.id) || []),
      ...(time2?.jogadores.map((j) => j.id) || []),
    ]);

    return jogadoresComTime
      .filter((j) => !emCampo.has(j.id))
      .map((j) => ({
        id: j.id,
        nome: j.nome,
        foto_url: j.foto_url,
        posicao: j.posicao,
        nivel: j.nivel,
        time_id: j.numero_time,
      }));
  };

  // Substituição preservando estatísticas acumuladas (regra atual de Rachões)
  const handleSubstituirJogador = (side: 'A' | 'B', jogadorSai: LivePlayer, jogadorEntra: LivePlayer) => {
    if (isRodando) {
      toast.error('Pause o cronômetro para realizar substituições.');
      return;
    }

    const brutoEntra = jogadoresComTime?.find((j) => j.id === jogadorEntra.id);
    if (!brutoEntra) return;

    const setTarget = side === 'A' ? setTime1 : setTime2;
    setTarget((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) => {
          if (j.id !== jogadorSai.id) return j;
          return {
            ...brutoEntra,
            gols: j.gols,
            assistencias: j.assistencias,
            cartoes_amarelos: j.cartoes_amarelos,
            cartoes_azuis: j.cartoes_azuis,
            cartoes_vermelhos: j.cartoes_vermelhos,
          };
        }),
      };
    });

    toast.success(`Substituição: ${jogadorSai.nome} ➔ ${jogadorEntra.nome}`);
  };

  // Encerrar Partida (com regra Rei da Mesa)
  const handleEncerrarPartida = async () => {
    if (isRodando || !time1 || !time2 || !partidaId) return;

    try {
      setIsFinalizandoPartida(true);
      await api.put(`/partidas/${partidaId}/finalizar`, {
        placar_time1: placar1,
        placar_time2: placar2,
        time1_id: time1.numero,
        time2_id: time2.numero,
        goleiro1_id: goleiro1,
        goleiro2_id: goleiro2,
        duracao_segundos: segundos,
        jogadores_time1: time1.jogadores.map((j) => ({
          jogador_id: j.id,
          gols: j.gols,
          assistencias: j.assistencias,
          cartoes_amarelos: j.cartoes_amarelos,
          cartoes_azuis: j.cartoes_azuis,
          cartoes_vermelhos: j.cartoes_vermelhos,
        })),
        jogadores_time2: time2.jogadores.map((j) => ({
          jogador_id: j.id,
          gols: j.gols,
          assistencias: j.assistencias,
          cartoes_amarelos: j.cartoes_amarelos,
          cartoes_azuis: j.cartoes_azuis,
          cartoes_vermelhos: j.cartoes_vermelhos,
        })),
        eventos: eventos.map((e) => ({
          jogador_id: e.jogador_id,
          time_id: e.time_id,
          tipo: e.tipo === 'gol_goleiro' ? 'gol' : e.tipo,
          tempo_segundos: e.tempo_segundos,
          assist_por_jogador_id: e.assist_por_jogador_id || null,
        })),
      });

      toast.success('Partida finalizada com sucesso!');
      await refetchPartidas();

      // Regra Rei da Mesa: vencedor permanece no seu slot com stats zerados
      const resetStats = (t: TimeAtivoPartida): TimeAtivoPartida => ({
        ...t,
        jogadores: t.jogadores.map((j) => ({
          ...j,
          gols: 0,
          assistencias: 0,
          cartoes_amarelos: 0,
          cartoes_azuis: 0,
          cartoes_vermelhos: 0,
        })),
      });

      if (placar1 > placar2) {
        setTime1(resetStats(time1));
        setTime2(null);
        setGoleiro2(null);
      } else if (placar2 > placar1) {
        setTime2(resetStats(time2));
        setTime1(null);
        setGoleiro1(null);
      } else {
        setTime1(null);
        setTime2(null);
        setGoleiro1(null);
        setGoleiro2(null);
      }

      setPlacar1(0);
      setPlacar2(0);
      setSegundos(0);
      setEventos([]);
      setPartidaId(null);
      setIsRodando(false);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao finalizar a partida.');
    } finally {
      setIsFinalizandoPartida(false);
    }
  };

  // Encerrar Rodada
  const handleEncerrarRodada = async () => {
    if (isRodando || partidaId) return;

    try {
      setIsFinalizandoRodada(true);
      await api.post(`/rodadas/${idRodada}/finalizar`);
      toast.success('Rodada encerrada com sucesso!');
      if (idLiga) {
        navigate(`/ligas/${idLiga}/rodadas`);
      } else {
        navigate('/rachoes');
      }
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao encerrar a rodada.');
    } finally {
      setIsFinalizandoRodada(false);
    }
  };

  if (loadingRachao || loadingTimes) {
    return (
      <div className="min-h-screen bg-[#101722] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-[#FF0B87]" />
      </div>
    );
  }

  const numeroJogo = (partidasHistorico?.length || 0) + 1;

  return (
    <PartidaLiveArena
      tituloHeader={`JOGO ${String(numeroJogo).padStart(2, '0')}`}
      subtituloHeader={rachao?.data ? `Rachão ${rachao.data}` : 'Rachão'}
      onExit={() => navigate(idLiga ? `/ligas/${idLiga}/rodadas` : '/rachoes')}
      timeA={mapTimeToLive(time1)}
      timeB={mapTimeToLive(time2)}
      timesDisponiveis={timesDisponiveisLive}
      allowTeamSelection={true}
      onSelectTeam={handleSelectTeam}
      onClearTeam={handleClearTeam}
      placarA={placar1}
      placarB={placar2}
      goleirosDisponiveis={goleirosDisponiveis}
      goleiroAId={goleiro1}
      goleiroBId={goleiro2}
      onSelectGoleiro={handleSelectGoleiro}
      segundos={segundos}
      isRunning={isRodando}
      hasStarted={Boolean(partidaId)}
      isStarting={createPartidaMutation.isPending}
      onPlayPause={handlePlayPause}
      eventos={eventos}
      onRegistrarGol={handleRegistrarGol}
      onRegistrarCartao={handleRegistrarCartao}
      onRemoverEvento={handleRemoverEvento}
      getReservasDisponiveis={getReservasDisponiveis}
      onSubstituirJogador={handleSubstituirJogador}
      allowSubstituicao={true}
      onEncerrarPartida={handleEncerrarPartida}
      isEncerrandoPartida={isFinalizandoPartida}
      onCancelarPartida={handleCancelarPartida}
      isCancelandoPartida={isCancelandoPartida}
      onEncerrarRodada={handleEncerrarRodada}
      isEncerrandoRodada={isFinalizandoRodada}
      showEncerrarRodada={true}
      labelEncerrarRodada="ENCERRAR RODADA"
    />
  );
};

export default PartidasPage;
