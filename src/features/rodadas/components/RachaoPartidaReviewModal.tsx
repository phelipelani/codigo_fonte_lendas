// Arquivo: src/features/rodadas/components/RachaoPartidaReviewModal.tsx
import * as React from 'react';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { 
  Loader2, Trophy, Clock, ArrowLeftRight, Trash2, Plus, 
  UserPlus, Shield, Users, CheckCircle2, AlertCircle, Edit3
} from 'lucide-react';
import api from '@/api';
import { toast } from 'sonner';
import { useAuth } from '@/hooks/useAuth';
import { getTeamConfig } from '../config/teamColors';
import { RachaoSubstituicaoModal } from './RachaoSubstituicaoModal';
import { JogadorComTime } from '../api/useGetTimes';
import { cn } from '@/lib/utils';

export interface EventoPartidaEditavel {
  id: string;
  tipo: 'gol' | 'gol_contra' | 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho';
  jogador_id: number;
  time_id: number;
  assist_por_jogador_id?: number | null;
  nome_jogador: string;
  nome_assist?: string | null;
}

export interface JogadorEscaladoPartida {
  id: number;
  jogador_id?: number;
  nome: string;
  posicao?: string;
  foto_url?: string;
  joga_recuado?: boolean | number;
  nivel?: number;
}

interface Props {
  isOpen: boolean;
  onClose: () => void;
  partidaId: number | null;
  rodadaId: number;
}

