// Arquivo: src/features/campeonatos/routes/CampeonatoPartidaCopaPage.tsx
// Tela de Partida Ao Vivo / Súmula da Copa e Mata-Mata — integrada à interface compartilhada PartidaLiveArena

import * as React from 'react';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { AlertCircle, ArrowLeft, CheckCircle, Loader2, Minus, Plus, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { PartidaLiveArena } from '@/features/partidas/live/PartidaLiveArena';
import { TeamShield } from '@/features/partidas/live/LiveAvatar';
import {
  LiveCardType,
  LiveEvent,
  LiveGoalkeeper,
  LivePlayer,
  LiveTeam,
} from '@/features/partidas/live/types';

export interface EventoPartida {
  id: string;
  tipo: 'gol' | 'assistencia' | 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho' | 'gol_contra' | 'gol_goleiro';
  jogador_id: number;
  nome_jogador: string;
  time_id: number;
  tempo_segundos: number;
  assist_por_jogador_id?: number | null;
  nome_assistente?: string | null;
}

// --- MODAL: DISPUTA DE PÊNALTIS NO MATA-MATA ---
const ModalDisputaPenaltis: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  timeA: LiveTeam;
  timeB: LiveTeam;
  placarA: number;
  placarB: number;
  onConfirm: (penA: number, penB: number) => void;
  isLoading?: boolean;
}> = ({ isOpen, onClose, timeA, timeB, placarA, placarB, onConfirm, isLoading }) => {
  const [penA, setPenA] = useState<number>(0);
  const [penB, setPenB] = useState<number>(0);

  useEffect(() => {
    if (isOpen) {
      setPenA(0);
      setPenB(0);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const empatePenaltis = penA === penB;
  const vencedor = penA > penB ? timeA.nome : penB > penA ? timeB.nome : null;

  return (
    <Dialog open={isOpen} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="bg-[#101722] border-[#273244] max-w-md w-[calc(100vw-1.5rem)] text-white p-0 overflow-hidden rounded-2xl">
        <DialogHeader className="bg-[#1B2637] px-4 py-4 border-b border-[#273244] text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-[#FF0B87]/15 border border-[#FF0B87]/40 flex items-center justify-center mb-2">
            <Trophy className="text-[#FF0B87] w-6 h-6" />
          </div>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-lg text-center">
            Decisão por Pênaltis
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9AA7B8] mt-1 text-center">
            Mata-mata empatado em <strong className="text-white">{placarA} × {placarB}</strong>.
            Informe o placar das penalidades para definir quem avança.
          </DialogDescription>
        </DialogHeader>

        <div className="p-4 space-y-4">
          <div className="grid grid-cols-2 gap-3">
            {/* Time A */}
            <div
              className={cn(
                'p-3 rounded-xl border flex flex-col items-center transition-all',
                penA > penB ? 'bg-[#FF0B87]/15 border-[#FF0B87]' : 'bg-[#1B2637] border-[#273244]'
              )}
            >
              <TeamShield nome={timeA.nome} logoUrl={timeA.logo_url} size="sm" className="mb-2" />
              <span className="font-sport font-black uppercase text-xs text-center text-white truncate max-w-full">
                {timeA.nome}
              </span>
              <div className="flex items-center gap-2 mt-3">
                <Button
                  type="button"
                  size="icon"
                  onClick={() => setPenA((prev) => Math.max(0, prev - 1))}
                  className="h-9 w-9 rounded-lg bg-[#69778E] hover:bg-[#57647A] text-white"
                >
                  <Minus size={14} />
                </Button>
                <span className="font-mono text-2xl font-black text-white w-8 text-center tabular-nums">
                  {penA}
                </span>
                <Button
                  type="button"
                  size="icon"
                  onClick={() => setPenA((prev) => prev + 1)}
                  className="h-9 w-9 rounded-lg bg-[#FF0B87] hover:bg-[#E00674] text-white font-bold"
                >
                  <Plus size={14} />
                </Button>
              </div>
            </div>

            {/* Time B */}
            <div
              className={cn(
                'p-3 rounded-xl border flex flex-col items-center transition-all',
                penB > penA ? 'bg-[#FF0B87]/15 border-[#FF0B87]' : 'bg-[#1B2637] border-[#273244]'
              )}
            >
              <TeamShield nome={timeB.nome} logoUrl={timeB.logo_url} size="sm" className="mb-2" />
              <span className="font-sport font-black uppercase text-xs text-center text-white truncate max-w-full">
                {timeB.nome}
              </span>
              <div className="flex items-center gap-2 mt-3">
                <Button
                  type="button"
                  size="icon"
                  onClick={() => setPenB((prev) => Math.max(0, prev - 1))}
                  className="h-9 w-9 rounded-lg bg-[#69778E] hover:bg-[#57647A] text-white"
                >
                  <Minus size={14} />
                </Button>
                <span className="font-mono text-2xl font-black text-white w-8 text-center tabular-nums">
                  {penB}
                </span>
                <Button
                  type="button"
                  size="icon"
                  onClick={() => setPenB((prev) => prev + 1)}
                  className="h-9 w-9 rounded-lg bg-[#FF0B87] hover:bg-[#E00674] text-white font-bold"
                >
                  <Plus size={14} />
                </Button>
              </div>
            </div>
          </div>

          {empatePenaltis ? (
            <p className="text-center text-xs text-amber-300 font-medium bg-amber-500/10 border border-amber-500/30 py-2 px-3 rounded-xl">
              A disputa de pênaltis não pode terminar empatada.
            </p>
          ) : (
            <p className="text-center text-xs text-white font-bold bg-[#FF0B87]/15 border border-[#FF0B87]/40 py-2 px-3 rounded-xl flex items-center justify-center gap-2">
              <CheckCircle size={15} className="text-[#FF0B87]" />
              Classificado: <span className="underline">{vencedor}</span>
            </p>
          )}
        </div>

        <div className="p-3 sm:p-4 bg-[#1B2637] border-t border-[#273244] grid grid-cols-2 gap-2.5 pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <Button
            type="button"
            onClick={onClose}
            className="h-11 bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-black uppercase text-xs rounded-xl"
          >
            CANCELAR
          </Button>
          <Button
            type="button"
            disabled={empatePenaltis || isLoading}
            onClick={() => onConfirm(penA, penB)}
            className="h-11 bg-[#FF0B87] hover:bg-[#E00674] text-white font-sport font-black uppercase text-xs rounded-xl disabled:opacity-40"
          >
            {isLoading ? <Loader2 size={15} className="animate-spin mr-1.5" /> : null}
            CONFIRMAR
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

export function CampeonatoPartidaCopaPage() {
  const { id, partidaId } = useParams<{ id: string; partidaId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const campeonatoId = Number(id);
  const pId = Number(partidaId);

  const [isRunning, setIsRunning] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [segundos, setSegundos] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const [timeA, setTimeA] = useState<LiveTeam | null>(null);
  const [timeB, setTimeB] = useState<LiveTeam | null>(null);
  const [goleiroA, setGoleiroA] = useState<number | null>(null);
  const [goleiroB, setGoleiroB] = useState<number | null>(null);
  const [eventos, setEventos] = useState<LiveEvent[]>([]);
  const [modalPenaltisOpen, setModalPenaltisOpen] = useState(false);

  // 1. Detalhes da partida
  const { data: dadosPartida, isLoading: isLoadingPartida } = useQuery({
    queryKey: ['partida-detalhe', pId],
    queryFn: async () => (await api.get(`/partidas/${pId}/detalhes`)).data,
    enabled: !!pId,
  });

  // 2. Goleiros cadastrados
  const { data: goleirosLista } = useQuery({
    queryKey: ['goleiros-select'],
    queryFn: async () => (await api.get('/jogadores', { params: { posicao: 'goleiro' } })).data,
  });

  // 3. Elenco completo do campeonato (reservas para substituição)
  const { data: elencoCampeonato } = useQuery({
    queryKey: ['campeonato-elenco-completo', campeonatoId],
    queryFn: async () => (await api.get(`/campeonatos/${campeonatoId}/elenco`)).data,
    enabled: !!campeonatoId,
  });

  // Inicializa os dados da partida
  useEffect(() => {
    if (!dadosPartida) return;
    const p = dadosPartida.partida || dadosPartida;

    const rawTimeA = (dadosPartida.timeA || []).filter((j: any) => j.posicao !== 'goleiro');
    const rawTimeB = (dadosPartida.timeB || []).filter((j: any) => j.posicao !== 'goleiro');

    setTimeA({
      id: p.timeA_id,
      nome: p.timeA_nome || 'Time A',
      logo_url: p.timeA_logo || null,
      jogadores: rawTimeA.map((j: any) => ({
        id: j.jogador_id || j.id,
        nome: j.nome || j.jogador_nome,
        posicao: j.posicao,
        foto_url: j.foto_url,
        nivel: j.nivel,
        time_id: p.timeA_id,
      })),
    });

    setTimeB({
      id: p.timeB_id,
      nome: p.timeB_nome || 'Time B',
      logo_url: p.timeB_logo || null,
      jogadores: rawTimeB.map((j: any) => ({
        id: j.jogador_id || j.id,
        nome: j.nome || j.jogador_nome,
        posicao: j.posicao,
        foto_url: j.foto_url,
        nivel: j.nivel,
        time_id: p.timeB_id,
      })),
    });

    if (p.goleiro_timeA_id) setGoleiroA(Number(p.goleiro_timeA_id));
    if (p.goleiro_timeB_id) setGoleiroB(Number(p.goleiro_timeB_id));
    if (p.duracao_segundos) setSegundos(Number(p.duracao_segundos));

    if (dadosPartida.eventos && Array.isArray(dadosPartida.eventos)) {
      const mapped: LiveEvent[] = dadosPartida.eventos
        .filter((e: any) => e.tipo !== 'assistencia')
        .map((e: any) => ({
          id: String(e.id || Math.random()),
          tipo: e.tipo || 'gol',
          jogador_id: Number(e.jogador_id),
          nome_jogador: e.nome_jogador || e.jogador_nome || 'Atleta',
          time_id: Number(e.time_id),
          tempo_segundos: Number(e.tempo_segundos || (e.minuto ? e.minuto * 60 : 0)),
          assist_por_jogador_id: e.assist_por_jogador_id ? Number(e.assist_por_jogador_id) : null,
          nome_assistente: e.nome_assistente || null,
        }));
      setEventos(mapped);
      if (mapped.length > 0 || p.status === 'finalizada') {
        setHasInteracted(true);
      }
    }
  }, [dadosPartida]);

  // Cronômetro
  useEffect(() => {
    if (isRunning) {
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
  }, [isRunning]);

  const goleirosDisponiveis: LiveGoalkeeper[] = useMemo(() => {
    if (!goleirosLista || !Array.isArray(goleirosLista)) return [];
    return goleirosLista.map((g: any) => ({
      id: g.id,
      nome: g.nome,
      foto_url: g.foto_url,
      posicao: g.posicao,
    }));
  }, [goleirosLista]);

  // Placar calculado a partir dos eventos
  const placarA = useMemo(() => {
    if (!timeA || !timeB) return 0;
    const golsDiretos = eventos.filter(
      (e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.time_id === timeA.id
    ).length;
    const golsContra = eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === timeB.id).length;
    return golsDiretos + golsContra;
  }, [eventos, timeA, timeB]);

  const placarB = useMemo(() => {
    if (!timeA || !timeB) return 0;
    const golsDiretos = eventos.filter(
      (e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.time_id === timeB.id
    ).length;
    const golsContra = eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === timeA.id).length;
    return golsDiretos + golsContra;
  }, [eventos, timeA, timeB]);

  const handlePlayPause = () => {
    if (!isRunning && (!goleiroA || !goleiroB)) {
      toast.info('Selecione os goleiros das duas equipes antes de iniciar o cronômetro.');
    }
    if (!isRunning) setHasInteracted(true);
    setIsRunning((prev) => !prev);
  };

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
    if (!timeA || !timeB) return;

    if (isOwnGoal) {
      const teamCometeu = side === 'A' ? timeB : timeA;
      const novoEvento: LiveEvent = {
        id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        tipo: 'gol_contra',
        jogador_id: authorId,
        nome_jogador: authorName,
        time_id: teamCometeu.id,
        nome_time: teamCometeu.nome,
        tempo_segundos: segundos,
        assist_por_jogador_id: null,
        nome_assistente: null,
      };
      setEventos((prev) => [novoEvento, ...prev]);
      toast.info(`Gol contra registrado (${authorName})`);
      return;
    }

    const teamAlvo = side === 'A' ? timeA : timeB;
    const novoEvento: LiveEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: isGoalkeeperGoal ? 'gol_goleiro' : 'gol',
      jogador_id: authorId,
      nome_jogador: authorName,
      time_id: teamAlvo.id,
      nome_time: teamAlvo.nome,
      tempo_segundos: segundos,
      assist_por_jogador_id: assistId,
      nome_assistente: assistName,
    };
    setEventos((prev) => [novoEvento, ...prev]);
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
    const teamAlvo = side === 'A' ? timeA : timeB;
    if (!teamAlvo) return;

    const novoEvento: LiveEvent = {
      id: `ev-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
      tipo: cardType,
      jogador_id: playerId,
      nome_jogador: playerName,
      time_id: teamAlvo.id,
      nome_time: teamAlvo.nome,
      tempo_segundos: segundos,
    };
    setEventos((prev) => [novoEvento, ...prev]);
    const label = cardType === 'cartao_amarelo' ? 'Amarelo' : cardType === 'cartao_azul' ? 'Azul' : 'Vermelho';
    toast.warning(`Cartão ${label} para ${playerName}!`);
  };

  const handleRemoverEvento = (eventoId: string) => {
    setEventos((prev) => prev.filter((e) => e.id !== eventoId));
    toast.info('Evento removido da súmula.');
  };

  // Reservas disponíveis para substituição (exclui em campo e goleiros)
  const getReservasDisponiveis = (_side: 'A' | 'B'): LivePlayer[] => {
    if (!elencoCampeonato) return [];
    const idsEmCampo = new Set<number>([
      ...(timeA?.jogadores.map((j) => j.id) || []),
      ...(timeB?.jogadores.map((j) => j.id) || []),
    ]);

    const todos: any[] = [];
    if (Array.isArray(elencoCampeonato)) {
      elencoCampeonato.forEach((item: any) => {
        if (item?.jogadores && Array.isArray(item.jogadores)) {
          todos.push(...item.jogadores);
        } else if (item?.id || item?.jogador_id) {
          todos.push(item);
        }
      });
    } else if (typeof elencoCampeonato === 'object') {
      Object.values(elencoCampeonato).forEach((group: any) => {
        if (group?.jogadores && Array.isArray(group.jogadores)) {
          todos.push(...group.jogadores);
        }
      });
    }

    return todos
      .filter((a) => !idsEmCampo.has(a.jogador_id || a.id) && a.posicao !== 'goleiro')
      .map((a) => ({
        id: a.jogador_id || a.id,
        nome: a.nome || a.jogador_nome,
        posicao: a.posicao,
        foto_url: a.foto_url,
        nivel: a.nivel,
      }));
  };

  const handleSubstituirJogador = (side: 'A' | 'B', jogadorSai: LivePlayer, jogadorEntra: LivePlayer) => {
    const setTarget = side === 'A' ? setTimeA : setTimeB;
    setTarget((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) =>
          j.id === jogadorSai.id ? { ...jogadorEntra, time_id: prev.id } : j
        ),
      };
    });
    toast.success(`Substituição: ${jogadorSai.nome} ➔ ${jogadorEntra.nome}`);
  };

  // Finalização no backend preservando contrato completo da Copa
  const finalizarMutation = useMutation({
    mutationFn: async (dadosPenaltis?: { penA: number; penB: number }) => {
      if (!timeA || !timeB) throw new Error('Equipes não carregadas.');

      const mapJogadores = (jogadores: LivePlayer[], tId: number) =>
        jogadores.map((j) => ({
          id: j.id,
          jogador_id: j.id,
          time_id: tId,
          nome: j.nome,
          gols: eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.jogador_id === j.id).length,
          assistencias: eventos.filter((e) => e.assist_por_jogador_id === j.id).length,
          cartoes_amarelos: eventos.filter((e) => e.tipo === 'cartao_amarelo' && e.jogador_id === j.id).length,
          cartoes_azuis: eventos.filter((e) => e.tipo === 'cartao_azul' && e.jogador_id === j.id).length,
          cartoes_vermelhos: eventos.filter((e) => e.tipo === 'cartao_vermelho' && e.jogador_id === j.id).length,
        }));

      const penA = dadosPenaltis ? dadosPenaltis.penA : (dadosPartida?.partida?.placar_penaltis_timeA ?? null);
      const penB = dadosPenaltis ? dadosPenaltis.penB : (dadosPartida?.partida?.placar_penaltis_timeB ?? null);

      // Reconstitui eventos incluindo evento 'assistencia' separado conforme esperado pelo backend de Copa
      const eventosPayload: any[] = [];
      eventos.forEach((e) => {
        eventosPayload.push({
          tipo: e.tipo,
          jogador_id: e.jogador_id,
          time_id: e.time_id,
          tempo_segundos: e.tempo_segundos,
          assist_por_jogador_id: e.assist_por_jogador_id || null,
        });
        if ((e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.assist_por_jogador_id) {
          eventosPayload.push({
            tipo: 'assistencia',
            jogador_id: e.assist_por_jogador_id,
            time_id: e.time_id,
            tempo_segundos: e.tempo_segundos,
            assist_por_jogador_id: null,
          });
        }
      });

      await api.put(`/partidas/${pId}/finalizar`, {
        placar_timeA: placarA,
        placar_timeB: placarB,
        placar_penaltis_timeA: penA,
        placar_penaltis_timeB: penB,
        timeA_id: timeA.id,
        timeB_id: timeB.id,
        goleiro_timeA_id: goleiroA,
        goleiro_timeB_id: goleiroB,
        duracao_segundos: segundos,
        timeA_jogadores: mapJogadores(timeA.jogadores, timeA.id),
        timeB_jogadores: mapJogadores(timeB.jogadores, timeB.id),
        eventos: eventosPayload,
      });
    },
    onSuccess: () => {
      toast.success('Partida finalizada e salva no campeonato com sucesso!');
      queryClient.invalidateQueries({ queryKey: ['campeonato', campeonatoId] });
      queryClient.invalidateQueries({ queryKey: ['campeonatos', campeonatoId] });
      queryClient.invalidateQueries({ queryKey: ['campeonato', campeonatoId, 'fase-grupos', 'partidas'] });
      queryClient.invalidateQueries({ queryKey: ['partida-detalhe', pId] });
      navigate(`/campeonatos/${campeonatoId}`);
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erro ao finalizar a partida.');
    },
  });

  if (isLoadingPartida) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#101722]">
        <Loader2 className="h-10 w-10 animate-spin text-[#FF0B87]" />
      </div>
    );
  }

  if (!dadosPartida || !timeA || !timeB) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#101722] text-white px-4">
        <AlertCircle size={40} className="text-[#EF4148]" />
        <p className="font-sport font-black uppercase text-lg text-center">
          Partida ou Equipes não encontradas.
        </p>
        <Link to={`/campeonatos/${campeonatoId}`}>
          <Button className="bg-[#69778E] hover:bg-[#57647A] text-white font-sport font-bold uppercase text-xs">
            <ArrowLeft size={16} className="mr-2" /> Voltar ao Campeonato
          </Button>
        </Link>
      </div>
    );
  }

  const p = dadosPartida.partida || dadosPartida;
  const isMataMata = p?.fase === 'mata_mata';
  const faseLabel = isMataMata
    ? (p?.fase_mata_mata || 'Mata-Mata').replace('_', ' ').toUpperCase()
    : 'FASE DE GRUPOS';

  return (
    <>
      <PartidaLiveArena
        tituloHeader={faseLabel}
        subtituloHeader="Campeonato"
        onExit={() => navigate(`/campeonatos/${campeonatoId}`)}
        timeA={timeA}
        timeB={timeB}
        allowTeamSelection={false}
        placarA={placarA}
        placarB={placarB}
        placarPenaltisA={p?.placar_penaltis_timeA ?? null}
        placarPenaltisB={p?.placar_penaltis_timeB ?? null}
        goleirosDisponiveis={goleirosDisponiveis}
        goleiroAId={goleiroA}
        goleiroBId={goleiroB}
        onSelectGoleiro={(side, gkId) => {
          if (side === 'A') setGoleiroA(gkId);
          else setGoleiroB(gkId);
        }}
        segundos={segundos}
        isRunning={isRunning}
        hasStarted={hasInteracted || segundos > 0 || eventos.length > 0}
        onPlayPause={handlePlayPause}
        eventos={eventos}
        onRegistrarGol={handleRegistrarGol}
        onRegistrarCartao={handleRegistrarCartao}
        onRemoverEvento={handleRemoverEvento}
        getReservasDisponiveis={getReservasDisponiveis}
        onSubstituirJogador={handleSubstituirJogador}
        allowSubstituicao={true}
        onEncerrarPartida={() => {
          if (isMataMata && placarA === placarB) {
            setModalPenaltisOpen(true);
            return;
          }
          finalizarMutation.mutate(undefined);
        }}
        isEncerrandoPartida={finalizarMutation.isPending}
        showEncerrarRodada={false}
      />

      <ModalDisputaPenaltis
        isOpen={modalPenaltisOpen}
        onClose={() => setModalPenaltisOpen(false)}
        timeA={timeA}
        timeB={timeB}
        placarA={placarA}
        placarB={placarB}
        onConfirm={(penA, penB) => {
          setModalPenaltisOpen(false);
          finalizarMutation.mutate({ penA, penB });
        }}
        isLoading={finalizarMutation.isPending}
      />
    </>
  );
}

export default CampeonatoPartidaCopaPage;
