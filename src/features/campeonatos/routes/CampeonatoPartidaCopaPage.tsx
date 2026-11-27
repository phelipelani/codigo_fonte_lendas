// Arquivo: src/features/campeonatos/routes/CampeonatoPartidaCopaPage.tsx
// Tela Oficial de Partida Ao Vivo / Súmula da Copa e Pontos Corridos
// Padronizada fielmente conforme a Referência Visual Oficial do FutLendas (Design System Oficial)

import * as React from 'react';
import { useState, useEffect, useMemo, useRef } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import { 
  ArrowLeft, Play, Pause, X, CheckCircle, Plus, Minus, 
  Flag, Loader2, RefreshCw, Trophy, Shield, UserPlus, AlertCircle
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/Select';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogDescription } from '@/components/ui/Dialog';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api';
import { toast } from 'sonner';
import { cn } from '@/lib/utils';

// --- TIPAGEM DE EVENTOS LOCAIS DA PARTIDA ---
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

interface AtletaPartida {
  id: number;
  jogador_id?: number;
  nome: string;
  posicao?: string;
  foto_url?: string | null;
  nivel?: number;
  time_id: number;
  gols?: number;
  assistencias?: number;
  cartoes_amarelos?: number;
  cartoes_azuis?: number;
  cartoes_vermelhos?: number;
}

interface TimeEmJogo {
  id: number;
  nome: string;
  logo?: string | null;
  jogadores: AtletaPartida[];
}

// --- MODAL: ASSISTÊNCIA NO GOL ---
const ModalAssistencia: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  jogadoresTime: AtletaPartida[];
  autorGolId: number;
  onConfirm: (assistId: number | null) => void;
  goleiroId?: number | null;
  goleirosLista?: any[];
}> = ({ isOpen, onClose, jogadoresTime, autorGolId, onConfirm, goleiroId, goleirosLista }) => {
  if (!isOpen) return null;

  const possiveis = jogadoresTime
    ? jogadoresTime.filter((j) => (j.jogador_id || j.id) !== autorGolId).map((j) => ({ id: j.jogador_id || j.id, nome: j.nome }))
    : [];

  if (goleiroId && goleiroId !== autorGolId && goleirosLista) {
    const goleiroObj = goleirosLista.find((g) => g.id === goleiroId);
    if (goleiroObj && !possiveis.find((p) => p.id === goleiroId)) {
      possiveis.push({ id: goleiroId, nome: `${goleiroObj.nome} (GL)` });
    }
  }

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-base">
            Quem deu o passe?
          </DialogTitle>
          <DialogDescription className="sr-only">Selecione quem deu a assistência</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-2 py-4">
          <Button
            variant="outline"
            className="col-span-2 border-dashed border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#1C2635]/80 font-sport uppercase text-xs h-10"
            onClick={() => onConfirm(null)}
          >
            Jogada Individual (Sem Assist.)
          </Button>
          {possiveis.map((j) => (
            <Button
              key={j.id}
              variant="ghost"
              className="justify-start truncate text-white bg-[#1C2635]/60 hover:bg-[#1C2635] border border-[#273244] font-sport uppercase text-xs h-9"
              onClick={() => onConfirm(j.id)}
            >
              {j.nome}
            </Button>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
};

// --- MODAL: GOL CONTRA ---
const ModalGolContra: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  jogadoresTimeQueMarcouContra: AtletaPartida[];
  onConfirm: (jogadorId: number) => void;
}> = ({ isOpen, onClose, jogadoresTimeQueMarcouContra, onConfirm }) => {
  if (!isOpen) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-sm">
        <DialogHeader>
          <DialogTitle className="text-red-400 font-sport font-black uppercase tracking-wider text-base">
            Gol Contra de Quem?
          </DialogTitle>
          <DialogDescription className="sr-only">Selecione o atleta que marcou gol contra</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-1 gap-2 py-4">
          {jogadoresTimeQueMarcouContra.map((j) => {
            const jId = j.jogador_id || j.id;
            return (
              <Button
                key={jId}
                variant="ghost"
                className="justify-start text-white bg-[#1C2635]/60 hover:bg-red-500/20 border border-[#273244] hover:border-red-500/40 font-sport uppercase text-xs h-10"
                onClick={() => onConfirm(jId)}
              >
                {j.nome}
              </Button>
            );
          })}
        </div>
      </DialogContent>
    </Dialog>
  );
};

// --- MODAL: SUBSTITUIÇÃO DE ATLETA ---
const ModalSubstituicao: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  jogadorSaindo: AtletaPartida | null;
  atletasDisponiveis: any[];
  onConfirm: (atletaNovo: any) => void;
}> = ({ isOpen, onClose, jogadorSaindo, atletasDisponiveis, onConfirm }) => {
  const [selecionado, setSelecionado] = useState<number | null>(null);

  if (!isOpen || !jogadorSaindo) return null;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-md">
        <DialogHeader>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-lg">
            Substituir Atleta
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9AA7B8]">
            Substituindo <strong className="text-white">{jogadorSaindo.nome}</strong> por outro atleta disponível
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-2 max-h-[50vh] overflow-y-auto py-2">
          {atletasDisponiveis.length === 0 ? (
            <p className="text-center text-xs text-[#9AA7B8] py-4">Nenhum atleta reserva disponível.</p>
          ) : (
            atletasDisponiveis.map((a) => {
              const aId = a.jogador_id || a.id;
              const isSel = selecionado === aId;
              return (
                <button
                  key={aId}
                  onClick={() => setSelecionado(aId)}
                  className={cn(
                    "p-3 rounded-xl border flex items-center justify-between text-left transition-all",
                    isSel 
                      ? "bg-[#FF087F]/15 border-[#FF087F] text-white" 
                      : "bg-[#1C2635]/60 border-[#273244] text-[#9AA7B8] hover:text-white hover:bg-[#1C2635]"
                  )}
                >
                  <span className="font-sport font-bold text-sm text-white">{a.nome || a.jogador_nome}</span>
                  {isSel && <CheckCircle size={16} className="text-[#A3FF12]" />}
                </button>
              );
            })
          )}
        </div>

        <div className="flex gap-2 pt-2">
          <Button onClick={onClose} variant="outline" className="flex-1 border-[#273244] text-[#9AA7B8]">
            Cancelar
          </Button>
          <Button 
            disabled={!selecionado}
            onClick={() => {
              const atletaObj = atletasDisponiveis.find((a) => (a.jogador_id || a.id) === selecionado);
              if (atletaObj) onConfirm(atletaObj);
            }}
            className="flex-1 bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-sport font-black uppercase text-xs"
          >
            Confirmar Troca
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// --- MODAL: DISPUTA DE PÊNALTIS NO MATA-MATA ---
const ModalDisputaPenaltis: React.FC<{
  isOpen: boolean;
  onClose: () => void;
  timeA: TimeEmJogo;
  timeB: TimeEmJogo;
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
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-md text-white">
        <DialogHeader className="text-center">
          <div className="mx-auto w-12 h-12 rounded-2xl bg-gradient-to-br from-amber-500 to-yellow-600 flex items-center justify-center shadow-lg shadow-amber-500/20 mb-2">
            <Trophy className="text-white w-6 h-6" />
          </div>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-xl">
            Decisão por Pênaltis
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9AA7B8] mt-1">
            Mata-mata empatado em <strong className="text-white">{placarA} × {placarB}</strong> no tempo normal.
            Defina as cobranças convertidas para classificar uma equipe.
          </DialogDescription>
        </DialogHeader>

        {/* Placar de Pênaltis Interativo */}
        <div className="grid grid-cols-2 gap-3 sm:gap-4 my-4 p-4 rounded-2xl bg-[#080B12]/80 border border-[#273244]">
          {/* Time A */}
          <div className={cn(
            "p-3 rounded-xl border flex flex-col items-center transition-all",
            penA > penB ? "bg-emerald-500/10 border-emerald-500/40" : "bg-[#1C2635]/50 border-[#273244]"
          )}>
            <div className="w-12 h-12 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center overflow-hidden p-1 mb-2">
              {timeA.logo ? (
                <img src={timeA.logo} alt={timeA.nome} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-[#A3FF12] text-xs">
                  {timeA.nome.substring(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <span className="font-sport font-black uppercase text-xs text-center text-white truncate max-w-full">
              {timeA.nome}
            </span>

            {/* Controle de Gols de Pênaltis */}
            <div className="flex items-center gap-2 mt-3">
              <Button
                size="icon"
                variant="outline"
                onClick={() => setPenA((prev) => Math.max(0, prev - 1))}
                className="h-8 w-8 rounded-lg border-[#273244] bg-[#1C2635] text-white hover:bg-[#273244]"
              >
                <Minus size={14} />
              </Button>
              <span className="font-mono text-2xl font-black text-amber-400 w-10 text-center">
                {penA}
              </span>
              <Button
                size="icon"
                onClick={() => setPenA((prev) => prev + 1)}
                className="h-8 w-8 rounded-lg bg-amber-500 hover:bg-amber-600 text-black font-bold"
              >
                <Plus size={14} />
              </Button>
            </div>
          </div>

          {/* Time B */}
          <div className={cn(
            "p-3 rounded-xl border flex flex-col items-center transition-all",
            penB > penA ? "bg-emerald-500/10 border-emerald-500/40" : "bg-[#1C2635]/50 border-[#273244]"
          )}>
            <div className="w-12 h-12 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center overflow-hidden p-1 mb-2">
              {timeB.logo ? (
                <img src={timeB.logo} alt={timeB.nome} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-[#A3FF12] text-xs">
                  {timeB.nome.substring(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <span className="font-sport font-black uppercase text-xs text-center text-white truncate max-w-full">
              {timeB.nome}
            </span>

            {/* Controle de Gols de Pênaltis */}
            <div className="flex items-center gap-2 mt-3">
              <Button
                size="icon"
                variant="outline"
                onClick={() => setPenB((prev) => Math.max(0, prev - 1))}
                className="h-8 w-8 rounded-lg border-[#273244] bg-[#1C2635] text-white hover:bg-[#273244]"
              >
                <Minus size={14} />
              </Button>
              <span className="font-mono text-2xl font-black text-amber-400 w-10 text-center">
                {penB}
              </span>
              <Button
                size="icon"
                onClick={() => setPenB((prev) => prev + 1)}
                className="h-8 w-8 rounded-lg bg-amber-500 hover:bg-amber-600 text-black font-bold"
              >
                <Plus size={14} />
              </Button>
            </div>
          </div>
        </div>

        {/* Status de Decisão */}
        {empatePenaltis ? (
          <p className="text-center text-xs text-amber-400/90 font-medium bg-amber-500/10 border border-amber-500/20 py-2 px-3 rounded-xl">
            ⚠️ A disputa de pênaltis não pode terminar empatada. Ajuste as cobranças até definir um vencedor.
          </p>
        ) : (
          <p className="text-center text-xs text-emerald-400 font-bold bg-emerald-500/10 border border-emerald-500/20 py-2 px-3 rounded-xl flex items-center justify-center gap-2">
            <CheckCircle size={15} /> Vencedor Classificado: <span className="underline">{vencedor}</span>
          </p>
        )}

        <div className="flex gap-2 pt-2">
          <Button
            onClick={onClose}
            variant="outline"
            className="flex-1 border-[#273244] text-[#9AA7B8] hover:text-white"
          >
            Cancelar
          </Button>
          <Button
            disabled={empatePenaltis || isLoading}
            onClick={() => onConfirm(penA, penB)}
            className="flex-1 bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white font-sport font-black uppercase text-xs tracking-wider"
          >
            {isLoading ? <Loader2 size={15} className="animate-spin mr-1.5" /> : <Trophy size={15} className="mr-1.5" />}
            Confirmar e Salvar Partida
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// --- MODAL: CONFIRMAÇÃO DE ENCERRAMENTO ---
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
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="bg-[#111722] border-[#273244] max-w-sm text-center">
        <DialogHeader>
          <DialogTitle className="text-white font-sport font-black uppercase tracking-wider text-lg">
            {titulo}
          </DialogTitle>
          <DialogDescription className="text-xs text-[#9AA7B8] mt-1">
            {mensagem}
          </DialogDescription>
        </DialogHeader>

        <div className="flex gap-2 pt-4">
          <Button onClick={onClose} variant="outline" className="flex-1 border-[#273244] text-[#9AA7B8]">
            Cancelar
          </Button>
          <Button 
            disabled={isLoading}
            onClick={onConfirm}
            className="flex-1 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-sport font-black uppercase text-xs"
          >
            {isLoading ? <Loader2 size={16} className="animate-spin mr-1" /> : <CheckCircle size={15} className="mr-1" />}
            Confirmar e Salvar
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  );
};

// ============================================================================
// COMPONENTE PRINCIPAL: CAMPEONATO PARTIDA COPA PAGE
// ============================================================================

export function CampeonatoPartidaCopaPage() {
  const { id, partidaId } = useParams<{ id: string; partidaId: string }>();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const campeonatoId = Number(id);
  const pId = Number(partidaId);

  // Estados da Partida ao Vivo
  const [isRunning, setIsRunning] = useState<boolean>(false);
  const [segundos, setSegundos] = useState<number>(0);
  const timerRef = useRef<any>(null);

  const [timeA, setTimeA] = useState<TimeEmJogo | null>(null);
  const [timeB, setTimeB] = useState<TimeEmJogo | null>(null);
  const [goleiroA, setGoleiroA] = useState<number | null>(null);
  const [goleiroB, setGoleiroB] = useState<number | null>(null);
  const [eventos, setEventos] = useState<EventoPartida[]>([]);

  // Modals
  const [modalAssist, setModalAssist] = useState<{
    isOpen: boolean;
    atleta: AtletaPartida;
    timeId: number;
  } | null>(null);

  const [modalGolContra, setModalGolContra] = useState<{
    isOpen: boolean;
    timeQueSofreuGol: 'A' | 'B';
  }>({ isOpen: false, timeQueSofreuGol: 'A' });

  const [modalSub, setModalSub] = useState<{
    isOpen: boolean;
    jogadorSaindo: AtletaPartida | null;
    timeLado: 'A' | 'B';
  }>({ isOpen: false, jogadorSaindo: null, timeLado: 'A' });

  const [showConfirmacao, setShowConfirmacao] = useState<boolean>(false);
  const [modalPenaltis, setModalPenaltis] = useState<boolean>(false);

  // 1. Busca Detalhes da Partida e Elenco das Equipes
  const { data: dadosPartida, isLoading: isLoadingPartida } = useQuery({
    queryKey: ['partida-detalhe', pId],
    queryFn: async () => {
      const res = await api.get(`/partidas/${pId}/detalhes`);
      return res.data;
    },
    enabled: !!pId,
  });

  // 2. Busca Goleiros Cadastrados para Seleção no Dropdown
  const { data: goleirosLista } = useQuery({
    queryKey: ['goleiros-select'],
    queryFn: async () => {
      const res = await api.get('/jogadores', { params: { posicao: 'goleiro' } });
      return res.data;
    },
  });

  // 3. Busca Elenco Completo do Campeonato (para substituições de atletas)
  const { data: elencoCampeonato } = useQuery({
    queryKey: ['campeonato-elenco-completo', campeonatoId],
    queryFn: async () => {
      const res = await api.get(`/campeonatos/${campeonatoId}/elenco`);
      return res.data;
    },
    enabled: !!campeonatoId,
  });

  // Inicializa os dados da partida assim que carregados
  useEffect(() => {
    if (dadosPartida) {
      const p = dadosPartida.partida || dadosPartida;

      const rawTimeA = (dadosPartida.timeA || []).filter((j: any) => j.posicao !== 'goleiro');
      const rawTimeB = (dadosPartida.timeB || []).filter((j: any) => j.posicao !== 'goleiro');

      setTimeA({
        id: p.timeA_id,
        nome: p.timeA_nome || 'Time A',
        logo: p.timeA_logo || null,
        jogadores: rawTimeA.map((j: any) => ({
          id: j.jogador_id || j.id,
          jogador_id: j.jogador_id || j.id,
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
        logo: p.timeB_logo || null,
        jogadores: rawTimeB.map((j: any) => ({
          id: j.jogador_id || j.id,
          jogador_id: j.jogador_id || j.id,
          nome: j.nome || j.jogador_nome,
          posicao: j.posicao,
          foto_url: j.foto_url,
          nivel: j.nivel,
          time_id: p.timeB_id,
        })),
      });

      if (p.goleiro_timeA_id) setGoleiroA(Number(p.goleiro_timeA_id));
      if (p.goleiro_timeB_id) setGoleiroB(Number(p.goleiro_timeB_id));

      if (dadosPartida.eventos && Array.isArray(dadosPartida.eventos)) {
        setEventos(dadosPartida.eventos.map((e: any) => ({
          id: String(e.id || Math.random()),
          tipo: e.tipo || 'gol',
          jogador_id: Number(e.jogador_id),
          nome_jogador: e.nome_jogador || e.jogador_nome || 'Atleta',
          time_id: Number(e.time_id),
          tempo_segundos: Number(e.tempo_segundos || (e.minuto ? e.minuto * 60 : 0)),
          assist_por_jogador_id: e.assist_por_jogador_id ? Number(e.assist_por_jogador_id) : null,
          nome_assistente: e.nome_assistente || null,
        })));
      }
    }
  }, [dadosPartida]);

  // Cronômetro
  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setSegundos((prev) => prev + 1);
      }, 1000);
    } else {
      if (timerRef.current) clearInterval(timerRef.current);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [isRunning]);

  const formatTempo = (s: number) => {
    const m = Math.floor(s / 60);
    const sec = s % 60;
    return `${m.toString().padStart(2, '0')}:${sec.toString().padStart(2, '0')}`;
  };

  // Cálculo Dinâmico do Placar
  const placarA = useMemo(() => {
    if (!timeA || !timeB) return 0;
    const golsDiretos = eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.time_id === timeA.id).length;
    const golsContra = eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === timeB.id).length;
    return golsDiretos + golsContra;
  }, [eventos, timeA, timeB]);

  const placarB = useMemo(() => {
    if (!timeA || !timeB) return 0;
    const golsDiretos = eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.time_id === timeB.id).length;
    const golsContra = eventos.filter((e) => e.tipo === 'gol_contra' && e.time_id === timeA.id).length;
    return golsDiretos + golsContra;
  }, [eventos, timeA, timeB]);

  // Ações de Eventos
  const handlePlayPause = () => {
    if (!isRunning && (!goleiroA || !goleiroB)) {
      toast.info('Selecione os goleiros das duas equipes antes de iniciar o cronômetro.');
    }
    setIsRunning((prev) => !prev);
  };

  // 1. Gol Normal com Assistência
  const handleGolClick = (atleta: AtletaPartida, timeId: number) => {
    setModalAssist({
      isOpen: true,
      atleta,
      timeId,
    });
  };

  const handleConfirmarAssist = (assistId: number | null) => {
    if (!modalAssist) return;
    const { atleta, timeId } = modalAssist;
    const atletaId = atleta.jogador_id || atleta.id;

    const novoEvento: EventoPartida = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      tipo: 'gol',
      jogador_id: atletaId,
      nome_jogador: atleta.nome,
      time_id: timeId,
      tempo_segundos: segundos,
      assist_por_jogador_id: assistId,
    };

    const eventosAtualizados = [...eventos, novoEvento];

    if (assistId) {
      const timeObj = timeId === timeA?.id ? timeA : timeB;
      const assistente = timeObj?.jogadores.find((j) => (j.jogador_id || j.id) === assistId);
      eventosAtualizados.push({
        id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random() + 1),
        tipo: 'assistencia',
        jogador_id: assistId,
        nome_jogador: assistente?.nome || 'Assistente',
        time_id: timeId,
        tempo_segundos: segundos,
      });
    }

    setEventos(eventosAtualizados);
    setModalAssist(null);
    toast.success(`Gol registrado para ${atleta.nome}!`);
  };

  // 2. Decremento de Gol
  const handleRemoverGol = (atletaId: number) => {
    const idx = [...eventos].reverse().findIndex((e) => e.tipo === 'gol' && e.jogador_id === atletaId);
    if (idx === -1) return;
    const realIndex = eventos.length - 1 - idx;
    const eventoRemovido = eventos[realIndex];

    const novosEventos = eventos.filter((_, i) => i !== realIndex);
    if (eventoRemovido.assist_por_jogador_id) {
      const assistIdx = novosEventos.findIndex(
        (e) => e.tipo === 'assistencia' && e.jogador_id === eventoRemovido.assist_por_jogador_id
      );
      if (assistIdx !== -1) {
        novosEventos.splice(assistIdx, 1);
      }
    }
    setEventos(novosEventos);
    toast.info('Último gol deste atleta removido.');
  };

  // 3. Cartões (Amarelo, Azul, Vermelho)
  const handleCartaoClick = (atleta: AtletaPartida, timeId: number, tipoCartao: 'cartao_amarelo' | 'cartao_azul' | 'cartao_vermelho') => {
    const atletaId = atleta.jogador_id || atleta.id;
    const novoCartao: EventoPartida = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      tipo: tipoCartao,
      jogador_id: atletaId,
      nome_jogador: atleta.nome,
      time_id: timeId,
      tempo_segundos: segundos,
    };
    setEventos((prev) => [...prev, novoCartao]);
    const label = tipoCartao === 'cartao_amarelo' ? 'Amarelo' : tipoCartao === 'cartao_azul' ? 'Azul' : 'Vermelho';
    toast.warning(`Cartão ${label} para ${atleta.nome}!`);
  };

  // 4. Gol de Goleiro
  const handleGolGoleiro = (lado: 'A' | 'B') => {
    const golId = lado === 'A' ? goleiroA : goleiroB;
    const timeObj = lado === 'A' ? timeA : timeB;
    if (!golId || !timeObj) {
      toast.error('Selecione o goleiro deste time primeiro.');
      return;
    }
    const goleiroObj = goleirosLista?.find((g: any) => g.id === golId);
    const nomeGol = goleiroObj?.nome || 'Goleiro';

    const novoEvento: EventoPartida = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      tipo: 'gol_goleiro',
      jogador_id: golId,
      nome_jogador: nomeGol,
      time_id: timeObj.id,
      tempo_segundos: segundos,
    };
    setEventos((prev) => [...prev, novoEvento]);
    toast.success(`Gol do Goleiro ${nomeGol}!`);
  };

  // 5. Gol Contra
  const handleConfirmarGolContra = (jogadorId: number) => {
    const timeQueMarcouContra = modalGolContra.timeQueSofreuGol === 'A' ? timeB : timeA;
    if (!timeQueMarcouContra) return;

    const atleta = timeQueMarcouContra.jogadores.find((j) => (j.jogador_id || j.id) === jogadorId);
    const nomeAtleta = atleta?.nome || 'Atleta';

    const novoEvento: EventoPartida = {
      id: crypto.randomUUID ? crypto.randomUUID() : String(Date.now() + Math.random()),
      tipo: 'gol_contra',
      jogador_id: jogadorId,
      nome_jogador: `${nomeAtleta} (Contra)`,
      time_id: timeQueMarcouContra.id,
      tempo_segundos: segundos,
    };
    setEventos((prev) => [...prev, novoEvento]);
    setModalGolContra({ isOpen: false, timeQueSofreuGol: 'A' });
    toast.error(`Gol contra registrado para ${nomeAtleta}!`);
  };

  // 6. Substituição de Atleta
  const handleConfirmarSubstituicao = (atletaNovo: any) => {
    if (!modalSub.jogadorSaindo) return;
    const saindoId = modalSub.jogadorSaindo.jogador_id || modalSub.jogadorSaindo.id;
    const novoAtletaObj: AtletaPartida = {
      id: atletaNovo.jogador_id || atletaNovo.id,
      jogador_id: atletaNovo.jogador_id || atletaNovo.id,
      nome: atletaNovo.nome || atletaNovo.jogador_nome,
      posicao: atletaNovo.posicao,
      foto_url: atletaNovo.foto_url,
      nivel: atletaNovo.nivel,
      time_id: modalSub.timeLado === 'A' ? (timeA?.id || 0) : (timeB?.id || 0),
    };

    if (modalSub.timeLado === 'A' && timeA) {
      setTimeA({
        ...timeA,
        jogadores: timeA.jogadores.map((j) => (j.jogador_id || j.id) === saindoId ? novoAtletaObj : j),
      });
    } else if (modalSub.timeLado === 'B' && timeB) {
      setTimeB({
        ...timeB,
        jogadores: timeB.jogadores.map((j) => (j.jogador_id || j.id) === saindoId ? novoAtletaObj : j),
      });
    }

    setModalSub({ isOpen: false, jogadorSaindo: null, timeLado: 'A' });
    toast.success(`Substituição realizada: ${modalSub.jogadorSaindo.nome} ➔ ${novoAtletaObj.nome}`);
  };

  const isMataMata = dadosPartida?.partida?.fase === 'mata_mata';

  const handleSolicitarEncerramento = () => {
    if (isRunning) {
      toast.warning('Pause o cronômetro antes de encerrar a partida.');
      return;
    }
    if (isMataMata && placarA === placarB) {
      setModalPenaltis(true);
      return;
    }
    setShowConfirmacao(true);
  };

  // 7. Finalizar Partida no Backend
  const finalizarMutation = useMutation({
    mutationFn: async (dadosPenaltis?: { penA: number; penB: number }) => {
      if (!timeA || !timeB) throw new Error('Equipes não carregadas.');

      const mapJogadores = (jogadores: AtletaPartida[], tId: number) => {
        return jogadores.map((j) => {
          const jId = j.jogador_id || j.id;
          return {
            id: jId,
            jogador_id: jId,
            time_id: tId,
            nome: j.nome,
            gols: eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.jogador_id === jId).length,
            assistencias: eventos.filter((e) => e.tipo === 'assistencia' && e.jogador_id === jId).length,
            cartoes_amarelos: eventos.filter((e) => e.tipo === 'cartao_amarelo' && e.jogador_id === jId).length,
            cartoes_azuis: eventos.filter((e) => e.tipo === 'cartao_azul' && e.jogador_id === jId).length,
            cartoes_vermelhos: eventos.filter((e) => e.tipo === 'cartao_vermelho' && e.jogador_id === jId).length,
          };
        });
      };

      const penA = dadosPenaltis ? dadosPenaltis.penA : (dadosPartida?.partida?.placar_penaltis_timeA ?? null);
      const penB = dadosPenaltis ? dadosPenaltis.penB : (dadosPartida?.partida?.placar_penaltis_timeB ?? null);

      const payload = {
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
        eventos: eventos.map((e) => ({
          tipo: e.tipo,
          jogador_id: e.jogador_id,
          time_id: e.time_id,
          tempo_segundos: e.tempo_segundos,
          assist_por_jogador_id: e.assist_por_jogador_id || null,
        })),
      };

      await api.put(`/partidas/${pId}/finalizar`, payload);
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
      console.error(err);
      toast.error(err?.response?.data?.message || 'Erro ao finalizar a partida.');
    },
  });

  // Atletas disponíveis para substituição (não escalados nesta partida)
  const atletasDisponiveisParaSub = useMemo(() => {
    if (!elencoCampeonato) return [];
    const idsEmCampo = new Set<number>();
    timeA?.jogadores.forEach((j) => idsEmCampo.add(j.jogador_id || j.id));
    timeB?.jogadores.forEach((j) => idsEmCampo.add(j.jogador_id || j.id));

    let todos: any[] = [];
    if (Array.isArray(elencoCampeonato)) {
      elencoCampeonato.forEach((item: any) => {
        if (item?.jogadores && Array.isArray(item.jogadores)) {
          todos.push(...item.jogadores);
        } else if (item?.id || item?.jogador_id) {
          todos.push(item);
        }
      });
    } else if (typeof elencoCampeonato === 'object' && elencoCampeonato !== null) {
      Object.values(elencoCampeonato).forEach((teamGroup: any) => {
        if (teamGroup?.jogadores && Array.isArray(teamGroup.jogadores)) {
          todos.push(...teamGroup.jogadores);
        }
      });
    }

    return todos.filter((a) => !idsEmCampo.has(a.jogador_id || a.id) && a.posicao !== 'goleiro');
  }, [elencoCampeonato, timeA, timeB]);

  if (isLoadingPartida) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#080B12]">
        <Loader2 className="h-10 w-10 animate-spin text-[#FF087F]" />
      </div>
    );
  }

  if (!dadosPartida || !timeA || !timeB) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#080B12] text-white">
        <AlertCircle size={40} className="text-[#FF087F]" />
        <p className="font-sport font-black uppercase text-lg">Partida ou Equipes não encontradas.</p>
        <Link to={`/campeonatos/${campeonatoId}`}>
          <Button variant="outline" className="border-[#273244] text-[#9AA7B8] hover:text-white">
            <ArrowLeft size={16} className="mr-2" /> Voltar ao Campeonato
          </Button>
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#080B12] text-white flex flex-col relative select-none pb-12">
      {/* Campo de fundo decorativo com marcações oficiais */}
      <div className="absolute inset-0 pointer-events-none opacity-[0.03] overflow-hidden" style={{ zIndex: 0 }}>
        <div className="absolute top-1/2 left-0 right-0 h-0.5 bg-white -translate-y-1/2" />
        <div className="absolute top-1/2 left-1/2 w-48 h-48 border-2 border-white rounded-full -translate-x-1/2 -translate-y-1/2" />
        <div className="absolute top-1/2 left-0 w-32 h-64 border-r-2 border-y-2 border-white -translate-y-1/2" />
        <div className="absolute top-1/2 right-0 w-32 h-64 border-l-2 border-y-2 border-white -translate-y-1/2" />
      </div>

      {/* ── 1. HEADER OFICIAL COM SAÍDA, CRONÔMETRO E PLAY/PAUSE ── */}
      <header className="bg-[#1C2635]/90 backdrop-blur border-b border-[#273244] px-3 sm:px-6 py-3 flex justify-between items-center sticky top-0 z-30 shadow-md">
        <Button 
          variant="ghost" 
          onClick={() => navigate(`/campeonatos/${campeonatoId}`)} 
          className="text-[#9AA7B8] hover:text-white font-sport font-black uppercase tracking-wider text-xs sm:text-sm h-9"
        >
          <ArrowLeft className="mr-1.5 h-4 w-4" /> Sair
        </Button>
        
        {/* Cronômetro Central */}
        <motion.div
          animate={{ scale: isRunning ? [1, 1.02, 1] : 1 }}
          transition={{ duration: 1, repeat: isRunning ? Infinity : 0 }}
          className={cn(
            "font-mono text-2xl sm:text-3xl font-black px-4 py-1 rounded-xl tracking-wider shadow-inner",
            isRunning ? "text-[#FF087F] bg-[#FF087F]/10 border border-[#FF087F]/30" : "text-white bg-[#111722] border border-[#273244]"
          )}
        >
          {formatTempo(segundos)}
        </motion.div>
        
        {/* Botão Play / Pause */}
        <Button 
          onClick={handlePlayPause} 
          className={cn(
            "font-sport font-black uppercase tracking-wider text-xs sm:text-sm h-9 px-4 sm:px-6 shadow-lg transition-all",
            isRunning 
              ? "bg-[#F59E0B] hover:bg-[#D97706] text-black shadow-amber-500/20" 
              : "bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-90 text-white shadow-[#FF087F]/30"
          )}
        >
          {isRunning ? (
            <>
              <Pause size={15} className="mr-1.5" />
              <span>Pausar</span>
            </>
          ) : (
            <>
              <Play size={15} className="mr-1.5 fill-current" />
              <span>Iniciar</span>
            </>
          )}
        </Button>
      </header>

      {/* ── 2. PLACAR PRINCIPAL DAS DUAS EQUIPES ── */}
      <div className="relative z-10 flex-1 flex flex-col p-3 sm:p-5 gap-3 max-w-6xl mx-auto w-full">
        <div className="grid grid-cols-3 items-center gap-2 bg-[#111722]/60 p-4 sm:p-6 rounded-2xl border border-[#273244]/80 backdrop-blur-sm">
          
          {/* Time A (Esquerda) */}
          <div className="flex flex-col items-center relative">
            <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-[#1C2635] border-2 border-[#273244] flex items-center justify-center overflow-hidden shadow-lg p-1.5">
              {timeA.logo ? (
                <img src={timeA.logo} alt={timeA.nome} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-[#A3FF12] text-lg sm:text-xl">
                  {timeA.nome.substring(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <span className="font-sport font-black uppercase text-xs sm:text-base text-center mt-2 text-white leading-tight">
              {timeA.nome}
            </span>
            <motion.span 
              key={placarA}
              initial={{ scale: 1.4 }}
              animate={{ scale: 1 }}
              className="text-4xl sm:text-6xl font-sport font-black mt-2 text-white tabular-nums leading-none"
            >
              {placarA}
            </motion.span>
            
            {/* Seletor de Goleiro Time A */}
            <div className="mt-2 relative z-20">
              <Select 
                value={goleiroA?.toString() || ''} 
                onValueChange={(v) => setGoleiroA(Number(v))} 
                disabled={isRunning}
              >
                <SelectTrigger className={cn(
                  "h-7 text-[10px] w-20 sm:w-24 font-sport uppercase tracking-wider rounded-lg",
                  !goleiroA ? "bg-red-500/20 border-red-500/50 text-red-300 animate-pulse" : "bg-[#1C2635] border-[#273244] text-[#9AA7B8]"
                )}>
                  <SelectValue placeholder="Goleiro" />
                </SelectTrigger>
                <SelectContent className="bg-[#111722] border-[#273244]">
                  {goleirosLista?.map((g: any) => (
                    <SelectItem key={g.id} value={String(g.id)} className="text-white font-sport text-xs">
                      {g.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {/* Confronto Central & Botão Encerrar */}
          <div className="flex flex-col items-center justify-center">
            <span className="text-2xl sm:text-3xl font-black text-[#9AA7B8]">×</span>
            {dadosPartida?.partida?.placar_penaltis_timeA !== null && dadosPartida?.partida?.placar_penaltis_timeB !== null && (
              <div className="my-1 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-400 font-sport font-black uppercase text-[10px] sm:text-xs flex items-center gap-1 shadow-sm">
                <Trophy size={11} className="text-amber-400" />
                <span>Pênaltis: {dadosPartida.partida.placar_penaltis_timeA} × {dadosPartida.partida.placar_penaltis_timeB}</span>
              </div>
            )}
            <Button 
              size="sm" 
              className="mt-2 sm:mt-3 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-sport font-black uppercase tracking-wider text-xs px-3 sm:px-5 shadow-lg shadow-red-600/30 rounded-xl"
              onClick={handleSolicitarEncerramento} 
              disabled={isRunning}
            >
              <CheckCircle size={14} className="mr-1.5" /> Encerrar
            </Button>
          </div>

          {/* Time B (Direita) */}
          <div className="flex flex-col items-center relative">
            <div className="w-14 h-14 sm:w-20 sm:h-20 rounded-full bg-[#1C2635] border-2 border-[#273244] flex items-center justify-center overflow-hidden shadow-lg p-1.5">
              {timeB.logo ? (
                <img src={timeB.logo} alt={timeB.nome} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-[#A3FF12] text-lg sm:text-xl">
                  {timeB.nome.substring(0, 2).toUpperCase()}
                </span>
              )}
            </div>
            <span className="font-sport font-black uppercase text-xs sm:text-base text-center mt-2 text-white leading-tight">
              {timeB.nome}
            </span>
            <motion.span 
              key={placarB}
              initial={{ scale: 1.4 }}
              animate={{ scale: 1 }}
              className="text-4xl sm:text-6xl font-sport font-black mt-2 text-white tabular-nums leading-none"
            >
              {placarB}
            </motion.span>
            
            {/* Seletor de Goleiro Time B */}
            <div className="mt-2 relative z-20">
              <Select 
                value={goleiroB?.toString() || ''} 
                onValueChange={(v) => setGoleiroB(Number(v))} 
                disabled={isRunning}
              >
                <SelectTrigger className={cn(
                  "h-7 text-[10px] w-20 sm:w-24 font-sport uppercase tracking-wider rounded-lg",
                  !goleiroB ? "bg-red-500/20 border-red-500/50 text-red-300 animate-pulse" : "bg-[#1C2635] border-[#273244] text-[#9AA7B8]"
                )}>
                  <SelectValue placeholder="Goleiro" />
                </SelectTrigger>
                <SelectContent className="bg-[#111722] border-[#273244]">
                  {goleirosLista?.map((g: any) => (
                    <SelectItem key={g.id} value={String(g.id)} className="text-white font-sport text-xs">
                      {g.nome}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>
        </div>

        {/* ── 3. BOTÕES ESPECIAIS (GOL GOLEIRO / GOL CONTRA) ── */}
        <div className="grid grid-cols-2 gap-2 sm:gap-4 px-1">
          <div className="flex justify-start gap-2">
            <Button 
              size="sm" 
              variant="outline" 
              className="text-[10px] sm:text-xs h-7 sm:h-8 px-2 sm:px-3 border-amber-500/50 text-amber-400 hover:bg-amber-500/10 font-sport font-bold uppercase rounded-lg"
              onClick={() => handleGolGoleiro('A')} 
              disabled={!goleiroA || !isRunning}
            >
              Gol Goleiro
            </Button>
            <Button 
              size="sm" 
              variant="outline" 
              className="text-[10px] sm:text-xs h-7 sm:h-8 px-2 sm:px-3 border-red-500/50 text-red-400 hover:bg-red-500/10 font-sport font-bold uppercase rounded-lg"
              onClick={() => setModalGolContra({ isOpen: true, timeQueSofreuGol: 'B' })} 
              disabled={!isRunning}
            >
              Gol Contra
            </Button>
          </div>
          <div className="flex justify-end gap-2">
            <Button 
              size="sm" 
              variant="outline" 
              className="text-[10px] sm:text-xs h-7 sm:h-8 px-2 sm:px-3 border-red-500/50 text-red-400 hover:bg-red-500/10 font-sport font-bold uppercase rounded-lg"
              onClick={() => setModalGolContra({ isOpen: true, timeQueSofreuGol: 'A' })} 
              disabled={!isRunning}
            >
              Gol Contra
            </Button>
            <Button 
              size="sm" 
              variant="outline" 
              className="text-[10px] sm:text-xs h-7 sm:h-8 px-2 sm:px-3 border-amber-500/50 text-amber-400 hover:bg-amber-500/10 font-sport font-bold uppercase rounded-lg"
              onClick={() => handleGolGoleiro('B')} 
              disabled={!goleiroB || !isRunning}
            >
              Gol Goleiro
            </Button>
          </div>
        </div>

        {/* ── 4. LISTA DE JOGADORES (GRID DE 2 COLUNAS) ── */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 sm:gap-4 overflow-hidden">
          
          {/* Elenco Time A */}
          <div className="bg-[#1C2635]/50 backdrop-blur-sm rounded-2xl p-2.5 sm:p-3 border border-[#273244]/70">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="font-sport font-black uppercase text-xs tracking-wider text-[#A3FF12]">
                {timeA.nome} ({timeA.jogadores.length} atletas)
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {timeA.jogadores.map((j) => {
                const jId = j.jogador_id || j.id;
                const golsDoAtleta = eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.jogador_id === jId).length;
                const amarelos = eventos.filter((e) => e.tipo === 'cartao_amarelo' && e.jogador_id === jId).length;
                const azuis = eventos.filter((e) => e.tipo === 'cartao_azul' && e.jogador_id === jId).length;
                const vermelhos = eventos.filter((e) => e.tipo === 'cartao_vermelho' && e.jogador_id === jId).length;

                return (
                  <div 
                    key={jId} 
                    className={cn(
                      "flex items-center justify-between p-2 rounded-xl bg-[#111722]/80 border border-[#273244]/70 shadow-sm transition-opacity",
                      !isRunning && "opacity-80"
                    )}
                  >
                    {/* Nome do Atleta (clicável para substituição se pausado) */}
                    <button 
                      onClick={() => !isRunning && setModalSub({ isOpen: true, jogadorSaindo: j, timeLado: 'A' })}
                      className={cn(
                        "font-sport font-bold text-xs sm:text-sm truncate text-left transition-colors flex items-center gap-1.5",
                        !isRunning ? "text-amber-300 hover:text-white cursor-pointer" : "text-white cursor-default"
                      )}
                      title={!isRunning ? "Clique para substituir atleta" : ""}
                    >
                      <span className="truncate max-w-[90px] sm:max-w-[140px]">{j.nome}</span>
                      
                      {/* Badges de Cartões */}
                      <div className="flex items-center gap-1 ml-1">
                        {vermelhos > 0 && <span className="w-2.5 h-3.5 bg-red-600 rounded-sm inline-block shadow-sm" title="Vermelho" />}
                        {azuis > 0 && <span className="w-2.5 h-3.5 bg-blue-500 rounded-sm inline-block shadow-sm" title="Azul" />}
                        {amarelos > 0 && <span className="w-2.5 h-3.5 bg-yellow-400 rounded-sm inline-block shadow-sm" title="Amarelo" />}
                      </div>
                    </button>

                    {/* Ações Rápidas: Cartões + Menos + Placar + Mais */}
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      {/* Botões Cartões Amarelo / Azul / Vermelho */}
                      <div className="flex items-center gap-0.5 mr-1">
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeA.id, 'cartao_amarelo')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-yellow-400 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Amarelo" 
                        />
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeA.id, 'cartao_azul')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-blue-500 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Azul" 
                        />
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeA.id, 'cartao_vermelho')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-red-600 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Vermelho" 
                        />
                      </div>

                      {/* Decrementar Gol */}
                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="h-6 w-6 text-red-400 hover:bg-red-500/10 rounded-lg" 
                        onClick={() => handleRemoverGol(jId)}
                      >
                        <Minus size={13} />
                      </Button>

                      {/* Contador de Gols */}
                      <span className="font-mono font-bold text-xs sm:text-sm w-4 text-center text-[#A3FF12]">
                        {golsDoAtleta}
                      </span>

                      {/* Incrementar Gol */}
                      <Button 
                        size="icon" 
                        className="h-6 w-6 bg-[#FF087F] hover:bg-[#E0066F] text-white rounded-lg shadow-sm" 
                        onClick={() => handleGolClick(j, timeA.id)}
                      >
                        <Plus size={13} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Elenco Time B */}
          <div className="bg-[#1C2635]/50 backdrop-blur-sm rounded-2xl p-2.5 sm:p-3 border border-[#273244]/70">
            <div className="flex items-center justify-between mb-2 px-1">
              <span className="font-sport font-black uppercase text-xs tracking-wider text-[#A3FF12]">
                {timeB.nome} ({timeB.jogadores.length} atletas)
              </span>
            </div>

            <div className="flex flex-col gap-1.5">
              {timeB.jogadores.map((j) => {
                const jId = j.jogador_id || j.id;
                const golsDoAtleta = eventos.filter((e) => (e.tipo === 'gol' || e.tipo === 'gol_goleiro') && e.jogador_id === jId).length;
                const amarelos = eventos.filter((e) => e.tipo === 'cartao_amarelo' && e.jogador_id === jId).length;
                const azuis = eventos.filter((e) => e.tipo === 'cartao_azul' && e.jogador_id === jId).length;
                const vermelhos = eventos.filter((e) => e.tipo === 'cartao_vermelho' && e.jogador_id === jId).length;

                return (
                  <div 
                    key={jId} 
                    className={cn(
                      "flex items-center justify-between p-2 rounded-xl bg-[#111722]/80 border border-[#273244]/70 shadow-sm transition-opacity",
                      !isRunning && "opacity-80"
                    )}
                  >
                    {/* Nome do Atleta */}
                    <button 
                      onClick={() => !isRunning && setModalSub({ isOpen: true, jogadorSaindo: j, timeLado: 'B' })}
                      className={cn(
                        "font-sport font-bold text-xs sm:text-sm truncate text-left transition-colors flex items-center gap-1.5",
                        !isRunning ? "text-amber-300 hover:text-white cursor-pointer" : "text-white cursor-default"
                      )}
                      title={!isRunning ? "Clique para substituir atleta" : ""}
                    >
                      <span className="truncate max-w-[90px] sm:max-w-[140px]">{j.nome}</span>
                      
                      {/* Badges de Cartões */}
                      <div className="flex items-center gap-1 ml-1">
                        {vermelhos > 0 && <span className="w-2.5 h-3.5 bg-red-600 rounded-sm inline-block shadow-sm" title="Vermelho" />}
                        {azuis > 0 && <span className="w-2.5 h-3.5 bg-blue-500 rounded-sm inline-block shadow-sm" title="Azul" />}
                        {amarelos > 0 && <span className="w-2.5 h-3.5 bg-yellow-400 rounded-sm inline-block shadow-sm" title="Amarelo" />}
                      </div>
                    </button>

                    {/* Ações Rápidas: Cartões + Menos + Placar + Mais */}
                    <div className="flex items-center gap-1 sm:gap-1.5 shrink-0">
                      <div className="flex items-center gap-0.5 mr-1">
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeB.id, 'cartao_amarelo')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-yellow-400 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Amarelo" 
                        />
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeB.id, 'cartao_azul')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-blue-500 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Azul" 
                        />
                        <button 
                          type="button"
                          onClick={() => handleCartaoClick(j, timeB.id, 'cartao_vermelho')} 
                          className="w-3.5 h-4 sm:w-4 sm:h-5 bg-red-600 rounded-sm border border-black/40 hover:scale-110 transition-transform" 
                          title="Cartão Vermelho" 
                        />
                      </div>

                      <Button 
                        size="icon" 
                        variant="ghost" 
                        className="h-6 w-6 text-red-400 hover:bg-red-500/10 rounded-lg" 
                        onClick={() => handleRemoverGol(jId)}
                      >
                        <Minus size={13} />
                      </Button>

                      <span className="font-mono font-bold text-xs sm:text-sm w-4 text-center text-[#A3FF12]">
                        {golsDoAtleta}
                      </span>

                      <Button 
                        size="icon" 
                        className="h-6 w-6 bg-[#FF087F] hover:bg-[#E0066F] text-white rounded-lg shadow-sm" 
                        onClick={() => handleGolClick(j, timeB.id)}
                      >
                        <Plus size={13} />
                      </Button>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

        </div>

        {/* ── 5. RODAPÉ DE FINALIZAÇÃO DA PARTIDA ── */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-[#273244]/80">
          <Link 
            to={`/campeonatos/${campeonatoId}`}
            className="text-xs text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider flex items-center gap-1.5 transition-colors"
          >
            <ArrowLeft size={14} /> Voltar para o Campeonato
          </Link>

          <Button 
            onClick={handleSolicitarEncerramento}
            className="w-full sm:w-auto px-6 h-11 bg-gradient-to-r from-red-600 to-rose-700 hover:from-red-500 hover:to-rose-600 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-red-600/25 rounded-xl"
          >
            <Flag size={15} className="mr-2" /> Encerrar Partida e Salvar Súmula
          </Button>
        </div>
      </div>

      {/* ── MODALS AUXILIARES ── */}
      <ModalAssistencia
        isOpen={Boolean(modalAssist?.isOpen)}
        onClose={() => setModalAssist(null)}
        jogadoresTime={modalAssist?.timeId === timeA.id ? timeA.jogadores : timeB.jogadores}
        autorGolId={modalAssist?.atleta.jogador_id || modalAssist?.atleta.id || 0}
        onConfirm={handleConfirmarAssist}
        goleiroId={modalAssist?.timeId === timeA.id ? goleiroA : goleiroB}
        goleirosLista={goleirosLista}
      />

      <ModalGolContra
        isOpen={modalGolContra.isOpen}
        onClose={() => setModalGolContra({ isOpen: false, timeQueSofreuGol: 'A' })}
        jogadoresTimeQueMarcouContra={modalGolContra.timeQueSofreuGol === 'A' ? timeB.jogadores : timeA.jogadores}
        onConfirm={handleConfirmarGolContra}
      />

      <ModalSubstituicao
        isOpen={modalSub.isOpen}
        onClose={() => setModalSub({ isOpen: false, jogadorSaindo: null, timeLado: 'A' })}
        jogadorSaindo={modalSub.jogadorSaindo}
        atletasDisponiveis={atletasDisponiveisParaSub}
        onConfirm={handleConfirmarSubstituicao}
      />

      <ModalDisputaPenaltis
        isOpen={modalPenaltis}
        onClose={() => setModalPenaltis(false)}
        timeA={timeA}
        timeB={timeB}
        placarA={placarA}
        placarB={placarB}
        onConfirm={(penA, penB) => {
          setModalPenaltis(false);
          finalizarMutation.mutate({ penA, penB });
        }}
        isLoading={finalizarMutation.isPending}
      />

      <ModalConfirmacao
        isOpen={showConfirmacao}
        onClose={() => setShowConfirmacao(false)}
        onConfirm={() => {
          setShowConfirmacao(false);
          finalizarMutation.mutate();
        }}
        titulo="Encerrar Partida?"
        mensagem="Tem certeza que deseja finalizar a partida? O placar, estatísticas individuais e eventos serão salvos oficialmente no campeonato."
        isLoading={finalizarMutation.isPending}
      />
    </div>
  );
}

export default CampeonatoPartidaCopaPage;
