// Arquivo: src/features/campeonatos/routes/CampeonatoPartidaLivePage.tsx
// Tela de Partidas Ao Vivo de Rodada (Campeonatos/Liga) — integrada à interface compartilhada PartidaLiveArena

import React, { useState, useEffect, useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';

import { usePartidaLiveStore, EventoLocal } from '@/store/usePartidaLiveStore';
import {
  useElencoRodada,
  useSalvarPartidaCampeonato,
  useFinalizarRodada,
} from '@/features/rodadas/api/useCampeonatoRodadas';
import { TimeEmPartida } from '@/@types/partida';
import { PartidaLiveArena } from '@/features/partidas/live/PartidaLiveArena';
import {
  LiveCardType,
  LiveEvent,
  LiveGoalkeeper,
  LivePlayer,
  LiveTeam,
} from '@/features/partidas/live/types';

export const CampeonatoPartidaLivePage: React.FC = () => {
  const { id, rodadaId } = useParams<{ id: string; rodadaId: string }>();
  const navigate = useNavigate();
  const cId = Number(id);
  const rId = Number(rodadaId);

  const store = usePartidaLiveStore();
  const [segundosDisplay, setSegundosDisplay] = useState(0);

  // Dados da rodada e goleiros
  const { data: elenco, isLoading: loadingElenco } = useElencoRodada(rId);
  const { data: goleiros } = useQuery({
    queryKey: ['goleiros'],
    queryFn: async () => (await api.get('/jogadores', { params: { posicao: 'goleiro' } })).data,
  });

  const salvarPartidaMutation = useSalvarPartidaCampeonato();
  const finalizarRodadaMutation = useFinalizarRodada();

  // Limpa store se for de outra rodada
  useEffect(() => {
    if (store.rodadaId && store.rodadaId !== rId) {
      store.finalizarPartida();
    }
  }, [rId, store.rodadaId]);

  // Cronômetro reativo
  useEffect(() => {
    setSegundosDisplay(store.getSegundosAtuais());
    if (!store.isRunning) return;

    const interval = setInterval(() => {
      setSegundosDisplay(store.getSegundosAtuais());
    }, 1000);
    return () => clearInterval(interval);
  }, [store.isRunning, store.startTime, store.accumulatedTime]);

  // Agrupa os times disponíveis pelo elenco da rodada
  const timesDisponiveis = useMemo<TimeEmPartida[]>(() => {
    if (!elenco) return [];
    const map = new Map<number, TimeEmPartida>();
    elenco.forEach((item) => {
      if (!map.has(item.time_id)) {
        map.set(item.time_id, {
          numero: item.time_id,
          nome: item.nome_time,
          logo_url: item.logo_time,
          jogadores: [],
        });
      }
      map.get(item.time_id)!.jogadores.push({
        id: item.jogador_id,
        nome: item.nome_jogador,
        foto_url: item.foto_url,
        nivel: item.nivel,
        posicao: item.posicao,
        time_id: item.time_id,
        is_capitao: item.is_capitao,
      });
    });
    return Array.from(map.values());
  }, [elenco]);

  const timesDisponiveisLive = useMemo<LiveTeam[]>(
    () =>
      timesDisponiveis.map((t) => ({
        id: t.numero,
        nome: t.nome,
        logo_url: t.logo_url || null,
        jogadores: t.jogadores.map((j) => ({
          id: j.id,
          nome: j.nome,
          foto_url: j.foto_url,
          posicao: j.posicao,
          nivel: j.nivel,
          time_id: t.numero,
        })),
      })),
    [timesDisponiveis]
  );

  const goleirosDisponiveis = useMemo<LiveGoalkeeper[]>(() => {
    if (!goleiros || !Array.isArray(goleiros)) return [];
    return goleiros.map((g: any) => ({
      id: g.id,
      nome: g.nome,
      foto_url: g.foto_url,
      posicao: g.posicao,
    }));
  }, [goleiros]);

  const mapStoreTimeToLive = (t: TimeEmPartida | null): LiveTeam | null => {
    if (!t) return null;
    return {
      id: t.numero,
      nome: t.nome,
      logo_url: t.logo_url || null,
      jogadores: t.jogadores.map((j) => ({
        id: j.id,
        nome: j.nome,
        foto_url: j.foto_url,
        posicao: j.posicao,
        nivel: j.nivel,
        time_id: t.numero,
      })),
    };
  };

  // Placar calculado a partir dos eventos na store
  const placarA = useMemo(() => {
    if (!store.timeA || !store.timeB) return 0;
    const diretos = store.eventos.filter((e) => e.tipo === 'gol' && e.time_id === store.timeA!.numero).length;
    const contra = store.eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === store.timeB!.numero).length;
    return diretos + contra;
  }, [store.eventos, store.timeA, store.timeB]);

  const placarB = useMemo(() => {
    if (!store.timeA || !store.timeB) return 0;
    const diretos = store.eventos.filter((e) => e.tipo === 'gol' && e.time_id === store.timeB!.numero).length;
    const contra = store.eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === store.timeA!.numero).length;
    return diretos + contra;
  }, [store.eventos, store.timeA, store.timeB]);

  // Mapeia eventos da store para LiveEvent[]
  const eventosLive = useMemo<LiveEvent[]>(() => {
    return [...store.eventos].reverse().map((e) => {
      const assistPlayer =
        e.assist_por && store.timeA && store.timeB
          ? [...store.timeA.jogadores, ...store.timeB.jogadores].find((j) => j.id === e.assist_por) ||
            goleirosDisponiveis.find((g) => g.id === e.assist_por)
          : null;
      return {
        id: e.id,
        tipo: e.tipo,
        jogador_id: e.jogador_id,
        nome_jogador: e.nome_jogador,
        time_id: e.time_id,
        tempo_segundos: e.tempo_segundos,
        assist_por_jogador_id: e.assist_por || null,
        nome_assistente: assistPlayer?.nome || null,
      };
    });
  }, [store.eventos, store.timeA, store.timeB, goleirosDisponiveis]);

  const handleSelectTeam = (side: 'A' | 'B', liveTeam: LiveTeam) => {
    const bruto = timesDisponiveis.find((t) => t.numero === liveTeam.id);
    if (!bruto) return;
    const jaIniciada = store.isRunning || segundosDisplay > 0 || store.eventos.length > 0;
    if (side === 'A') {
      usePartidaLiveStore.setState({
        rodadaId: rId,
        isActive: true,
        timeA: bruto,
        ...(jaIniciada ? { eventos: [], tempoAcumulado: 0, timestampInicio: null, isRunning: false } : {}),
      });
    } else {
      usePartidaLiveStore.setState({
        rodadaId: rId,
        isActive: true,
        timeB: bruto,
        ...(jaIniciada ? { eventos: [], tempoAcumulado: 0, timestampInicio: null, isRunning: false } : {}),
      });
    }
    if (jaIniciada) {
      toast.info('Partida reiniciada com o novo time.');
    }
  };

  const handleClearTeam = (side: 'A' | 'B') => {
    if (store.isRunning) return;
    const jaIniciada = segundosDisplay > 0 || store.eventos.length > 0;
    if (side === 'A') {
      usePartidaLiveStore.setState({
        timeA: null,
        goleiroA: null,
        ...(jaIniciada ? { eventos: [], tempoAcumulado: 0, timestampInicio: null, isRunning: false } : {}),
      });
    } else {
      usePartidaLiveStore.setState({
        timeB: null,
        goleiroB: null,
        ...(jaIniciada ? { eventos: [], tempoAcumulado: 0, timestampInicio: null, isRunning: false } : {}),
      });
    }
    if (jaIniciada) {
      toast.info('Partida reiniciada para troca de time.');
    }
  };

  const handleCancelarPartida = () => {
    usePartidaLiveStore.setState({
      timeA: null,
      timeB: null,
      goleiroA: null,
      goleiroB: null,
      eventos: [],
      tempoAcumulado: 0,
      timestampInicio: null,
      isRunning: false,
      isActive: false,
    });
    toast.info('Partida cancelada. Selecione os times novamente.');
  };

  const handleSelectGoleiro = (side: 'A' | 'B', gkId: number) => {
    if (store.isRunning) return;
    if (side === 'A') store.setGoleiros(gkId, store.goleiroB);
    else store.setGoleiros(store.goleiroA, gkId);
  };

  const handlePlayPause = () => {
    if (store.isRunning) {
      store.pause();
      return;
    }
    if (!store.timeA || !store.timeB) {
      toast.warning('Selecione os dois times antes de iniciar.');
      return;
    }
    if (!store.goleiroA || !store.goleiroB) {
      toast.error('É obrigatório selecionar os goleiros das duas equipes.');
      return;
    }
    store.play();
  };

  const handleRegistrarGol = ({
    side,
    authorId,
    authorName,
    assistId,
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
    if (!store.timeA || !store.timeB) return;
    const tempoSeg = store.getSegundosAtuais();
    const min = Math.floor(tempoSeg / 60);
    const sec = tempoSeg % 60;
    const tempoFmt = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

    if (isOwnGoal) {
      const teamCometeu = side === 'A' ? store.timeB : store.timeA;
      const ev: EventoLocal = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        tipo: 'gol_contra',
        jogador_id: authorId,
        nome_jogador: authorName,
        time_id: teamCometeu.numero,
        tempo: tempoFmt,
        tempo_segundos: tempoSeg,
      };
      store.addEvento(ev);
      toast.info(`Gol contra registrado (${authorName})`);
      return;
    }

    const teamAlvo = side === 'A' ? store.timeA : store.timeB;
    const ev: EventoLocal = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tipo: 'gol',
      jogador_id: authorId,
      nome_jogador: isGoalkeeperGoal ? `${authorName} (Goleiro)` : authorName,
      time_id: teamAlvo.numero,
      tempo: tempoFmt,
      tempo_segundos: tempoSeg,
      assist_por: assistId || undefined,
    };
    store.addEvento(ev);
    toast.success(`Gol registrado para ${authorName}!`);
  };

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
    const teamAlvo = side === 'A' ? store.timeA : store.timeB;
    if (!teamAlvo) return;
    const tempoSeg = store.getSegundosAtuais();
    const min = Math.floor(tempoSeg / 60);
    const sec = tempoSeg % 60;
    const tempoFmt = `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}`;

    const ev: EventoLocal = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      tipo: cardType,
      jogador_id: playerId,
      nome_jogador: playerName,
      time_id: teamAlvo.numero,
      tempo: tempoFmt,
      tempo_segundos: tempoSeg,
    };
    store.addEvento(ev);
    const label = cardType === 'cartao_amarelo' ? 'Amarelo' : cardType === 'cartao_azul' ? 'Azul' : 'Vermelho';
    toast.warning(`Cartão ${label} para ${playerName}!`);
  };

  const getReservasDisponiveis = (_side: 'A' | 'B'): LivePlayer[] => {
    if (!elenco) return [];
    const emCampo = new Set<number>([
      ...(store.timeA?.jogadores.map((j) => j.id) || []),
      ...(store.timeB?.jogadores.map((j) => j.id) || []),
    ]);

    return elenco
      .filter((item) => !emCampo.has(item.jogador_id))
      .map((item) => ({
        id: item.jogador_id,
        nome: item.nome_jogador,
        foto_url: item.foto_url,
        posicao: item.posicao,
        nivel: item.nivel,
        time_id: item.time_id,
      }));
  };

  // Substituição preservando eventos e tempo na store
  const handleSubstituirJogador = (side: 'A' | 'B', jogadorSai: LivePlayer, jogadorEntra: LivePlayer) => {
    if (store.isRunning) {
      toast.warning('Pause o cronômetro para realizar substituições.');
      return;
    }

    const currentTeam = side === 'A' ? store.timeA : store.timeB;
    if (!currentTeam) return;

    const updatedPlayers = currentTeam.jogadores.map((j) =>
      j.id === jogadorSai.id
        ? {
            id: jogadorEntra.id,
            nome: jogadorEntra.nome,
            foto_url: jogadorEntra.foto_url,
            nivel: jogadorEntra.nivel,
            posicao: jogadorEntra.posicao,
            time_id: currentTeam.numero,
          }
        : j
    );

    if (side === 'A') {
      usePartidaLiveStore.setState({ timeA: { ...currentTeam, jogadores: updatedPlayers } });
    } else {
      usePartidaLiveStore.setState({ timeB: { ...currentTeam, jogadores: updatedPlayers } });
    }
    toast.success(`Substituição: ${jogadorSai.nome} ➔ ${jogadorEntra.nome}`);
  };

  const handleEncerrarPartida = async () => {
    if (!store.timeA || !store.timeB) return;

    try {
      await salvarPartidaMutation.mutateAsync({
        rodadaId: rId,
        timeA_id: store.timeA.numero,
        timeB_id: store.timeB.numero,
        placar_timeA: placarA,
        placar_timeB: placarB,
        duracao_segundos: store.getSegundosAtuais(),
        goleiro_timeA_id: store.goleiroA,
        goleiro_timeB_id: store.goleiroB,
        timeA_jogadores: store.timeA.jogadores.map((j) => ({
          id: j.id,
          nome: j.nome,
          foto_url: j.foto_url || null,
        })),
        timeB_jogadores: store.timeB.jogadores.map((j) => ({
          id: j.id,
          nome: j.nome,
          foto_url: j.foto_url || null,
        })),
        eventos: store.eventos.map((e) => ({
          tipo: e.tipo,
          jogador_id: e.jogador_id,
          time_id: e.time_id,
          tempo_segundos: e.tempo_segundos,
          assist_por_jogador_id: e.assist_por || null,
        })),
      });

      toast.success('Partida salva com sucesso!');

      // Regra "Quem ganha fica" preservada
      if (placarA > placarB && store.timeA) {
        const cleanPlayers = store.timeA.jogadores.filter((j) => j.id !== store.goleiroA);
        usePartidaLiveStore.setState({
          timeA: { ...store.timeA, jogadores: cleanPlayers },
          timeB: null,
          goleiroB: null,
          eventos: [],
          isRunning: false,
          startTime: null,
          accumulatedTime: 0,
        });
      } else if (placarB > placarA && store.timeB) {
        const cleanPlayers = store.timeB.jogadores.filter((j) => j.id !== store.goleiroB);
        usePartidaLiveStore.setState({
          timeA: null,
          goleiroA: null,
          timeB: { ...store.timeB, jogadores: cleanPlayers },
          eventos: [],
          isRunning: false,
          startTime: null,
          accumulatedTime: 0,
        });
      } else {
        store.finalizarPartida();
      }
      setSegundosDisplay(0);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao salvar partida.');
    }
  };

  const handleEncerrarRodada = async () => {
    try {
      await finalizarRodadaMutation.mutateAsync(rId);
      store.finalizarPartida();
      toast.success('Rodada encerrada com sucesso!');
      navigate(`/campeonatos/${cId}`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Erro ao encerrar rodada.');
    }
  };

  if (loadingElenco) {
    return (
      <div className="min-h-screen bg-[#101722] flex items-center justify-center">
        <Loader2 className="w-10 h-10 animate-spin text-[#FF0B87]" />
      </div>
    );
  }

  const hasStarted = store.isRunning || segundosDisplay > 0 || store.eventos.length > 0;

  return (
    <PartidaLiveArena
      tituloHeader="PARTIDA DA RODADA"
      subtituloHeader="Campeonato"
      onExit={() => navigate(`/campeonatos/${cId}`)}
      timeA={mapStoreTimeToLive(store.timeA)}
      timeB={mapStoreTimeToLive(store.timeB)}
      timesDisponiveis={timesDisponiveisLive}
      allowTeamSelection={true}
      onSelectTeam={handleSelectTeam}
      onClearTeam={handleClearTeam}
      placarA={placarA}
      placarB={placarB}
      goleirosDisponiveis={goleirosDisponiveis}
      goleiroAId={store.goleiroA}
      goleiroBId={store.goleiroB}
      onSelectGoleiro={handleSelectGoleiro}
      segundos={segundosDisplay}
      isRunning={store.isRunning}
      hasStarted={hasStarted}
      onPlayPause={handlePlayPause}
      eventos={eventosLive}
      onRegistrarGol={handleRegistrarGol}
      onRegistrarCartao={handleRegistrarCartao}
      onRemoverEvento={(idEv) => {
        store.removeEvento(idEv);
        toast.info('Evento removido da súmula.');
      }}
      getReservasDisponiveis={getReservasDisponiveis}
      onSubstituirJogador={handleSubstituirJogador}
      allowSubstituicao={true}
      onEncerrarPartida={handleEncerrarPartida}
      isEncerrandoPartida={salvarPartidaMutation.isPending}
      onCancelarPartida={handleCancelarPartida}
      onEncerrarRodada={handleEncerrarRodada}
      isEncerrandoRodada={finalizarRodadaMutation.isPending}
      showEncerrarRodada={true}
      labelEncerrarRodada="ENCERRAR RODADA DO DIA"
    />
  );
};

export default CampeonatoPartidaLivePage;
