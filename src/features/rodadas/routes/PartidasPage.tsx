// Arquivo: src/features/rodadas/routes/PartidasPage.tsx
//
// Tela Oficial de Partidas Ao Vivo / Súmula do Rachão
// Padronizada fielmente conforme a Referência Visual Oficial do FutLendas (Módulo Rachões)
// Design System FutLendas: Fundo escuro (#080B12 / #111722), superfícies (#1C2635), bordas (#273244),
// destaque rosa (#FF087F) e verde (#A3FF12), tipografia Barlow Condensed e Inter.

import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  CheckCircle, ArrowLeft, X, Play, Pause, 
  Flag, Loader2, RefreshCw, Plus, Trash2, Calendar
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

import { useGetTimes, JogadorComTime } from '../api/useGetTimes';
import { useCreatePartida } from '../api/useCreatePartida';
import { useRachao } from '../api/useRachoes';
import { useRodadaJogadores } from '../api/useRodadaJogadores';
import { isGoleiro } from '../utils/sorteioAutomatico';
import { getTeamConfig } from '../config/teamColors';
import { Jogador } from '@/@types';
import logoOficial from '@/assets/logo_oficial.png';

// Modais dedicados em fullscreen
import { RachaoModalGolFullscreen } from '../components/RachaoModalGolFullscreen';
import { RachaoModalSubstituicaoFullscreen } from '../components/RachaoModalSubstituicaoFullscreen';
import { RachaoModalCartao } from '../components/RachaoModalCartao';

// Goleiro Substituto oficial (para situações em que um jogador de linha atua no gol ou faltam goleiros)
export const GOLEIRO_SUBSTITUTO_ID = -1;
export const GOLEIRO_SUBSTITUTO: Jogador = {
  id: GOLEIRO_SUBSTITUTO_ID,
  nome: 'Substituto',
  apelido: 'Substituto',
  posicao: 'goleiro',
  nivel: 5,
} as unknown as Jogador;

// Tipagem de Eventos Locais da Partida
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

// -----------------------------------------------------------------------------
// MODAL DE SELEÇÃO DE TIME PARA SLOT
// -----------------------------------------------------------------------------
const ModalSelecaoTime: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  times: { numero: number; nome: string; logo: string; jogadores: JogadorComTime[] }[];
  onSelect: (time: any) => void;
}> = ({ isOpen, onClose, times, onSelect }) => {
  if (!isOpen) return null;
  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-lg">
            Selecione a Equipe
          </DialogTitle>
          <DialogDescription className="sr-only">Escolha a equipe para o confronto</DialogDescription>
        </DialogHeader>
        <div className="grid gap-3 py-4 max-h-[60vh] overflow-y-auto">
          {times.length === 0 ? (
            <p className="text-center text-[#9AA7B8] text-xs py-4 font-sport uppercase">
              Nenhuma outra equipe disponível.
            </p>
          ) : (
            times.map((t) => (
              <button
                key={t.numero}
                onClick={() => onSelect(t)}
                className="p-3.5 rounded-2xl border border-[#273244] bg-[#1C2635]/60 hover:bg-[#1C2635] hover:border-[#FF087F]/40 flex items-center gap-3.5 transition-all text-left group"
              >
                <div className="w-12 h-12 rounded-full bg-[#111722] border border-[#273244] p-1 flex items-center justify-center shrink-0 shadow-md">
                  {t.logo ? (
                    <img src={t.logo} alt={t.nome} className="w-full h-full object-contain" />
                  ) : (
                    <span className="font-sport font-black text-[#A3FF12] text-sm">
                      {t.nome.substring(0, 2).toUpperCase()}
                    </span>
                  )}
                </div>
                <div>
                  <h4 className="font-sport font-black uppercase text-base text-white group-hover:text-[#FF087F] transition-colors">
                    {t.nome}
                  </h4>
                  <p className="text-[11px] text-[#9AA7B8]">
                    {t.jogadores.length} atletas disponíveis no plantel
                  </p>
                </div>
              </button>
            ))
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
};

// -----------------------------------------------------------------------------
// MODAL DE CONFIRMAÇÃO SEGURO
// -----------------------------------------------------------------------------
const ModalConfirmacao: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  onConfirm: () => void;
  titulo: string;
  mensagem: string;
  isLoading?: boolean;
}> = ({ isOpen, onClose, onConfirm, titulo, mensagem, isLoading }) => {
  if (!isOpen) return null;
  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.9, opacity: 0 }}
          className="bg-[#111722] rounded-3xl p-6 max-w-md w-full border border-[#273244] shadow-2xl space-y-4"
        >
          <div className="flex items-center gap-3 pb-3 border-b border-[#273244]">
            <div className="w-10 h-10 rounded-2xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
              <CheckCircle size={20} />
            </div>
            <h3 className="text-lg font-sport font-black uppercase tracking-wider text-white">
              {titulo}
            </h3>
          </div>

          <p className="text-xs text-[#9AA7B8] leading-relaxed">
            {mensagem}
          </p>

          <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#273244]">
            <Button
              variant="outline"
              size="sm"
              onClick={onClose}
              disabled={isLoading}
              className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs h-10 px-4 rounded-xl"
            >
              Cancelar
            </Button>
            <Button
              size="sm"
              onClick={onConfirm}
              disabled={isLoading}
              className="bg-red-600 hover:bg-red-700 text-white font-sport font-black uppercase text-xs h-10 px-5 rounded-xl shadow-lg shadow-red-600/30"
            >
              {isLoading ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" /> Processando...
                </>
              ) : (
                'Confirmar'
              )}
            </Button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