export const RachaoPartidaReviewModal: React.FC<Props> = ({
  isOpen,
  onClose,
  partidaId,
  rodadaId,
}) => {
  const queryClient = useQueryClient();
  const { isAdmin } = useAuth();

  // Estados locais da partida para visualização e edição interativa
  const [eventos, setEventos] = React.useState<EventoPartidaEditavel[]>([]);
  const [timeAJogadores, setTimeAJogadores] = React.useState<JogadorEscaladoPartida[]>([]);
  const [timeBJogadores, setTimeBJogadores] = React.useState<JogadorEscaladoPartida[]>([]);
  const [loaded, setLoaded] = React.useState(false);

  // Estados do formulário de adicionar ação
  const [addTimeId, setAddTimeId] = React.useState('');
  const [addAutorId, setAddAutorId] = React.useState('');
  const [addAssistId, setAddAssistId] = React.useState('sem_assist');
  const [tipoEvento, setTipoEvento] = React.useState<EventoPartidaEditavel['tipo']>('gol');

  // Estado para modal de substituição de jogador
  const [substituicaoState, setSubstituicaoState] = React.useState<{
    isOpen: boolean;
    jogadorSaindo: {
      id: number;
      nome: string;
      time_id: number;
      timeNome: string;
    } | null;
  }>({
    isOpen: false,
    jogadorSaindo: null,
  });

  // Placar oficial gerenciado em estado local (inicializado com dados reais da partida)
  const [placarA, setPlacarA] = React.useState<number>(0);
  const [placarB, setPlacarB] = React.useState<number>(0);

  // Busca detalhes da partida
  const { data: detalhes, isLoading } = useQuery({
    queryKey: ['partida-detalhes', partidaId],
    queryFn: async () => {
      if (!partidaId) return null;
      const res = await api.get(`/partidas/${partidaId}/detalhes`);
      return res.data;
    },
    enabled: isOpen && !!partidaId,
    staleTime: 0,
  });

  // Reseta flag de carregamento sempre que muda a partida
  React.useEffect(() => {
    setLoaded(false);
  }, [partidaId]);

  // Sincroniza estado quando os detalhes chegam
  React.useEffect(() => {
    if (detalhes && !loaded) {
      const timeA = (detalhes.timeA || []).map((j: any) => ({
        id: Number(j.jogador_id || j.id),
        jogador_id: Number(j.jogador_id || j.id),
        nome: j.nome,
        posicao: j.posicao,
        foto_url: j.foto_url,
        joga_recuado: j.joga_recuado,
        nivel: j.nivel,
      }));

      const timeB = (detalhes.timeB || []).map((j: any) => ({
        id: Number(j.jogador_id || j.id),
        jogador_id: Number(j.jogador_id || j.id),
        nome: j.nome,
        posicao: j.posicao,
        foto_url: j.foto_url,
        joga_recuado: j.joga_recuado,
        nivel: j.nivel,
      }));

      const evs: EventoPartidaEditavel[] = (detalhes.eventos || [])
        .map((e: any) => ({
          ...e,
          tipo: e.tipo === 'gol_goleiro' ? 'gol' : e.tipo,
        }))
        .filter((e: any) => ['gol', 'gol_contra', 'cartao_amarelo', 'cartao_azul', 'cartao_vermelho'].includes(e.tipo))
        .map((e: any) => ({
          id: String(e.id || `ev-${Math.random()}`),
          tipo: e.tipo,
          jogador_id: Number(e.jogador_id),
          time_id: Number(e.time_id),
          assist_por_jogador_id: e.assist_por_jogador_id ? Number(e.assist_por_jogador_id) : null,
          nome_jogador: e.jogador_nome || e.nome_jogador || 'Atleta',
          nome_assist: e.nome_assistente || null,
        }));

      setTimeAJogadores(timeA);
      setTimeBJogadores(timeB);
      setEventos(evs);
      setPlacarA(detalhes.partida?.placar_timeA ?? 0);
      setPlacarB(detalhes.partida?.placar_timeB ?? 0);
      setLoaded(true);
    }
  }, [detalhes, loaded]);

  // Reset ao fechar modal
  React.useEffect(() => {
    if (!isOpen) {
      setLoaded(false);
      setEventos([]);
      setTimeAJogadores([]);
      setTimeBJogadores([]);
      setAddTimeId('');
      setAddAutorId('');
      setAddAssistId('sem_assist');
      setSubstituicaoState({ isOpen: false, jogadorSaindo: null });
    }
  }, [isOpen]);

  // Placar calculado pelos eventos
  const timeAId = detalhes?.partida?.timeA_id;
  const timeBId = detalhes?.partida?.timeB_id;

  // Resolução robusta de pertencimento de evento ao Time A
  const isTimeAEvent = React.useCallback((e: EventoPartidaEditavel) => {
    // 1. Se o atleta está no elenco escalado do Time A
    if (timeAJogadores.some((j) => Number(j.id) === Number(e.jogador_id))) return true;
    // 2. Se o ID do time bate com o Time A
    if (timeAId && Number(e.time_id) === Number(timeAId)) return true;
    // 3. Se time_id for o slot 1
    if (Number(e.time_id) === 1) return true;
    return false;
  }, [timeAId, timeAJogadores]);

  // Resolução robusta de pertencimento de evento ao Time B
  const isTimeBEvent = React.useCallback((e: EventoPartidaEditavel) => {
    // 1. Se o atleta está no elenco escalado do Time B
    if (timeBJogadores.some((j) => Number(j.id) === Number(e.jogador_id))) return true;
    // 2. Se o ID do time bate com o Time B
    if (timeBId && Number(e.time_id) === Number(timeBId)) return true;
    // 3. Se time_id for o slot 2
    if (Number(e.time_id) === 2) return true;
    return false;
  }, [timeBId, timeBJogadores]);

  // Adicionar ação na súmula
  const handleAddAcao = () => {
    if (!addTimeId || !addAutorId) {
      toast.warning('Selecione o time e o atleta responsável.');
      return;
    }

    const tId = Number(addTimeId);
    const aId = Number(addAutorId);
    const asId = addAssistId === 'sem_assist' ? null : Number(addAssistId);

    const isA = tId === timeAId || String(tId) === String(timeAId);
    const listaTime = isA ? timeAJogadores : timeBJogadores;
    const autor = listaTime.find((j) => j.id === aId);
    const assist = asId ? listaTime.find((j) => j.id === asId) : null;

    const novoEvento: EventoPartidaEditavel = {
      id: `local-${Date.now()}-${Math.random()}`,
      tipo: tipoEvento,
      time_id: tId,
      jogador_id: aId,
      assist_por_jogador_id: asId,
      nome_jogador: autor?.nome || 'Atleta',
      nome_assist: assist?.nome || null,
    };

    setEventos((prev) => [...prev, novoEvento]);

    // Atualiza o placar correspondente
    if (tipoEvento === 'gol') {
      if (isA) setPlacarA((p) => p + 1);
      else setPlacarB((p) => p + 1);
    } else if (tipoEvento === 'gol_contra') {
      if (isA) setPlacarB((p) => p + 1);
      else setPlacarA((p) => p + 1);
    }

    setAddAutorId('');
    setAddAssistId('sem_assist');
    toast.success('Ação adicionada na súmula!');
  };

  // Remover ação da súmula
  const handleRemoveAcao = (id: string) => {
    const ev = eventos.find((e) => e.id === id);
    if (ev) {
      if (ev.tipo === 'gol') {
        if (isTimeAEvent(ev)) setPlacarA((p) => Math.max(0, p - 1));
        else setPlacarB((p) => Math.max(0, p - 1));
      } else if (ev.tipo === 'gol_contra') {
        if (isTimeAEvent(ev)) setPlacarB((p) => Math.max(0, p - 1));
        else setPlacarA((p) => Math.max(0, p - 1));
      }
    }
    setEventos((prev) => prev.filter((e) => e.id !== id));
    toast.info('Ação removida da súmula.');
  };

  // Abrir modal de substituição para determinado jogador
  const handleAbrirSubstituicao = (
    jogador: JogadorEscaladoPartida,
    timeId: number,
    timeNome: string
  ) => {
    setSubstituicaoState({
      isOpen: true,
      jogadorSaindo: {
        id: jogador.id,
        nome: jogador.nome,
        time_id: timeId,
        timeNome: timeNome,
      },
    });
  };

  // Confirmar substituição: substitui o jogador no time específico da partida
  const handleConfirmarSubstituicao = (jogadorEntrando: JogadorComTime) => {
    const saindo = substituicaoState.jogadorSaindo;
    if (!saindo) return;

    const novoAtleta: JogadorEscaladoPartida = {
      id: jogadorEntrando.id,
      jogador_id: jogadorEntrando.id,
      nome: jogadorEntrando.nome,
      posicao: jogadorEntrando.posicao,
      foto_url: jogadorEntrando.foto_url,
      joga_recuado: jogadorEntrando.joga_recuado,
      nivel: jogadorEntrando.nivel,
    };

    if (saindo.time_id === timeAId) {
      setTimeAJogadores((prev) =>
        prev.map((j) => (j.id === saindo.id ? novoAtleta : j))
      );
    } else {
      setTimeBJogadores((prev) =>
        prev.map((j) => (j.id === saindo.id ? novoAtleta : j))
      );
    }

    // Atualiza nomes em eventos se o jogador já tiver eventos marcados
    setEventos((prev) =>
      prev.map((ev) => {
        let atualizado = { ...ev };
        if (ev.jogador_id === saindo.id && ev.time_id === saindo.time_id) {
          atualizado.jogador_id = jogadorEntrando.id;
          atualizado.nome_jogador = jogadorEntrando.nome;
        }
        if (ev.assist_por_jogador_id === saindo.id) {
          atualizado.assist_por_jogador_id = jogadorEntrando.id;
          atualizado.nome_assist = jogadorEntrando.nome;
        }
        return atualizado;
      })
    );

    toast.success(
      `${saindo.nome} substituído por ${jogadorEntrando.nome} no ${saindo.timeNome}!`
    );
  };

  // Salvar no backend via PUT /partidas/:id
  const saveMutation = useMutation({
    mutationFn: async () => {
      if (!partidaId) return;

      const payload = {
        placar_timeA: placarA,
        placar_timeB: placarB,
        duracao_segundos: detalhes?.partida?.duracao_segundos || 0,
        timeA_jogadores: timeAJogadores.map((j) => ({
          id: j.id,
          jogador_id: j.id,
          nome: j.nome,
          posicao: j.posicao,
          joga_recuado: j.joga_recuado,
        })),
        timeB_jogadores: timeBJogadores.map((j) => ({
          id: j.id,
          jogador_id: j.id,
          nome: j.nome,
          posicao: j.posicao,
          joga_recuado: j.joga_recuado,
        })),
        eventos: eventos.map((e) => ({
          tipo: e.tipo,
          jogador_id: e.jogador_id,
          time_id: e.time_id,
          assist_por_jogador_id: e.assist_por_jogador_id,
          tempo_segundos: 0,
        })),
      };

      await api.put(`/partidas/${partidaId}`, payload);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rodada', rodadaId, 'partidas'] });
      queryClient.invalidateQueries({ queryKey: ['partida-detalhes', partidaId] });
      queryClient.invalidateQueries({ queryKey: ['rodadas', rodadaId] });
      queryClient.invalidateQueries({ queryKey: ['relatorio', rodadaId] });
      queryClient.invalidateQueries({ queryKey: ['premios', rodadaId] });
      queryClient.invalidateQueries({ queryKey: ['analytics'] });
      toast.success('Súmula e escalações salvas com sucesso!');
      onClose();
    },
    onError: (err: any) => {
      console.error('Erro ao salvar súmula:', err);
      toast.error('Não foi possível salvar as alterações da súmula.');
    },
  });

  if (!isOpen) return null;

  const timeAConfig = getTeamConfig(detalhes?.partida?.timeA_nome || 'Time A');
  const timeBConfig = getTeamConfig(detalhes?.partida?.timeB_nome || 'Time B');

  const jogadoresSelectForm =
    Number(addTimeId) === timeAId ? timeAJogadores : timeBJogadores;

  // Garante que nenhum evento cadastrado na partida seja ocultado
  const eventosTimeB = eventos.filter((e) => isTimeBEvent(e) && !isTimeAEvent(e));
  const eventosTimeA = eventos.filter((e) => isTimeAEvent(e) || !eventosTimeB.includes(e));

  // Lista de todos os atletas já em campo nesta partida
  const atletasJaNoJogo = [
    ...timeAJogadores.map((j) => j.id),
    ...timeBJogadores.map((j) => j.id),
  ];

  return (
    <>
      <Dialog open={isOpen} onOpenChange={onClose}>
        <DialogContent className="bg-[#111722] border-2 border-[#273244] sm:max-w-4xl max-h-[92dvh] flex flex-col p-0 overflow-hidden shadow-2xl">
          {/* Header com Placar e Times */}
          <div className="p-6 border-b border-[#273244] bg-[#161F2E]/80">
            <DialogHeader className="space-y-1 text-center">
              <div className="flex items-center justify-center gap-2 mb-2">
                <span className="px-3 py-1 rounded-full bg-emerald-500/10 border border-emerald-500/30 text-emerald-400 text-xs font-bold font-sport uppercase tracking-wider">
                  Súmula Oficial da Partida
                </span>
                {isAdmin && (
                  <span className="px-2.5 py-1 rounded-full bg-[#FF087F]/10 border border-[#FF087F]/30 text-[#FF087F] text-[10px] font-black uppercase tracking-wider flex items-center gap-1">
                    <Edit3 className="w-3 h-3" /> Modo Edição Admin
                  </span>
                )}
              </div>
            </DialogHeader>

            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-8 h-8 animate-spin text-[#FF087F]" />
              </div>
            ) : !detalhes ? (
              <p className="text-center text-sm text-[#9AA7B8] py-8">
                Erro ao carregar os dados da partida.
              </p>
            ) : (
              <div className="flex items-center justify-between gap-4 mt-2">
                {/* Time A */}
                <div className="flex items-center gap-3.5 flex-1 justify-end min-w-0">
                  <div className="text-right min-w-0">
                    <h3 className="font-sport font-black uppercase text-base sm:text-xl text-white truncate">
                      {detalhes.partida.timeA_nome}
                    </h3>
                    <span className="text-[11px] font-mono text-[#9AA7B8]">
                      {timeAJogadores.length} atletas
                    </span>
                  </div>
                  <div className="w-14 h-14 rounded-2xl p-1 flex items-center justify-center overflow-hidden border-2 border-[#273244] bg-[#1C2635] flex-shrink-0 shadow-lg">
                    <img
                      src={detalhes.partida.timeA_logo || timeAConfig.logo}
                      alt={detalhes.partida.timeA_nome}
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                {/* Placar Centralizado */}
                <div className="flex flex-col items-center px-4 py-2 rounded-2xl bg-black/40 border border-[#273244] min-w-[130px] shadow-inner">
                  <div className="flex items-center gap-2.5">
                    {isAdmin && (
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setPlacarA((p) => p + 1)}
                          className="w-5 h-5 flex items-center justify-center text-xs text-[#A3FF12] bg-[#A3FF12]/10 hover:bg-[#A3FF12]/20 border border-[#A3FF12]/30 rounded leading-none font-bold transition-colors"
                          title="Aumentar placar Time A"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlacarA((p) => Math.max(0, p - 1))}
                          className="w-5 h-5 flex items-center justify-center text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded leading-none font-bold transition-colors"
                          title="Diminuir placar Time A"
                        >
                          -
                        </button>
                      </div>
                    )}

                    <span className="font-sport font-black text-3xl sm:text-4xl text-white">
                      {placarA}
                    </span>
                    <span className="text-[#FF087F] font-black text-xl">×</span>
                    <span className="font-sport font-black text-3xl sm:text-4xl text-white">
                      {placarB}
                    </span>

                    {isAdmin && (
                      <div className="flex flex-col items-center gap-0.5">
                        <button
                          type="button"
                          onClick={() => setPlacarB((p) => p + 1)}
                          className="w-5 h-5 flex items-center justify-center text-xs text-[#A3FF12] bg-[#A3FF12]/10 hover:bg-[#A3FF12]/20 border border-[#A3FF12]/30 rounded leading-none font-bold transition-colors"
                          title="Aumentar placar Time B"
                        >
                          +
                        </button>
                        <button
                          type="button"
                          onClick={() => setPlacarB((p) => Math.max(0, p - 1))}
                          className="w-5 h-5 flex items-center justify-center text-xs text-red-400 bg-red-500/10 hover:bg-red-500/20 border border-red-500/30 rounded leading-none font-bold transition-colors"
                          title="Diminuir placar Time B"
                        >
                          -
                        </button>
                      </div>
                    )}
                  </div>
                  <span className="text-[10px] font-mono text-[#9AA7B8] uppercase tracking-wider mt-0.5">
                    Finalizada
                  </span>
                </div>

                {/* Time B */}
                <div className="flex items-center gap-3.5 flex-1 justify-start min-w-0">
                  <div className="w-14 h-14 rounded-2xl p-1 flex items-center justify-center overflow-hidden border-2 border-[#273244] bg-[#1C2635] flex-shrink-0 shadow-lg">
                    <img
                      src={detalhes.partida.timeB_logo || timeBConfig.logo}
                      alt={detalhes.partida.timeB_nome}
                      className="w-full h-full object-contain"
                    />
                  </div>
                  <div className="text-left min-w-0">
                    <h3 className="font-sport font-black uppercase text-base sm:text-xl text-white truncate">
                      {detalhes.partida.timeB_nome}
                    </h3>
                    <span className="text-[11px] font-mono text-[#9AA7B8]">
                      {timeBJogadores.length} atletas
                    </span>
                  </div>
                </div>
              </div>
            )}
          </div>

          {/* Corpo do Modal com Abas / Seções */}
          <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-6 scrollbar-thin scrollbar-thumb-[#273244] scrollbar-track-transparent">
            {detalhes && (
              <>
                {/* 1. SEÇÃO DE AÇÕES DA SÚMULA (Gols, Assistências e Cartões) */}
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <h4 className="font-sport font-black uppercase tracking-wider text-sm sm:text-base text-white flex items-center gap-2">
                      <Trophy className="w-4 h-4 text-[#A3FF12]" />
                      Histórico de Ações da Partida
                    </h4>
                    <span className="text-xs text-[#9AA7B8] font-mono">
                      {eventos.length} evento{eventos.length !== 1 ? 's' : ''} registrado{eventos.length !== 1 ? 's' : ''}
                    </span>
                  </div>

                  {/* Colunas de Eventos por Time */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Time A Eventos */}
                    <ColunaEventosTime
                      nomeTime={detalhes.partida.timeA_nome}
                      logoTime={detalhes.partida.timeA_logo || timeAConfig.logo}
                      eventos={eventosTimeA}
                      timeId={timeAId}
                      isAdmin={isAdmin}
                      onRemove={handleRemoveAcao}
                    />

                    {/* Time B Eventos */}
                    <ColunaEventosTime
                      nomeTime={detalhes.partida.timeB_nome}
                      logoTime={detalhes.partida.timeB_logo || timeBConfig.logo}
                      eventos={eventosTimeB}
                      timeId={timeBId}
                      isAdmin={isAdmin}
                      onRemove={handleRemoveAcao}
                    />
                  </div>

                  {/* Painel do Admin para Adicionar Novo Evento */}
                  {isAdmin && (
                    <div className="p-4 rounded-2xl bg-[#161F2E] border border-[#273244] space-y-3 mt-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-sport font-black uppercase tracking-wider text-[#A3FF12] flex items-center gap-1.5">
                          <Plus className="w-4 h-4" /> Adicionar Ação à Súmula
                        </span>
                        <span className="text-[11px] text-[#9AA7B8]">
                          Correção em tempo real
                        </span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* Selecionar Time */}
                        <Select
                          value={addTimeId}
                          onValueChange={(v) => {
                            setAddTimeId(v);
                            setAddAutorId('');
                            setAddAssistId('sem_assist');
                          }}
                        >
                          <SelectTrigger className="bg-[#0C1017] border-[#273244] text-xs h-10 text-white">
                            <SelectValue placeholder="Selecione o Time" />
                          </SelectTrigger>
                          <SelectContent className="bg-[#111722] border-[#273244] text-white">
                            <SelectItem value={String(timeAId)}>
                              {detalhes.partida.timeA_nome}
                            </SelectItem>
                            <SelectItem value={String(timeBId)}>
                              {detalhes.partida.timeB_nome}
                            </SelectItem>
                          </SelectContent>
                        </Select>

                        {/* Selecionar Tipo de Evento */}
                        <Select
                          value={tipoEvento}
                          onValueChange={(v: any) => setTipoEvento(v)}
                        >
                          <SelectTrigger className="bg-[#0C1017] border-[#273244] text-xs h-10 text-white">
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent className="bg-[#111722] border-[#273244] text-white">
                            <SelectItem value="gol">⚽ Gol Normal</SelectItem>
                            <SelectItem value="gol_contra">🥅 Gol Contra</SelectItem>
                            <SelectItem value="cartao_amarelo">🟨 Cartão Amarelo</SelectItem>
                            <SelectItem value="cartao_azul">🟦 Cartão Azul</SelectItem>
                            <SelectItem value="cartao_vermelho">🟥 Cartão Vermelho</SelectItem>
                          </SelectContent>
                        </Select>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                        {/* Autor do Evento */}
                        <Select
                          value={addAutorId}
                          onValueChange={setAddAutorId}
                          disabled={!addTimeId}
                        >
                          <SelectTrigger className="bg-[#0C1017] border-[#273244] text-xs h-10 text-white">
                            <SelectValue
                              placeholder={
                                !addTimeId
                                  ? 'Selecione o time primeiro'
                                  : 'Quem cometeu/marcou?'
                              }
                            />
                          </SelectTrigger>
                          <SelectContent className="bg-[#111722] border-[#273244] text-white max-h-56">
                            {jogadoresSelectForm.map((j) => (
                              <SelectItem key={j.id} value={String(j.id)}>
                                {j.nome}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>

                        {/* Assistência (se for gol) */}
                        <Select
                          value={addAssistId}
                          onValueChange={setAddAssistId}
                          disabled={!addTimeId || tipoEvento !== 'gol'}
                        >
                          <SelectTrigger className="bg-[#0C1017] border-[#273244] text-xs h-10 text-white">
                            <SelectValue placeholder="Assistência (opcional)" />
                          </SelectTrigger>
                          <SelectContent className="bg-[#111722] border-[#273244] text-white max-h-56">
                            <SelectItem value="sem_assist">Sem Assistência</SelectItem>
                            {jogadoresSelectForm
                              .filter((j) => String(j.id) !== addAutorId)
                              .map((j) => (
                                <SelectItem key={j.id} value={String(j.id)}>
                                  {j.nome}
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      </div>

                      <Button
                        size="sm"
                        onClick={handleAddAcao}
                        disabled={!addTimeId || !addAutorId}
                        className="w-full bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:from-[#E0066F] hover:to-[#C0055F] text-white font-sport font-black uppercase tracking-wider text-xs h-11 shadow-lg shadow-[#FF087F]/20 disabled:opacity-40 transition-all"
                      >
                        <Plus className="w-4 h-4 mr-1.5 text-[#A3FF12]" />
                        Confirmar e Adicionar Ação à Súmula
                      </Button>
                    </div>
                  )}
                </div>

                {/* 2. SEÇÃO DE ESCALAÇÕES & SUBSTITUIÇÕES */}
                <div className="space-y-4 pt-4 border-t border-[#273244]">
                  <div className="flex items-center justify-between">
                    <div>
                      <h4 className="font-sport font-black uppercase tracking-wider text-sm sm:text-base text-white flex items-center gap-2">
                        <Users className="w-4 h-4 text-[#FF087F]" />
                        Escalação & Substituição de Atletas
                      </h4>
                      <p className="text-xs text-[#9AA7B8] mt-0.5">
                        {isAdmin
                          ? 'Substitua qualquer jogador que não jogou ou se machucou escolhendo qualquer atleta do rachão.'
                          : 'Relação de atletas que disputaram esta partida.'}
                      </p>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {/* Escalação Time A */}
                    <CardEscalacaoTime
                      nomeTime={detalhes.partida.timeA_nome}
                      timeId={timeAId}
                      jogadores={timeAJogadores}
                      isAdmin={isAdmin}
                      onSubstituir={(j) =>
                        handleAbrirSubstituicao(j, timeAId, detalhes.partida.timeA_nome)
                      }
                    />

                    {/* Escalação Time B */}
                    <CardEscalacaoTime
                      nomeTime={detalhes.partida.timeB_nome}
                      timeId={timeBId}
                      jogadores={timeBJogadores}
                      isAdmin={isAdmin}
                      onSubstituir={(j) =>
                        handleAbrirSubstituicao(j, timeBId, detalhes.partida.timeB_nome)
                      }
                    />
                  </div>
                </div>
              </>
            )}
          </div>

          {/* Rodapé do Modal */}
          <div className="p-4 sm:p-5 border-t border-[#273244] bg-[#161F2E]/80 flex items-center justify-between gap-3">
            <Button
              variant="ghost"
              onClick={onClose}
              className="text-[#9AA7B8] hover:text-white bg-[#1C2635] border border-[#273244] text-xs font-sport uppercase"
            >
              Fechar
            </Button>

            {isAdmin && (
              <Button
                onClick={() => saveMutation.mutate()}
                disabled={saveMutation.isPending || isLoading}
                className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:from-[#E0066F] hover:to-[#B00455] text-white text-xs font-sport font-black uppercase tracking-wider px-6 h-10 shadow-lg shadow-[#FF087F]/20 disabled:opacity-50"
              >
                {saveMutation.isPending ? (
                  <>
                    <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                    Salvando Súmula...
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4 mr-2" />
                    Salvar Alterações da Súmula
                  </>
                )}
              </Button>
            )}
          </div>
        </DialogContent>
      </Dialog>

      {/* Modal Dedicado de Substituição de Jogador */}
      <RachaoSubstituicaoModal
        isOpen={substituicaoState.isOpen}
        onClose={() => setSubstituicaoState({ isOpen: false, jogadorSaindo: null })}
        rodadaId={rodadaId}
        jogadorSaindo={substituicaoState.jogadorSaindo}
        jogadoresJaEscaladosNaPartida={atletasJaNoJogo}
        onConfirm={handleConfirmarSubstituicao}
      />
    </>
  );
};

// -----------------------------------------------------------------------------
// Componente de Coluna de Eventos de um Time
// -----------------------------------------------------------------------------
function ColunaEventosTime({
  nomeTime,
  logoTime,
  eventos,
  timeId,
  isAdmin,
  onRemove,
}: {
  nomeTime: string;
  logoTime: string;
  eventos: EventoPartidaEditavel[];
  timeId: number;
  isAdmin: boolean;
  onRemove: (id: string) => void;
}) {
  return (
    <div className="p-3.5 rounded-2xl bg-[#0C1017]/70 border border-[#273244] min-h-[100px] flex flex-col justify-between">
      <div>
        <div className="flex items-center gap-2 pb-2.5 border-b border-[#273244]/60 mb-2">
          <div className="w-5 h-5 rounded-md overflow-hidden bg-[#1C2635] border border-[#273244] flex items-center justify-center">
            <img src={logoTime} alt={nomeTime} className="w-full h-full object-cover" />
          </div>
          <span className="font-sport font-black uppercase text-xs tracking-wider text-white truncate">
            {nomeTime}
          </span>
        </div>

        {eventos.length === 0 ? (
          <p className="text-xs text-[#9AA7B8]/40 italic text-center py-4">
            Nenhuma ação registrada
          </p>
        ) : (
          <div className="space-y-1.5">
            {eventos.map((ev) => {
              const isContra = ev.tipo === 'gol_contra';
              const icon =
                ev.tipo === 'gol'
                  ? '⚽'
                  : ev.tipo === 'gol_contra'
                  ? '🥅'
                  : ev.tipo === 'cartao_amarelo'
                  ? '🟨'
                  : ev.tipo === 'cartao_azul'
                  ? '🟦'
                  : '🟥';

              return (
                <div
                  key={ev.id}
                  className="flex items-center justify-between p-2 rounded-xl bg-[#161F2E] border border-[#273244] text-xs transition-all"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-sm flex-shrink-0">{icon}</span>
                    <div className="min-w-0">
                      <p
                        className={cn(
                          'font-bold truncate text-xs',
                          isContra ? 'text-red-400' : 'text-white'
                        )}
                      >
                        {ev.nome_jogador}
                      </p>
                      {ev.tipo === 'gol' && ev.nome_assist && (
                        <p className="text-[10px] text-[#A3FF12] flex items-center gap-1 truncate">
                          <UserPlus className="w-3 h-3 inline" /> Assist: {ev.nome_assist}
                        </p>
                      )}
                      {ev.tipo === 'gol_contra' && (
                        <span className="text-[9px] text-red-400 font-bold uppercase">
                          Gol Contra
                        </span>
                      )}
                      {ev.tipo.startsWith('cartao') && (
                        <span className="text-[9px] text-[#9AA7B8] uppercase">
                          {ev.tipo === 'cartao_amarelo'
                            ? 'Advertência'
                            : ev.tipo === 'cartao_azul'
                            ? 'Suspensão Temporária'
                            : 'Expulsão'}
                        </span>
                      )}
                    </div>
                  </div>

                  {isAdmin && (
                    <button
                      onClick={() => onRemove(ev.id)}
                      title="Excluir ação"
                      className="p-1 rounded-lg text-red-400/60 hover:text-red-400 hover:bg-red-500/10 transition-colors ml-2 flex-shrink-0"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

// -----------------------------------------------------------------------------
// Componente de Card de Escalação de um Time
// -----------------------------------------------------------------------------
function CardEscalacaoTime({
  nomeTime,
  timeId,
  jogadores,
  isAdmin,
  onSubstituir,
}: {
  nomeTime: string;
  timeId: number;
  jogadores: JogadorEscaladoPartida[];
  isAdmin: boolean;
  onSubstituir: (j: JogadorEscaladoPartida) => void;
}) {
  return (
    <div className="p-4 rounded-2xl bg-[#0C1017]/70 border border-[#273244] space-y-3">
      <div className="flex items-center justify-between pb-2 border-b border-[#273244]/60">
        <span className="font-sport font-black uppercase text-xs tracking-wider text-white">
          {nomeTime}
        </span>
        <span className="text-[11px] font-mono text-[#9AA7B8]">
          {jogadores.length} atleta{jogadores.length !== 1 ? 's' : ''}
        </span>
      </div>

      <div className="space-y-2">
        {jogadores.map((j) => (
          <div
            key={j.id}
            className="flex items-center justify-between p-2.5 rounded-xl bg-[#161F2E] border border-[#273244] hover:border-[#273244]/80 transition-all"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg overflow-hidden bg-[#0C1017] border border-[#273244] flex items-center justify-center flex-shrink-0">
                {j.foto_url ? (
                  <img src={j.foto_url} alt={j.nome} className="w-full h-full object-cover" />
                ) : (
                  <Users className="w-4 h-4 text-[#9AA7B8]" />
                )}
              </div>
              <div className="min-w-0">
                <p className="font-bold text-xs text-white truncate">{j.nome}</p>
                <div className="flex items-center gap-1.5 text-[9px] text-[#9AA7B8]">
                  <span className="uppercase">
                    {j.posicao === 'goleiro' ? 'Goleiro' : j.joga_recuado ? 'Zagueiro' : 'Linha'}
                  </span>
                  {j.nivel && (
                    <span className="font-mono text-[#A3FF12]">OVR {j.nivel}</span>
                  )}
                </div>
              </div>
            </div>

            {isAdmin && (
              <Button
                size="sm"
                variant="ghost"
                onClick={() => onSubstituir(j)}
                className="h-7 px-2.5 bg-[#1C2635] hover:bg-[#FF087F]/20 hover:text-[#FF087F] border border-[#273244] text-[#9AA7B8] text-[10px] font-sport uppercase tracking-wider transition-all flex items-center gap-1 flex-shrink-0"
              >
                <ArrowLeftRight className="w-3 h-3" />
                Substituir
              </Button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