// -----------------------------------------------------------------------------
// COMPONENTE PRINCIPAL: PARTIDAS AO VIVO (RACHÕES)
// -----------------------------------------------------------------------------
export const PartidasPage: React.FC = () => {
  const { id, rodadaId } = useParams<{ id: string; rodadaId?: string }>();
  const navigate = useNavigate();

  const idRodada = Number(rodadaId || id);
  const idLiga = Number(rodadaId ? id : 0);

  // Queries e Mutações
  const { data: rachao } = useRachao(idRodada);
  const { data: jogadoresComTime, isLoading } = useGetTimes(idRodada);
  const { data: jogadoresNaRodada } = useRodadaJogadores(idRodada);

  // Histórico de partidas jogadas na rodada (para número de jogos oficial)
  const { data: partidasHistorico, refetch: refetchPartidas } = useQuery({
    queryKey: ['rodada', idRodada, 'partidas'],
    queryFn: async () => {
      try {
        const { data } = await api.get(`/campeonatos/rodada/${idRodada}/partidas`);
        return Array.isArray(data) ? data : [];
      } catch {
        return [];
      }
    },
    enabled: !!idRodada,
  });

  const numeroJogo = (partidasHistorico?.length || 0) + 1;
  const jogoLabel = `JOGO ${String(numeroJogo).padStart(2, '0')}`;

  // Goleiros disponíveis para seleção na partida:
  // Estritamente os goleiros confirmados no evento + opção "Substituto"
  const goleirosDisponiveis = React.useMemo<Jogador[]>(() => {
    const list: Jogador[] = [];
    const seen = new Set<number>();

    // 1. Goleiros confirmados no evento (rodada_jogadores)
    if (jogadoresNaRodada && Array.isArray(jogadoresNaRodada)) {
      jogadoresNaRodada.forEach((j) => {
        if (isGoleiro(j) && !seen.has(j.id)) {
          seen.add(j.id);
          list.push(j);
        }
      });
    }

    // 2. Goleiros escalados nos times sorteados deste evento (jogadoresComTime)
    if (jogadoresComTime && Array.isArray(jogadoresComTime)) {
      jogadoresComTime.forEach((j) => {
        if (isGoleiro(j) && !seen.has(j.id)) {
          seen.add(j.id);
          list.push(j);
        }
      });
    }

    // Ordenação alfabética dos goleiros confirmados
    list.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

    // 3. Adiciona a opção de Goleiro Substituto (sempre disponível para suprir vagas)
    list.push(GOLEIRO_SUBSTITUTO);

    return list;
  }, [jogadoresNaRodada, jogadoresComTime]);

  const createPartidaMutation = useCreatePartida(idRodada);

  // Estados Operacionais da Partida
  const [partidaId, setPartidaId] = React.useState<number | null>(null);
  const [time1, setTime1] = React.useState<TimeAtivoPartida | null>(null);
  const [time2, setTime2] = React.useState<TimeAtivoPartida | null>(null);

  const [goleiro1, setGoleiro1] = React.useState<number | null>(null);
  const [goleiro2, setGoleiro2] = React.useState<number | null>(null);

  const [placar1, setPlacar1] = React.useState(0);
  const [placar2, setPlacar2] = React.useState(0);

  const [segundos, setSegundos] = React.useState(0);
  const [isRodando, setIsRodando] = React.useState(false);

  const [eventos, setEventos] = React.useState<EventoPartida[]>([]);

  // Modais
  const [modalTimeSlot, setModalTimeSlot] = React.useState<'time1' | 'time2' | null>(null);
  const [modalGolSlot, setModalGolSlot] = React.useState<'time1' | 'time2' | null>(null);
  const [modalSubSlot, setModalSubSlot] = React.useState<'time1' | 'time2' | null>(null);
  const [modalCartao, setModalCartao] = React.useState<{
    isOpen: boolean;
    slot: 'time1' | 'time2';
    tipo: 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho';
  } | null>(null);

  const [showConfirmacao, setShowConfirmacao] = React.useState<{
    isOpen: boolean;
    tipo: 'finalizar-partida' | 'finalizar-rodada' | null;
  }>({ isOpen: false, tipo: null });

  // Cronômetro da partida
  React.useEffect(() => {
    let interval: NodeJS.Timeout;
    if (isRodando) {
      interval = setInterval(() => setSegundos((s) => s + 1), 1000);
    }
    return () => clearInterval(interval);
  }, [isRodando]);

  const formatTempo = (seg: number) => {
    const m = Math.floor(seg / 60).toString().padStart(2, '0');
    const s = (seg % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  // Agrupamento dos times sorteados no rachão
  const timesDisponiveis = React.useMemo(() => {
    if (!jogadoresComTime) return [];

    const grupos = jogadoresComTime.reduce(
      (acc, jogador) => {
        const num = jogador.numero_time;
        if (!acc[num]) {
          const savedTeam = rachao?.config_times?.find((c) => c.numero === num);
          const config = savedTeam?.cor
            ? getTeamConfig(savedTeam.cor)
            : getTeamConfig(jogador.nome_time || (num - 1));

          acc[num] = {
            numero: num,
            nome: savedTeam?.nome || jogador.nome_time || config.nome,
            logo: config.logo,
            cor: config.nome,
            jogadores: [],
          };
        }
        acc[num].jogadores.push(jogador);
        return acc;
      },
      {} as Record<number, { numero: number; nome: string; logo: string; cor: string; jogadores: JogadorComTime[] }>
    );

    return Object.values(grupos);
  }, [jogadoresComTime, rachao?.config_times]);

  // Times disponíveis para seleção no slot (exclui o time já escalado no outro lado)
  const timesFiltradosParaSlot = React.useMemo(() => {
    if (modalTimeSlot === 'time1') {
      return timesDisponiveis.filter((t) => t.numero !== time2?.numero);
    }
    if (modalTimeSlot === 'time2') {
      return timesDisponiveis.filter((t) => t.numero !== time1?.numero);
    }
    return [];
  }, [timesDisponiveis, modalTimeSlot, time1, time2]);

  // Jogadores disponíveis para substituição (não estão em campo)
  const jogadoresParaSubstituicao = React.useMemo(() => {
    if (!jogadoresComTime) return [];
    const emCampo = new Set<number>();
    if (time1?.jogadores) time1.jogadores.forEach((j) => emCampo.add(j.id));
    if (time2?.jogadores) time2.jogadores.forEach((j) => emCampo.add(j.id));

    return jogadoresComTime.filter((j) => !emCampo.has(j.id));
  }, [jogadoresComTime, time1, time2]);

  // Selecionar time para um slot
  const handleSelecionarTime = (
    t: { numero: number; nome: string; logo: string; cor: string; jogadores: JogadorComTime[] },
    slot: 'time1' | 'time2'
  ) => {
    const jogadoresIniciais: JogadorAtivoPartida[] = t.jogadores.map((j) => ({
      ...j,
      gols: 0,
      assistencias: 0,
      cartoes_amarelos: 0,
      cartoes_azuis: 0,
      cartoes_vermelhos: 0,
    }));

    const novoTime: TimeAtivoPartida = {
      numero: t.numero,
      nome: t.nome,
      logo: t.logo,
      cor: t.cor,
      jogadores: jogadoresIniciais,
    };

    if (slot === 'time1') {
      setTime1(novoTime);
      const primeiroGol = t.jogadores.find((j) => isGoleiro(j));
      if (primeiroGol) {
        setGoleiro1(primeiroGol.id);
      } else {
        setGoleiro1(GOLEIRO_SUBSTITUTO_ID);
      }
    } else {
      setTime2(novoTime);
      const primeiroGol = t.jogadores.find((j) => isGoleiro(j));
      if (primeiroGol) {
        setGoleiro2(primeiroGol.id);
      } else {
        setGoleiro2(GOLEIRO_SUBSTITUTO_ID);
      }
    }

    setModalTimeSlot(null);
  };

  // Limpar seleção do slot
  const handleLimparSlot = (slot: 'time1' | 'time2') => {
    if (isRodando || partidaId) return;
    if (slot === 'time1') {
      setTime1(null);
      setGoleiro1(null);
    } else {
      setTime2(null);
      setGoleiro2(null);
    }
  };

  // Iniciar / Pausar Cronômetro e Partida
  const handlePlayPause = async () => {
    if (!time1 || !time2) {
      toast.error('Selecione os dois times para disputarem o confronto!');
      return;
    }

    // Regra Crítica: Dois Goleiros Obrigatórios antes de iniciar
    if (!goleiro1 || !goleiro2) {
      toast.error('É obrigatório definir os dois goleiros antes de iniciar a partida!');
      return;
    }

    if (!isRodando) {
      // Iniciar ou retomar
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
          toast.success('Partida iniciada no rachão!');
        } catch (e: any) {
          console.error('Erro ao iniciar partida:', e?.response?.data || e);
          toast.error(e?.response?.data?.message || 'Erro ao registrar início da partida.');
        }
      } else {
        setIsRodando(true);
      }
    } else {
      setIsRodando(false);
    }
  };

  // ---------------------------------------------------------------------------
  // FLUXO DE GOL NORMAL E ASSISTÊNCIA
  // ---------------------------------------------------------------------------
  const handleConfirmarGol = (autorId: number, assistId: number | null) => {
    if (!modalGolSlot) return;
    const slot = modalGolSlot;
    const timeAlvo = slot === 'time1' ? time1 : time2;
    const setTimeAlvo = slot === 'time1' ? setTime1 : setTime2;
    const setPlacarAlvo = slot === 'time1' ? setPlacar1 : setPlacar2;

    if (!timeAlvo) return;

    let autor = timeAlvo.jogadores.find((j) => j.id === autorId);
    let fotoAutor = (autor as any)?.foto_url || (autor as any)?.foto || null;
    let nomeAutor = autor?.nome;

    // Caso o autor seja o goleiro escalado
    if (!autor && goleiro1 && autorId === goleiro1) {
      const gObj = goleirosDisponiveis.find((g) => g.id === autorId);
      nomeAutor = autorId === GOLEIRO_SUBSTITUTO_ID ? 'Goleiro Substituto' : gObj?.nome || 'Goleiro';
      fotoAutor = (gObj as any)?.foto_url || (gObj as any)?.foto || null;
    } else if (!autor && goleiro2 && autorId === goleiro2) {
      const gObj = goleirosDisponiveis.find((g) => g.id === autorId);
      nomeAutor = autorId === GOLEIRO_SUBSTITUTO_ID ? 'Goleiro Substituto' : gObj?.nome || 'Goleiro';
      fotoAutor = (gObj as any)?.foto_url || (gObj as any)?.foto || null;
    }

    if (!nomeAutor) nomeAutor = 'Atleta';

    // Nome e foto do assistente se houver
    let nomeAssist: string | null = null;
    if (assistId) {
      const assistente = timeAlvo.jogadores.find((j) => j.id === assistId);
      if (assistente) {
        nomeAssist = assistente.nome;
      } else if (goleirosDisponiveis) {
        const gObj = goleirosDisponiveis.find((g) => g.id === assistId);
        if (gObj) nomeAssist = `${gObj.nome} (GL)`;
      }
    }

    // Atualiza estatísticas locais do time
    setTimeAlvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) => {
          if (j.id === autorId) return { ...j, gols: j.gols + 1 };
          if (assistId && j.id === assistId) return { ...j, assistencias: j.assistencias + 1 };
          return j;
        }),
      };
    });

    setPlacarAlvo((p) => p + 1);

    const novoEvento: EventoPartida = {
      id: `${Date.now()}-${Math.random()}`,
      tipo: 'gol',
      jogador_id: autorId,
      nome_jogador: nomeAutor,
      foto_url: fotoAutor,
      time_id: timeAlvo.numero,
      tempo: formatTempo(segundos),
      tempo_segundos: segundos,
      assist_por: assistId,
      nome_assistente: nomeAssist,
    };

    setEventos((prev) => [novoEvento, ...prev]);
    setModalGolSlot(null);
    toast.success(`GOL de ${nomeAutor}!`);
  };

  // ---------------------------------------------------------------------------
  // FLUXO DE GOL CONTRA
  // ---------------------------------------------------------------------------
  const handleConfirmarGolContra = (adversarioId: number) => {
    if (!modalGolSlot) return;
    const slotQueSofreu = modalGolSlot; // Time que CLICOU no botão de gol (time que ganhou o gol)
    const timeBeneficiado = slotQueSofreu === 'time1' ? time1 : time2;
    const timeQueCometeu = slotQueSofreu === 'time1' ? time2 : time1;
    const setPlacarBeneficiado = slotQueSofreu === 'time1' ? setPlacar1 : setPlacar2;

    if (!timeBeneficiado || !timeQueCometeu) return;

    const adversario = timeQueCometeu.jogadores.find((j) => j.id === adversarioId);
    const nome = adversario ? adversario.nome : 'Adversário';
    const foto = (adversario as any)?.foto_url || (adversario as any)?.foto || null;

    setPlacarBeneficiado((p) => p + 1);

    const novoEvento: EventoPartida = {
      id: `${Date.now()}-${Math.random()}`,
      tipo: 'gol_contra',
      jogador_id: adversarioId,
      nome_jogador: `${nome} (Contra)`,
      foto_url: foto,
      time_id: timeQueCometeu.numero,
      tempo: formatTempo(segundos),
      tempo_segundos: segundos,
    };

    setEventos((prev) => [novoEvento, ...prev]);
    setModalGolSlot(null);
    toast.error(`Gol contra de ${nome}!`);
  };

  // ---------------------------------------------------------------------------
  // FLUXO DE SUBSTITUIÇÃO EM CAMPO
  // ---------------------------------------------------------------------------
  const handleConfirmarSubstituicao = (jogadorSai: JogadorAtivoPartida, jogadorEntra: JogadorComTime) => {
    if (!modalSubSlot) return;
    const slot = modalSubSlot;
    const setTimeAlvo = slot === 'time1' ? setTime1 : setTime2;

    setTimeAlvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) =>
          j.id === jogadorSai.id
            ? {
                ...jogadorEntra,
                gols: jogadorSai.gols,
                assistencias: jogadorSai.assistencias,
                cartoes_amarelos: jogadorSai.cartoes_amarelos,
                cartoes_azuis: jogadorSai.cartoes_azuis,
                cartoes_vermelhos: jogadorSai.cartoes_vermelhos,
              }
            : j
        ),
      };
    });

    setModalSubSlot(null);
    toast.success(`${jogadorEntra.nome} entrou no lugar de ${jogadorSai.nome}!`);
  };

  // ---------------------------------------------------------------------------
  // FLUXO DE CARTÕES
  // ---------------------------------------------------------------------------
  const handleConfirmarCartao = (
    jogador: JogadorAtivoPartida,
    tipo: 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho'
  ) => {
    if (!modalCartao) return;
    const slot = modalCartao.slot;
    const setTimeAlvo = slot === 'time1' ? setTime1 : setTime2;
    const timeAlvo = slot === 'time1' ? time1 : time2;

    setTimeAlvo((prev) => {
      if (!prev) return prev;
      return {
        ...prev,
        jogadores: prev.jogadores.map((j) => {
          if (j.id === jogador.id) {
            if (tipo === 'cartao_amarelo') return { ...j, cartoes_amarelos: j.cartoes_amarelos + 1 };
            if (tipo === 'cartao_azul') return { ...j, cartoes_azuis: j.cartoes_azuis + 1 };
            if (tipo === 'cartao_vermelho') return { ...j, cartoes_vermelhos: j.cartoes_vermelhos + 1 };
          }
          return j;
        }),
      };
    });

    const labelCartao =
      tipo === 'cartao_amarelo' ? 'Cartão Amarelo' : tipo === 'cartao_azul' ? 'Cartão Azul' : 'Cartão Vermelho';

    const foto = (jogador as any)?.foto_url || (jogador as any)?.foto || null;

    const novoEvento: EventoPartida = {
      id: `${Date.now()}-${Math.random()}`,
      tipo: tipo,
      jogador_id: jogador.id,
      nome_jogador: `${jogador.nome}`,
      foto_url: foto,
      time_id: timeAlvo?.numero || 0,
      tempo: formatTempo(segundos),
      tempo_segundos: segundos,
    };

    setEventos((prev) => [novoEvento, ...prev]);
    setModalCartao(null);
    toast.warning(`${labelCartao} para ${jogador.nome}`);
  };

  // ---------------------------------------------------------------------------
  // REMOÇÃO DE EVENTO DA SÚMULA COM RECÁLCULO COMPLETO
  // ---------------------------------------------------------------------------
  const handleRemoverEvento = (eventoId: string) => {
    const ev = eventos.find((e) => e.id === eventoId);
    if (!ev) return;

    if (ev.tipo === 'gol' || ev.tipo === 'gol_goleiro') {
      const isTime1 = ev.time_id === time1?.numero;
      if (isTime1) {
        setPlacar1((p) => Math.max(0, p - 1));
        setTime1((prev) =>
          prev
            ? {
                ...prev,
                jogadores: prev.jogadores.map((j) => {
                  if (j.id === ev.jogador_id) return { ...j, gols: Math.max(0, j.gols - 1) };
                  if (ev.assist_por && j.id === ev.assist_por) {
                    return { ...j, assistencias: Math.max(0, j.assistencias - 1) };
                  }
                  return j;
                }),
              }
            : null
        );
      } else {
        setPlacar2((p) => Math.max(0, p - 1));
        setTime2((prev) =>
          prev
            ? {
                ...prev,
                jogadores: prev.jogadores.map((j) => {
                  if (j.id === ev.jogador_id) return { ...j, gols: Math.max(0, j.gols - 1) };
                  if (ev.assist_por && j.id === ev.assist_por) {
                    return { ...j, assistencias: Math.max(0, j.assistencias - 1) };
                  }
                  return j;
                }),
              }
            : null
        );
      }
    } else if (ev.tipo === 'gol_contra') {
      // Time que cometeu é time_id; o outro time foi beneficiado e perde o gol
      const cometeuTime1 = ev.time_id === time1?.numero;
      if (cometeuTime1) {
        setPlacar2((p) => Math.max(0, p - 1));
      } else {
        setPlacar1((p) => Math.max(0, p - 1));
      }
    } else if (ev.tipo.startsWith('cartao_')) {
      const isTime1 = ev.time_id === time1?.numero;
      const setTimeAlvo = isTime1 ? setTime1 : setTime2;
      setTimeAlvo((prev) =>
        prev
          ? {
              ...prev,
              jogadores: prev.jogadores.map((j) => {
                if (j.id === ev.jogador_id) {
                  return {
                    ...j,
                    cartoes_amarelos:
                      ev.tipo === 'cartao_amarelo' ? Math.max(0, j.cartoes_amarelos - 1) : j.cartoes_amarelos,
                    cartoes_azuis:
                      ev.tipo === 'cartao_azul' ? Math.max(0, j.cartoes_azuis - 1) : j.cartoes_azuis,
                    cartoes_vermelhos:
                      ev.tipo === 'cartao_vermelho' ? Math.max(0, j.cartoes_vermelhos - 1) : j.cartoes_vermelhos,
                  };
                }
                return j;
              }),
            }
          : null
      );
    }

    setEventos((prev) => prev.filter((e) => e.id !== eventoId));
    toast.info('Evento removido da súmula.');
  };

  // ---------------------------------------------------------------------------
  // FINALIZAR PARTIDA (SALVAR RESULTADO OFICIAL E DINÂMICA REI DA MESA)
  // ---------------------------------------------------------------------------
  const handleFinalizarPartida = async () => {
    if (!time1 || !time2) return;
    setIsRodando(false);

    try {
      if (partidaId) {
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
            assist_por_jogador_id: e.assist_por || null,
          })),
        });
      }

      toast.success(`Partida finalizada! Placar: ${time1.nome} ${placar1} × ${placar2} ${time2.nome}`);
      refetchPartidas();

      // Dinâmica Oficial de Rei da Mesa
      if (placar1 > placar2) {
        setTime1((prev) =>
          prev
            ? {
                ...prev,
                jogadores: prev.jogadores.map((j) => ({
                  ...j,
                  gols: 0,
                  assistencias: 0,
                  cartoes_amarelos: 0,
                  cartoes_azuis: 0,
                  cartoes_vermelhos: 0,
                })),
              }
            : null
        );
        setTime2(null);
        setGoleiro2(null);
      } else if (placar2 > placar1) {
        setTime2((prev) =>
          prev
            ? {
                ...prev,
                jogadores: prev.jogadores.map((j) => ({
                  ...j,
                  gols: 0,
                  assistencias: 0,
                  cartoes_amarelos: 0,
                  cartoes_azuis: 0,
                  cartoes_vermelhos: 0,
                })),
              }
            : null
        );
        setTime1(null);
        setGoleiro1(null);
      } else {
        // Empate: ambos saem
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
    } catch (e: any) {
      console.error('Erro ao finalizar partida:', e);
      toast.error(e?.response?.data?.message || 'Erro ao salvar encerramento da partida.');
    } finally {
      setShowConfirmacao({ isOpen: false, tipo: null });
    }
  };

  // ---------------------------------------------------------------------------
  // FINALIZAR RODADA / RACHÃO DO DIA
  // ---------------------------------------------------------------------------
  const handleFinalizarRodada = async () => {
    try {
      await api.post(`/rodadas/${idRodada}/finalizar`);
      toast.success('Rachão finalizado com sucesso!');
      if (idLiga) {
        navigate(`/ligas/${idLiga}/rodadas`);
      } else {
        navigate('/rachoes');
      }
    } catch (e: any) {
      const msg = e?.response?.data?.error || e?.response?.data?.message || 'Erro ao finalizar o rachão.';
      toast.error(msg);
    } finally {
      setShowConfirmacao({ isOpen: false, tipo: null });
    }
  };

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center bg-[#080B12] gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
          Carregando súmula ao vivo do rachão...
        </span>
      </div>
    );
  }

  // Nome do goleiro 1 e goleiro 2
  const goleiro1Nome = goleiro1
    ? goleiro1 === GOLEIRO_SUBSTITUTO_ID
      ? 'Substituto'
      : goleirosDisponiveis.find((g) => g.id === goleiro1)?.nome || 'Goleiro'
    : 'Definir';

  const goleiro2Nome = goleiro2
    ? goleiro2 === GOLEIRO_SUBSTITUTO_ID
      ? 'Substituto'
      : goleirosDisponiveis.find((g) => g.id === goleiro2)?.nome || 'Goleiro'
    : 'Definir';

  return (
    <div className="min-h-screen bg-[#080B12] text-white flex flex-col pb-20 relative overflow-x-hidden">
      {/* Campo de Futebol de Fundo Decorativo Oficial */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.035]" style={{ zIndex: 0 }}>
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-white -translate-y-1/2" />
        <div className="absolute top-1/2 left-1/2 w-56 h-56 border-2 border-white rounded-full -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute top-1/2 left-0 w-36 h-72 border-r-2 border-y-2 border-white -translate-y-1/2" />
        <div className="absolute top-1/2 right-0 w-36 h-72 border-l-2 border-y-2 border-white -translate-y-1/2" />
      </div>

      {/* =========================================================================
          HEADER SUPERIOR — FIEL À REFERÊNCIA DO MOCKUP
          ========================================================================= */}
      <div className="bg-[#111722]/90 backdrop-blur-md border-b border-[#273244]/80 p-3 sm:p-4 sticky top-0 z-30 shadow-xl">
        <div className="max-w-md mx-auto w-full flex items-center justify-between">
          {/* Logo Centralizada no Topo */}
          <div className="absolute left-1/2 -translate-x-1/2 top-2 pointer-events-none flex items-center gap-1.5 opacity-90">
            <img src={logoOficial} alt="FutLendas" className="h-4 sm:h-5 object-contain" />
          </div>

          {/* Lado Esquerdo: Tag do Jogo */}
          <div className="flex items-center gap-2 pt-3">
            <div className="border-l-2 border-[#FF087F] pl-2 py-0.5">
              <span className="font-sport font-black uppercase text-sm sm:text-base tracking-wider text-white">
                {jogoLabel}
              </span>
            </div>
          </div>

          {/* Centro: Cronômetro Digital e Botões Play/Pause */}
          <div className="flex items-center gap-2 pt-3">
            <motion.div
              animate={{ scale: isRodando ? [1, 1.02, 1] : 1 }}
              transition={{ duration: 1, repeat: isRodando ? Infinity : 0 }}
              className={cn(
                'font-mono text-xl sm:text-2xl font-black px-2 tracking-wider select-none',
                isRodando ? 'text-white' : 'text-[#9AA7B8]'
              )}
            >
              {formatTempo(segundos)}
            </motion.div>

            {/* Botão Play (Verde) */}
            <button
              type="button"
              disabled={isRodando}
              onClick={handlePlayPause}
              className={cn(
                'w-8 h-8 rounded-full border flex items-center justify-center transition-all',
                !isRodando
                  ? 'border-[#A3FF12] bg-[#A3FF12]/20 text-[#A3FF12] hover:bg-[#A3FF12] hover:text-black shadow-md shadow-[#A3FF12]/20'
                  : 'border-[#273244] bg-[#1C2635] text-[#9AA7B8]/40 cursor-not-allowed opacity-50'
              )}
              title="Iniciar Cronômetro"
            >
              <Play size={14} className="ml-0.5 fill-current" />
            </button>

            {/* Botão Pause (Amarelo) */}
            <button
              type="button"
              disabled={!isRodando}
              onClick={handlePlayPause}
              className={cn(
                'w-8 h-8 rounded-full border flex items-center justify-center transition-all',
                isRodando
                  ? 'border-amber-400 bg-amber-400/20 text-amber-400 hover:bg-amber-400 hover:text-black shadow-md shadow-amber-400/20'
                  : 'border-[#273244] bg-[#1C2635] text-[#9AA7B8]/40 cursor-not-allowed opacity-50'
              )}
              title="Pausar Cronômetro"
            >
              <Pause size={14} className="fill-current" />
            </button>
          </div>

          {/* Lado Direito: Botão FINALIZAR PARTIDA */}
          <div className="pt-3">
            <Button
              size="sm"
              disabled={isRodando || !time1 || !time2 || !partidaId}
              onClick={() => setShowConfirmacao({ isOpen: true, tipo: 'finalizar-partida' })}
              className={cn(
                'h-8 px-2.5 sm:px-3 rounded-xl font-sport font-black uppercase text-[10px] sm:text-xs tracking-wider transition-all border',
                !isRodando && partidaId
                  ? 'bg-transparent border-[#FF087F] text-[#FF087F] hover:bg-[#FF087F] hover:text-white shadow-md shadow-[#FF087F]/20'
                  : 'bg-[#1C2635]/60 border-[#273244] text-[#9AA7B8]/40 cursor-not-allowed opacity-60'
              )}
              title={isRodando ? 'Pause o jogo para finalizar a partida' : 'Finalizar e salvar súmula'}
            >
              <Flag size={12} className="mr-1 text-[#FF087F]" />
              FINALIZAR PARTIDA
            </Button>
          </div>
        </div>
      </div>

      {/* =========================================================================
          CONTEÚDO PRINCIPAL (CARD DO JOGO — FIEL AO MOCKUP)
          ========================================================================= */}
      <div className="relative z-10 flex-1 flex flex-col p-3 sm:p-4 max-w-md mx-auto w-full gap-3">
        {/* CARD CENTRAL DO CONFRONTO COM O CAMPO ESTILIZADO */}
        <div className="relative bg-[#111722]/90 border border-[#273244] rounded-3xl p-4 shadow-2xl overflow-hidden">
          {/* Grid dos Times e Placar */}
          <div className="grid grid-cols-3 items-center gap-2 relative z-10">
            {/* TIME A (ESQUERDA) */}
            <div className="flex flex-col items-center text-center">
              {time1 ? (
                <>
                  {!isRodando && !partidaId && (
                    <button
                      type="button"
                      onClick={() => handleLimparSlot('time1')}
                      className="absolute -top-1 -left-1 z-30 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition-transform hover:scale-110"
                      title="Remover equipe selecionada"
                    >
                      <X size={10} />
                    </button>
                  )}

                  {/* Escudo Circular */}
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#1C2635] border-2 border-[#273244] flex items-center justify-center overflow-hidden p-1 shadow-xl">
                    {time1.logo ? (
                      <img src={time1.logo} alt={time1.nome} className="w-full h-full object-contain" />
                    ) : (
                      <span className="font-sport font-black text-[#A3FF12] text-base">
                        {time1.nome.substring(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Nome da Equipe */}
                  <span className="font-sport font-black uppercase text-xs sm:text-sm text-white mt-1.5 leading-tight line-clamp-1 max-w-[110px]">
                    {time1.nome}
                  </span>

                  {/* Goleiro com Badge / Dropdown */}
                  <div className="mt-1">
                    <button
                      type="button"
                      disabled={isRodando}
                      onClick={() => {
                        const currentIndex = goleirosDisponiveis.findIndex((g) => g.id === goleiro1);
                        const nextIndex = (currentIndex + 1) % goleirosDisponiveis.length;
                        setGoleiro1(goleirosDisponiveis[nextIndex].id);
                      }}
                      className={cn(
                        'text-[10px] font-sport font-bold uppercase px-2 py-0.5 rounded-full border transition-all truncate max-w-[110px]',
                        !goleiro1
                          ? 'border-red-500/50 bg-red-500/10 text-red-400'
                          : 'border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:border-[#A3FF12]/50'
                      )}
                      title="Clique para alternar o goleiro"
                    >
                      Goleiro: <span className="text-[#A3FF12]">{goleiro1Nome}</span>
                    </button>
                  </div>

                  {/* Cartões Time A */}
                  <div className="flex items-center justify-center gap-1.5 mt-2">
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time1', tipo: 'cartao_amarelo' })}
                      className="w-5 h-6 bg-yellow-400 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Amarelo"
                    />
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time1', tipo: 'cartao_vermelho' })}
                      className="w-5 h-6 bg-red-500 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Vermelho"
                    />
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time1', tipo: 'cartao_azul' })}
                      className="w-5 h-6 bg-blue-500 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Azul"
                    />
                  </div>
                </>
              ) : (
                <Button
                  variant="outline"
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-dashed border-[#273244] text-[#A3FF12] bg-[#1C2635]/40 hover:bg-[#1C2635] hover:border-[#A3FF12] flex flex-col items-center justify-center font-sport font-black uppercase text-[10px] gap-1 transition-all"
                  onClick={() => setModalTimeSlot('time1')}
                >
                  <Plus size={18} />
                  <span>Time A</span>
                </Button>
              )}
            </div>

            {/* PLACAR CENTRAL */}
            <div className="flex items-center justify-center gap-2">
              <motion.div
                key={`p1-${placar1}`}
                initial={{ scale: 1.3 }}
                animate={{ scale: 1 }}
                className="w-10 sm:w-12 h-12 sm:h-14 rounded-2xl bg-[#1C2635] border border-[#273244] flex items-center justify-center shadow-lg font-mono font-black text-2xl sm:text-3xl text-white select-none"
              >
                {placar1}
              </motion.div>

              <span className="font-sport font-black text-xs sm:text-sm text-[#9AA7B8]/60 uppercase">
                x
              </span>

              <motion.div
                key={`p2-${placar2}`}
                initial={{ scale: 1.3 }}
                animate={{ scale: 1 }}
                className="w-10 sm:w-12 h-12 sm:h-14 rounded-2xl bg-[#1C2635] border border-[#273244] flex items-center justify-center shadow-lg font-mono font-black text-2xl sm:text-3xl text-white select-none"
              >
                {placar2}
              </motion.div>
            </div>

            {/* TIME B (DIREITA) */}
            <div className="flex flex-col items-center text-center">
              {time2 ? (
                <>
                  {!isRodando && !partidaId && (
                    <button
                      type="button"
                      onClick={() => handleLimparSlot('time2')}
                      className="absolute -top-1 -right-1 z-30 w-5 h-5 rounded-full bg-red-600 hover:bg-red-700 text-white flex items-center justify-center shadow-md transition-transform hover:scale-110"
                      title="Remover equipe selecionada"
                    >
                      <X size={10} />
                    </button>
                  )}

                  {/* Escudo Circular */}
                  <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#1C2635] border-2 border-[#273244] flex items-center justify-center overflow-hidden p-1 shadow-xl">
                    {time2.logo ? (
                      <img src={time2.logo} alt={time2.nome} className="w-full h-full object-contain" />
                    ) : (
                      <span className="font-sport font-black text-[#A3FF12] text-base">
                        {time2.nome.substring(0, 2).toUpperCase()}
                      </span>
                    )}
                  </div>

                  {/* Nome da Equipe */}
                  <span className="font-sport font-black uppercase text-xs sm:text-sm text-white mt-1.5 leading-tight line-clamp-1 max-w-[110px]">
                    {time2.nome}
                  </span>

                  {/* Goleiro com Badge / Dropdown */}
                  <div className="mt-1">
                    <button
                      type="button"
                      disabled={isRodando}
                      onClick={() => {
                        const currentIndex = goleirosDisponiveis.findIndex((g) => g.id === goleiro2);
                        const nextIndex = (currentIndex + 1) % goleirosDisponiveis.length;
                        setGoleiro2(goleirosDisponiveis[nextIndex].id);
                      }}
                      className={cn(
                        'text-[10px] font-sport font-bold uppercase px-2 py-0.5 rounded-full border transition-all truncate max-w-[110px]',
                        !goleiro2
                          ? 'border-red-500/50 bg-red-500/10 text-red-400'
                          : 'border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:border-[#A3FF12]/50'
                      )}
                      title="Clique para alternar o goleiro"
                    >
                      Goleiro: <span className="text-[#A3FF12]">{goleiro2Nome}</span>
                    </button>
                  </div>

                  {/* Cartões Time B */}
                  <div className="flex items-center justify-center gap-1.5 mt-2">
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time2', tipo: 'cartao_amarelo' })}
                      className="w-5 h-6 bg-yellow-400 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Amarelo"
                    />
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time2', tipo: 'cartao_vermelho' })}
                      className="w-5 h-6 bg-red-500 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Vermelho"
                    />
                    <button
                      type="button"
                      disabled={!isRodando}
                      onClick={() => setModalCartao({ isOpen: true, slot: 'time2', tipo: 'cartao_azul' })}
                      className="w-5 h-6 bg-blue-500 rounded-sm border border-black/40 hover:scale-110 active:scale-95 transition-all shadow-sm"
                      title="Cartão Azul"
                    />
                  </div>
                </>
              ) : (
                <Button
                  variant="outline"
                  className="h-16 w-16 sm:h-20 sm:w-20 rounded-full border-2 border-dashed border-[#273244] text-[#A3FF12] bg-[#1C2635]/40 hover:bg-[#1C2635] hover:border-[#A3FF12] flex flex-col items-center justify-center font-sport font-black uppercase text-[10px] gap-1 transition-all"
                  onClick={() => setModalTimeSlot('time2')}
                >
                  <Plus size={18} />
                  <span>Time B</span>
                </Button>
              )}
            </div>
          </div>
        </div>

        {/* =====================================================================
            BOTÕES DE AÇÃO: DOIS DE GOL E DOIS DE SUBSTITUIÇÃO
            ===================================================================== */}
        <div className="space-y-2">
          {/* LINHA 1: BOTÕES DE GOL (ROSA FUTLENDAS) */}
          <div className="grid grid-cols-2 gap-2">
            {/* GOL TIME A */}
            <Button
              type="button"
              disabled={!isRodando || !time1}
              onClick={() => {
                if (!isRodando) {
                  toast.info('Inicie o cronômetro para registrar gols.');
                  return;
                }
                setModalGolSlot('time1');
              }}
              className={cn(
                'h-12 rounded-2xl font-sport font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-lg',
                isRodando && time1
                  ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/30 active:scale-[0.98]'
                  : 'bg-[#1C2635]/70 text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed opacity-60'
              )}
            >
              <span className="text-sm">⚽</span>
              <span className="truncate">GOL — {time1 ? time1.nome : 'TIME A'}</span>
            </Button>

            {/* GOL TIME B */}
            <Button
              type="button"
              disabled={!isRodando || !time2}
              onClick={() => {
                if (!isRodando) {
                  toast.info('Inicie o cronômetro para registrar gols.');
                  return;
                }
                setModalGolSlot('time2');
              }}
              className={cn(
                'h-12 rounded-2xl font-sport font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-lg',
                isRodando && time2
                  ? 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/30 active:scale-[0.98]'
                  : 'bg-[#1C2635]/70 text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed opacity-60'
              )}
            >
              <span className="text-sm">⚽</span>
              <span className="truncate">GOL — {time2 ? time2.nome : 'TIME B'}</span>
            </Button>
          </div>

          {/* LINHA 2: BOTÕES DE SUBSTITUIÇÃO (VERDE ESCURO / NEON) */}
          <div className="grid grid-cols-2 gap-2">
            {/* SUBST. TIME A */}
            <Button
              type="button"
              disabled={isRodando || !time1}
              onClick={() => {
                if (isRodando) {
                  toast.warning('Pause o cronômetro para realizar substituições!');
                  return;
                }
                setModalSubSlot('time1');
              }}
              className={cn(
                'h-12 rounded-2xl font-sport font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-lg border',
                !isRodando && time1
                  ? 'bg-[#111722] border-[#A3FF12] text-[#A3FF12] hover:bg-[#A3FF12]/10 shadow-[#A3FF12]/10 active:scale-[0.98]'
                  : 'bg-[#1C2635]/70 text-[#9AA7B8]/40 border-[#273244] cursor-not-allowed opacity-60'
              )}
            >
              <RefreshCw size={14} className={cn(!isRodando && time1 ? 'text-[#A3FF12]' : 'text-[#9AA7B8]/40')} />
              <span className="truncate">SUBST. — {time1 ? time1.nome : 'TIME A'}</span>
            </Button>

            {/* SUBST. TIME B */}
            <Button
              type="button"
              disabled={isRodando || !time2}
              onClick={() => {
                if (isRodando) {
                  toast.warning('Pause o cronômetro para realizar substituições!');
                  return;
                }
                setModalSubSlot('time2');
              }}
              className={cn(
                'h-12 rounded-2xl font-sport font-black uppercase tracking-wider text-xs sm:text-sm flex items-center justify-center gap-1.5 transition-all shadow-lg border',
                !isRodando && time2
                  ? 'bg-[#111722] border-[#A3FF12] text-[#A3FF12] hover:bg-[#A3FF12]/10 shadow-[#A3FF12]/10 active:scale-[0.98]'
                  : 'bg-[#1C2635]/70 text-[#9AA7B8]/40 border-[#273244] cursor-not-allowed opacity-60'
              )}
            >
              <RefreshCw size={14} className={cn(!isRodando && time2 ? 'text-[#A3FF12]' : 'text-[#9AA7B8]/40')} />
              <span className="truncate">SUBST. — {time2 ? time2.nome : 'TIME B'}</span>
            </Button>
          </div>
        </div>

        {/* =====================================================================
            SÚMULA DA PARTIDA COM LISTA E BOTÃO DE LIXEIRA
            ===================================================================== */}
        <div className="bg-[#111722]/90 border border-[#273244] rounded-3xl p-4 shadow-xl">
          {/* Header da Súmula */}
          <div className="flex items-center justify-between pb-3 border-b border-[#273244]">
            <div className="flex items-center gap-2">
              <span className="text-[#FF087F] text-base">📋</span>
              <h3 className="font-sport font-black uppercase text-sm tracking-wider text-white">
                Súmula da Partida
              </h3>
            </div>
            <span className="text-[11px] font-sport uppercase text-[#9AA7B8]">
              {eventos.length} {eventos.length === 1 ? 'evento' : 'eventos'}
            </span>
          </div>

          {/* Lista de Eventos */}
          <div className="py-2 space-y-2 max-h-[220px] overflow-y-auto pr-1">
            {eventos.length === 0 ? (
              <p className="text-center text-[11px] text-[#9AA7B8]/50 py-6 font-sport uppercase">
                Nenhum lance registrado na súmula ainda.
              </p>
            ) : (
              eventos.map((e) => {
                const isGol = e.tipo === 'gol' || e.tipo === 'gol_goleiro';
                const isGolContra = e.tipo === 'gol_contra';
                const isCartao = e.tipo.startsWith('cartao_');

                let badgeIcon: React.ReactNode = <span>⚽</span>;
                if (isGolContra) badgeIcon = <span>🥅</span>;
                else if (e.tipo === 'cartao_amarelo') {
                  badgeIcon = <div className="w-2.5 h-3.5 bg-yellow-400 rounded-sm shadow-sm" />;
                } else if (e.tipo === 'cartao_azul') {
                  badgeIcon = <div className="w-2.5 h-3.5 bg-blue-500 rounded-sm shadow-sm" />;
                } else if (e.tipo === 'cartao_vermelho') {
                  badgeIcon = <div className="w-2.5 h-3.5 bg-red-500 rounded-sm shadow-sm" />;
                }

                const nomeTimeEvento =
                  e.time_id === time1?.numero
                    ? time1.nome
                    : e.time_id === time2?.numero
                    ? time2.nome
                    : '';

                return (
                  <div
                    key={e.id}
                    className="flex items-center justify-between p-2 rounded-xl bg-[#1C2635]/60 border border-[#273244]/60 hover:bg-[#1C2635] transition-colors"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      {/* Tempo */}
                      <span className="font-mono text-xs text-[#9AA7B8] shrink-0 w-10">
                        {e.tempo}
                      </span>

                      {/* Ícone */}
                      <div className="w-5 flex items-center justify-center shrink-0">
                        {badgeIcon}
                      </div>

                      {/* Foto Real */}
                      <div className="w-7 h-7 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden">
                        {e.foto_url ? (
                          <img src={e.foto_url} alt={e.nome_jogador} className="w-full h-full object-cover" />
                        ) : (
                          <span className="font-sport font-black text-[10px] text-[#A3FF12]">
                            {e.nome_jogador.substring(0, 2).toUpperCase()}
                          </span>
                        )}
                      </div>

                      {/* Descrição do Evento */}
                      <div className="flex flex-col min-w-0">
                        <span className="font-sport font-black uppercase text-xs text-white truncate">
                          {isGol ? 'Gol — ' : isGolContra ? 'Gol Contra — ' : ''}
                          {e.nome_jogador} {nomeTimeEvento && `(${nomeTimeEvento})`}
                        </span>
                        {e.nome_assistente && (
                          <span className="text-[10px] text-[#A3FF12] font-sport">
                            Passe: {e.nome_assistente}
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Botão de Excluir Evento (Lixeira) */}
                    <button
                      type="button"
                      onClick={() => handleRemoverEvento(e.id)}
                      className="w-7 h-7 rounded-lg bg-[#111722] border border-[#273244] text-[#9AA7B8] hover:text-red-400 hover:border-red-500/50 flex items-center justify-center transition-colors shrink-0 ml-2"
                      title="Remover evento e recalcular"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
                );
              })
            )}
          </div>
        </div>

        {/* =====================================================================
            RODAPÉ: BOTÃO FINALIZAR RODADA (DESTAQUE GRANDE)
            ===================================================================== */}
        <div className="pt-2">
          <Button
            type="button"
            disabled={isRodando || !!partidaId}
            onClick={() => setShowConfirmacao({ isOpen: true, tipo: 'finalizar-rodada' })}
            className={cn(
              'w-full h-12 rounded-2xl font-sport font-black uppercase tracking-wider text-sm flex items-center justify-center gap-2 transition-all shadow-xl',
              !isRodando && !partidaId
                ? 'bg-gradient-to-r from-red-900 to-red-800 hover:from-red-800 hover:to-red-700 text-white shadow-red-950/40 border border-red-700/50 active:scale-[0.99]'
                : 'bg-[#1C2635] text-[#9AA7B8]/40 border border-[#273244] cursor-not-allowed opacity-50'
            )}
            title={
              isRodando || !!partidaId
                ? 'Finalize a partida atual antes de encerrar o rachão'
                : 'Encerrar todos os confrontos da noite'
            }
          >
            <Calendar size={16} />
            FINALIZAR RODADA
          </Button>
        </div>
      </div>

      {/* =========================================================================
          MODAIS OPERACIONAIS
          ========================================================================= */}
      {/* 1. Modal Seleção de Equipes para os Slots */}
      <ModalSelecaoTime
        isOpen={!!modalTimeSlot}
        onClose={() => setModalTimeSlot(null)}
        times={timesFiltradosParaSlot}
        onSelect={(t) => handleSelecionarTime(t, modalTimeSlot!)}
      />

      {/* 2. Modal de Gol Fullscreen */}
      <RachaoModalGolFullscreen
        isOpen={!!modalGolSlot}
        onClose={() => setModalGolSlot(null)}
        time={modalGolSlot === 'time1' ? time1 : time2}
        timeAdversario={modalGolSlot === 'time1' ? time2 : time1}
        goleiroId={modalGolSlot === 'time1' ? goleiro1 : goleiro2}
        goleirosLista={goleirosDisponiveis}
        onConfirmGol={handleConfirmarGol}
        onConfirmGolContra={handleConfirmarGolContra}
      />

      {/* 3. Modal de Substituição Fullscreen */}
      <RachaoModalSubstituicaoFullscreen
        isOpen={!!modalSubSlot}
        onClose={() => setModalSubSlot(null)}
        time={modalSubSlot === 'time1' ? time1 : time2}
        jogadoresDisponiveis={jogadoresParaSubstituicao}
        onConfirm={handleConfirmarSubstituicao}
      />

      {/* 4. Modal de Cartão */}
      <RachaoModalCartao
        isOpen={!!modalCartao}
        onClose={() => setModalCartao(null)}
        time={modalCartao?.slot === 'time1' ? time1 : time2}
        tipoCartao={modalCartao?.tipo || null}
        onConfirm={handleConfirmarCartao}
      />

      {/* 5. Modal de Confirmação Seguro */}
      <ModalConfirmacao
        isOpen={showConfirmacao.isOpen}
        onClose={() => setShowConfirmacao({ isOpen: false, tipo: null })}
        onConfirm={
          showConfirmacao.tipo === 'finalizar-partida'
            ? handleFinalizarPartida
            : handleFinalizarRodada
        }
        titulo={showConfirmacao.tipo === 'finalizar-partida' ? 'Encerrar Partida?' : 'Finalizar Rachão?'}
        mensagem={
          showConfirmacao.tipo === 'finalizar-partida'
            ? 'Tem certeza que deseja encerrar a partida? O placar e as estatísticas de gols e assistências serão consolidados.'
            : 'Esta ação finalizará todos os confrontos deste rachão e calculará as pontuações gerais. Confirmar encerramento?'
        }
      />
    </div>
  );
};
