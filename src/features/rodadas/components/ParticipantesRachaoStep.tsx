// Arquivo: src/features/rodadas/components/ParticipantesRachaoStep.tsx
//
// Etapa 2 do Rachão: Marcações do Evento (Craques e Pés de Rato) e Overall Oficial
// Isolamento estrito de goleiros e jogadores de linha conforme regras do FutLendas.

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Shuffle,
  Users,
  Crown,
  Rat,
  Sparkles,
  HelpCircle,
  Loader2,
  Search,
  Shield,
  Info,
  SlidersHorizontal,
  Plus,
  Trash2,
  UserPlus,
  X,
  Check,
  AlertTriangle,
  CheckCircle2,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Jogador } from '@/@types';
import { JogadorComMarcacoes } from '../utils/sorteioAutomatico';
import { getOfficialOverall } from '../utils/overallResolver';
import { useJogadores } from '@/features/jogadores/api/useJogadores';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Props {
  jogadores: Jogador[];
  jogadoresPorTime: number;
  numTimes?: number;
  setJogadoresPorTime?: (value: number) => void;
  onSortearAuto: (jogadoresComMarcacoes: JogadorComMarcacoes[]) => void;
  onMontarManual: (jogadoresComMarcacoes: JogadorComMarcacoes[]) => void;
  onAdicionarJogador?: (jogador: Jogador) => void;
  onRemoverJogador?: (id: number) => void;
  isLoading: boolean;
}

export const ParticipantesRachaoStep: React.FC<Props> = ({
  jogadores,
  jogadoresPorTime,
  numTimes,
  onSortearAuto,
  onMontarManual,
  onAdicionarJogador,
  onRemoverJogador,
  isLoading,
}) => {
  const [buscaLinha, setBuscaLinha] = React.useState('');
  const [isModalAvulsoOpen, setIsModalAvulsoOpen] = React.useState(false);
  const [buscaAvulso, setBuscaAvulso] = React.useState('');
  const [filtroPosicaoAvulso, setFiltroPosicaoAvulso] = React.useState<'todos' | 'linha' | 'goleiro'>('todos');

  // Buscar todos os jogadores cadastrados para o modal de avulsos
  const { data: todosJogadores = [] } = useJogadores();

  const [marcacoes, setMarcacoes] = React.useState<Record<number, { is_craque: boolean; is_pe_de_rato: boolean }>>(() => {
    const init: Record<number, { is_craque: boolean; is_pe_de_rato: boolean }> = {};
    jogadores.forEach((j) => {
      init[j.id] = {
        is_craque: !!(j as any).is_craque,
        is_pe_de_rato: !!(j as any).is_pe_de_rato,
      };
    });
    return init;
  });

  // Atualizar marcações quando os jogadores mudarem
  React.useEffect(() => {
    setMarcacoes((prev) => {
      const next = { ...prev };
      jogadores.forEach((j) => {
        if (!next[j.id]) {
          next[j.id] = {
            is_craque: !!(j as any).is_craque,
            is_pe_de_rato: !!(j as any).is_pe_de_rato,
          };
        }
      });
      return next;
    });
  }, [jogadores]);

  // SEPARAÇÃO ESTRITA: Goleiros vs. Jogadores de Linha
  const goleiros = React.useMemo(() => {
    return jogadores.filter((j) => j.posicao === 'goleiro');
  }, [jogadores]);

  const jogadoresLinha = React.useMemo(() => {
    return jogadores.filter((j) => j.posicao !== 'goleiro');
  }, [jogadores]);

  // Toggle de Craque (exclusivo com Pé de Rato)
  const toggleCraque = (id: number) => {
    setMarcacoes((prev) => {
      const current = prev[id] || { is_craque: false, is_pe_de_rato: false };
      return {
        ...prev,
        [id]: {
          is_craque: !current.is_craque,
          is_pe_de_rato: false,
        },
      };
    });
  };

  // Toggle de Pé de Rato (exclusivo com Craque)
  const togglePeDeRato = (id: number) => {
    setMarcacoes((prev) => {
      const current = prev[id] || { is_craque: false, is_pe_de_rato: false };
      return {
        ...prev,
        [id]: {
          is_craque: false,
          is_pe_de_rato: !current.is_pe_de_rato,
        },
      };
    });
  };

  // Prepara lista enriquecida com as marcações do evento
  const getJogadoresEnriquecidos = (): JogadorComMarcacoes[] => {
    return jogadores.map((j) => {
      const m = marcacoes[j.id] || { is_craque: false, is_pe_de_rato: false };
      const ovr = getOfficialOverall(j);
      return {
        ...j,
        is_craque: m.is_craque,
        is_pe_de_rato: m.is_pe_de_rato,
        overall_snapshot: ovr.hasOverall && ovr.nivel !== null ? ovr.nivel : null,
      };
    });
  };

  // Estatísticas do cabeçalho
  const totalJogadores = jogadores.length;
  const qtdTimes = numTimes && numTimes > 0 ? numTimes : (jogadoresPorTime > 0 ? Math.floor(totalJogadores / jogadoresPorTime) : 0);
  const craquesCount = Object.values(marcacoes).filter((m) => m.is_craque).length;
  const pesDeRatoCount = Object.values(marcacoes).filter((m) => m.is_pe_de_rato).length;
  const semAvaliacaoCount = jogadores.filter((j) => !getOfficialOverall(j).hasOverall).length;

  // Filtragem da lista de LINHA apenas (goleiros NUNCA aparecem aqui)
  const jogadoresLinhaFiltrados = React.useMemo(() => {
    if (!buscaLinha.trim()) return jogadoresLinha;
    const term = buscaLinha.toLowerCase();
    return jogadoresLinha.filter((j) => j.nome.toLowerCase().includes(term));
  }, [jogadoresLinha, buscaLinha]);

  // Lista de jogadores disponíveis para adicionar no modal de avulsos
  const avulsosCandidatos = React.useMemo(() => {
    const idsPresentes = new Set(jogadores.map((j) => j.id));
    return todosJogadores.filter((j) => {
      if (idsPresentes.has(j.id)) return false;
      if (filtroPosicaoAvulso !== 'todos' && j.posicao !== filtroPosicaoAvulso) return false;
      if (buscaAvulso.trim() && !j.nome.toLowerCase().includes(buscaAvulso.toLowerCase())) return false;
      return true;
    }).slice(0, 8);
  }, [todosJogadores, jogadores, filtroPosicaoAvulso, buscaAvulso]);

  const handleAdicionarDoModal = (j: Jogador) => {
    if (onAdicionarJogador) {
      onAdicionarJogador(j);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Header com Design System */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#FF087F] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#FF087F]">
              Etapa 2 • Overall Oficial & Marcações
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Participantes e Balanceamento do Rachão
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
            O sistema utiliza o <strong>Overall oficial permanente</strong> do atleta. Goleiros e jogadores de linha são distribuídos com equidade.
          </p>
        </div>

        {/* Informação Fixada da Configuração (Sem controles editáveis conforme especificação) */}
        <div className="flex items-center gap-3 bg-[#111722] border border-[#273244] px-4 py-2.5 rounded-2xl shadow-lg shrink-0">
          <SlidersHorizontal className="h-5 w-5 text-[#A3FF12]" />
          <div>
            <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-[#9AA7B8]">
              Configuração Fixada
            </div>
            <div className="text-sm font-sport font-black text-[#F4F6FA]">
              {jogadoresPorTime} atletas por time • <span className="text-[#A3FF12]">{qtdTimes} equipes</span>
            </div>
            <div className="text-[9px] text-[#9AA7B8]/60 font-sport uppercase">
              Definido na Etapa 1
            </div>
          </div>
        </div>
      </div>

      {/* Cards de Métricas e Diagnóstico de Distribuição */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-3.5 shadow-md">
          <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-[#9AA7B8]">
            Times a Formar
          </div>
          <div className="text-2xl font-sport font-black text-[#F4F6FA] mt-0.5">
            {qtdTimes} <span className="text-xs text-[#9AA7B8] font-normal">equipes</span>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-500/30 bg-[#111722] p-3.5 shadow-md">
          <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-amber-400 flex items-center gap-1">
            <Crown size={12} /> Craques Marcados
          </div>
          <div className="text-2xl font-sport font-black text-amber-400 mt-0.5">
            {craquesCount}
          </div>
        </div>

        <div className="rounded-2xl border border-red-500/30 bg-[#111722] p-3.5 shadow-md">
          <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-red-400 flex items-center gap-1">
            <Rat size={12} /> Pés de Rato
          </div>
          <div className="text-2xl font-sport font-black text-red-400 mt-0.5">
            {pesDeRatoCount}
          </div>
        </div>

        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-3.5 shadow-md">
          <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-[#9AA7B8]">
            Sem Avaliação
          </div>
          <div className={cn('text-2xl font-sport font-black mt-0.5', semAvaliacaoCount > 0 ? 'text-amber-400' : 'text-[#22C55E]')}>
            {semAvaliacaoCount}
          </div>
        </div>
      </div>

      {/* ========================================================= */}
      {/* SEÇÃO EXCLUSIVA DE GOLEIROS (ISOLADOS DO FLUXO DE LINHA) */}
      {/* ========================================================= */}
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 space-y-3 shadow-lg">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 pb-3 border-b border-[#273244]">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#38BDF8]/15 border border-[#38BDF8]/30 flex items-center justify-center text-[#38BDF8]">
              <Shield size={16} />
            </div>
            <div>
              <h3 className="text-sm font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
                Goleiros do Rachão
                <span className="px-2 py-0.5 rounded-full text-[10px] font-sport font-bold bg-[#38BDF8]/10 text-[#38BDF8] border border-[#38BDF8]/30">
                  {goleiros.length} / {qtdTimes} necessários
                </span>
              </h3>
              <p className="text-[11px] text-[#9AA7B8]">
                Alocados estritamente em vaga de arqueiro (1 por equipe) no sorteio balanceado.
              </p>
            </div>
          </div>

          {/* Status de Goleiros */}
          <div className="text-right">
            {goleiros.length === qtdTimes && qtdTimes > 0 ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-sport font-bold text-[#22C55E] bg-[#22C55E]/10 border border-[#22C55E]/30 px-2.5 py-1 rounded-xl">
                <CheckCircle2 size={12} /> 1 goleiro por equipe garantido (Cenário A: G = N)
              </span>
            ) : goleiros.length < qtdTimes ? (
              <span className="inline-flex items-center gap-1 text-[11px] font-sport font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 px-2.5 py-1 rounded-xl">
                <AlertTriangle size={12} /> Cenário B (G != N): {goleiros.length} de {qtdTimes} goleiros (sem sorteio auto)
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-[11px] font-sport font-bold text-[#38BDF8] bg-[#38BDF8]/10 border border-[#38BDF8]/30 px-2.5 py-1 rounded-xl">
                <Info size={12} /> Cenário B (G != N): {goleiros.length} goleiros para {qtdTimes} times (sem sorteio auto)
              </span>
            )}
          </div>
        </div>

        {goleiros.length === 0 ? (
          <div className="p-6 text-center rounded-xl border border-dashed border-[#273244] bg-[#1C2635]/40 space-y-2">
            <p className="text-xs text-[#9AA7B8] font-sport uppercase">
              Nenhum goleiro confirmado neste rachão ainda.
            </p>
            <Button
              size="sm"
              variant="outline"
              onClick={() => {
                setFiltroPosicaoAvulso('goleiro');
                setIsModalAvulsoOpen(true);
              }}
              className="bg-[#1C2635] border-[#273244] text-[#38BDF8] hover:bg-[#38BDF8]/10 text-xs font-sport uppercase"
            >
              <UserPlus size={14} className="mr-1.5" /> Adicionar Goleiro Cadastrado
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-1">
            {goleiros.map((g) => {
              const m = marcacoes[g.id] || { is_craque: false, is_pe_de_rato: false };
              const ovr = getOfficialOverall(g);

              return (
                <div
                  key={g.id}
                  className={cn(
                    'rounded-xl border p-3 transition-all flex flex-col justify-between gap-2.5 bg-[#1C2635]',
                    m.is_craque
                      ? 'border-amber-500/50 bg-amber-500/10'
                      : m.is_pe_de_rato
                      ? 'border-red-500/50 bg-red-500/10'
                      : 'border-[#273244] hover:border-[#38BDF8]/40'
                  )}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-8 h-8 rounded-full bg-[#111722] border border-[#38BDF8]/30 flex items-center justify-center font-sport font-black text-xs text-[#38BDF8] shrink-0">
                        {g.foto_url ? (
                          <img src={g.foto_url} alt={g.nome} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          g.nome.substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs font-sport font-bold uppercase text-[#F4F6FA] truncate">
                          {g.nome}
                        </p>
                        <span className="text-[10px] font-sport uppercase font-bold text-[#38BDF8]">
                          Goleiro Oficial
                        </span>
                      </div>
                    </div>

                    {/* Overall */}
                    <div className="text-right shrink-0">
                      {ovr.hasOverall ? (
                        <span className="px-2 py-0.5 rounded-lg bg-[#A3FF12]/10 border border-[#A3FF12]/30 text-[10px] font-sport font-black text-[#A3FF12] block">
                          OVR {ovr.ovr}
                        </span>
                      ) : (
                        <span className="px-1.5 py-0.5 rounded text-[9px] font-sport font-bold text-amber-400 bg-amber-500/10 border border-amber-500/30 block">
                          Sem aval.
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Ações / Marcações do Goleiro */}
                  <div className="pt-2 border-t border-[#273244]/60 flex items-center justify-between gap-1.5">
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => toggleCraque(g.id)}
                        className={cn(
                          'flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sport font-bold uppercase transition-all',
                          m.is_craque
                            ? 'bg-amber-500 text-black font-black'
                            : 'bg-[#111722] text-[#9AA7B8] hover:text-amber-400 border border-[#273244]'
                        )}
                      >
                        <Crown size={11} className={m.is_craque ? 'fill-black' : ''} /> Craque
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePeDeRato(g.id)}
                        className={cn(
                          'flex items-center gap-1 px-2 py-0.5 rounded text-[11px] font-sport font-bold uppercase transition-all',
                          m.is_pe_de_rato
                            ? 'bg-red-500 text-white font-black'
                            : 'bg-[#111722] text-[#9AA7B8] hover:text-red-400 border border-[#273244]'
                        )}
                      >
                        <Rat size={11} className={m.is_pe_de_rato ? 'fill-white' : ''} /> Pé de Rato
                      </button>
                    </div>

                    {onRemoverJogador && (
                      <button
                        type="button"
                        onClick={() => onRemoverJogador(g.id)}
                        className="p-1 rounded text-[#9AA7B8] hover:text-red-400 hover:bg-[#111722] transition-colors"
                        title="Remover goleiro deste rachão"
                      >
                        <Trash2 size={13} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ========================================================= */}
      {/* SEÇÃO EXCLUSIVA DE JOGADORES DE LINHA (SEM GOLEIROS)     */}
      {/* ========================================================= */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <h3 className="text-sm font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
              <Users size={16} className="text-[#FF087F]" />
              Jogadores de Linha ({jogadoresLinha.length} atletas)
            </h3>
            <p className="text-[11px] text-[#9AA7B8]">
              Exibe exclusivamente atletas de linha. Goleiros são isolados na seção acima.
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative w-48 sm:w-60">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9AA7B8]" />
              <Input
                value={buscaLinha}
                onChange={(e) => setBuscaLinha(e.target.value)}
                placeholder="Buscar jogador de linha..."
                className="pl-8 bg-[#1C2635] border-[#273244] text-[#F4F6FA] text-xs rounded-xl h-9"
              />
            </div>

            <Button
              size="sm"
              onClick={() => {
                setFiltroPosicaoAvulso('todos');
                setIsModalAvulsoOpen(true);
              }}
              className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white hover:opacity-90 font-sport font-black uppercase text-xs h-9 px-3 shrink-0 shadow-md shadow-[#FF087F]/20"
            >
              <Plus size={14} className="mr-1" /> + Adicionar Avulso
            </Button>
          </div>
        </div>

        {/* Grade de Atletas de Linha */}
        {jogadoresLinhaFiltrados.length === 0 ? (
          <div className="p-8 text-center rounded-2xl border border-dashed border-[#273244] bg-[#111722] space-y-2">
            <p className="text-xs text-[#9AA7B8] font-sport uppercase">
              {buscaLinha ? 'Nenhum jogador de linha encontrado para esta busca.' : 'Nenhum jogador de linha cadastrado.'}
            </p>
            <Button
              size="sm"
              onClick={() => {
                setFiltroPosicaoAvulso('linha');
                setIsModalAvulsoOpen(true);
              }}
              className="bg-[#1C2635] border border-[#273244] text-[#FF087F] hover:bg-[#FF087F]/10 text-xs font-sport uppercase"
            >
              <UserPlus size={14} className="mr-1.5" /> Adicionar Jogador de Linha
            </Button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
            {jogadoresLinhaFiltrados.map((j) => {
              const m = marcacoes[j.id] || { is_craque: false, is_pe_de_rato: false };
              const ovr = getOfficialOverall(j);

              return (
                <div
                  key={j.id}
                  className={cn(
                    'rounded-xl border p-3.5 transition-all flex flex-col justify-between gap-3',
                    m.is_craque
                      ? 'border-amber-500/50 bg-amber-500/5 shadow-md shadow-amber-500/10'
                      : m.is_pe_de_rato
                      ? 'border-red-500/50 bg-red-500/5 shadow-md shadow-red-500/10'
                      : 'border-[#273244] bg-[#111722] hover:border-[#FF087F]/40'
                  )}
                >
                  {/* Cabeçalho do Card */}
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <div className="w-9 h-9 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center font-sport font-black text-xs text-[#F4F6FA] shrink-0">
                        {j.foto_url ? (
                          <img src={j.foto_url} alt={j.nome} className="w-full h-full rounded-full object-cover" />
                        ) : (
                          j.nome.substring(0, 2).toUpperCase()
                        )}
                      </div>
                      <div className="min-w-0">
                        <p className="text-xs sm:text-sm font-sport font-bold uppercase text-[#F4F6FA] truncate">
                          {j.nome}
                        </p>
                        <div className="flex items-center gap-1.5 text-[10px] text-[#9AA7B8]">
                          <span className="uppercase text-[#A3FF12] font-semibold">Linha</span>
                          {j.joga_recuado && <span className="text-[#38BDF8]">• Recuado</span>}
                        </div>
                      </div>
                    </div>

                    {/* Overall Oficial Permanente */}
                    <div className="text-right shrink-0">
                      {ovr.hasOverall ? (
                        <div className="px-2 py-0.5 rounded-lg bg-[#A3FF12]/10 border border-[#A3FF12]/30 text-center">
                          <span className="text-[10px] font-sport font-black text-[#A3FF12] block leading-tight">
                            OVR {ovr.ovr}
                          </span>
                          <span className="text-[9px] font-sport font-bold text-[#9AA7B8] block">
                            Nível {ovr.nivel}
                          </span>
                        </div>
                      ) : (
                        <span className="px-2 py-1 rounded-lg bg-amber-500/10 border border-amber-500/30 text-[9px] font-sport font-bold text-amber-400 block">
                          Sem avaliação
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Toggles de Marcação Exclusivos do Evento */}
                  <div className="pt-2 border-t border-[#273244]/60 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => toggleCraque(j.id)}
                        className={cn(
                          'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-sport font-bold uppercase transition-all',
                          m.is_craque
                            ? 'bg-amber-500 text-black shadow-md shadow-amber-500/30'
                            : 'bg-[#1C2635] text-[#9AA7B8] hover:text-amber-400 hover:bg-[#1C2635]/80 border border-[#273244]'
                        )}
                        title="Marcar como Craque deste rachão"
                      >
                        <Crown size={12} className={m.is_craque ? 'fill-black' : ''} />
                        Craque
                      </button>

                      <button
                        type="button"
                        onClick={() => togglePeDeRato(j.id)}
                        className={cn(
                          'flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-sport font-bold uppercase transition-all',
                          m.is_pe_de_rato
                            ? 'bg-red-500 text-white shadow-md shadow-red-500/30'
                            : 'bg-[#1C2635] text-[#9AA7B8] hover:text-red-400 hover:bg-[#1C2635]/80 border border-[#273244]'
                        )}
                        title="Marcar como Pé de Rato deste rachão"
                      >
                        <Rat size={12} className={m.is_pe_de_rato ? 'fill-white' : ''} />
                        Pé de Rato
                      </button>
                    </div>

                    {onRemoverJogador && (
                      <button
                        type="button"
                        onClick={() => onRemoverJogador(j.id)}
                        className="p-1 rounded text-[#9AA7B8] hover:text-red-400 hover:bg-[#1C2635] transition-colors"
                        title="Remover atleta deste rachão"
                      >
                        <Trash2 size={14} />
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Ações Inferiores */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-4 border-t border-[#273244]">
        <Button
          variant="outline"
          onClick={() => onMontarManual(getJogadoresEnriquecidos())}
          disabled={isLoading || qtdTimes < 2}
          className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] hover:text-white font-sport uppercase tracking-wider text-xs h-12 px-5"
        >
          Montar Times Manualmente
        </Button>

        <Button
          onClick={() => onSortearAuto(getJogadoresEnriquecidos())}
          disabled={isLoading || qtdTimes < 2}
          size="lg"
          className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-sm px-6 h-12 shadow-lg shadow-[#A3FF12]/20"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sorteando...
            </>
          ) : (
            <>
              <Shuffle className="mr-2 h-4 w-4" /> Sortear Times Equilibrados
            </>
          )}
        </Button>
      </div>

      {/* ========================================================= */}
      {/* MODAL ADICIONAR ATLETA AVULSO / CONVIDADO                 */}
      {/* ========================================================= */}
      {isModalAvulsoOpen && (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-lg rounded-2xl border border-[#273244] bg-[#111722] p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-[#273244]">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-lg bg-[#FF087F]/15 border border-[#FF087F]/30 flex items-center justify-center text-[#FF087F]">
                  <UserPlus size={16} />
                </div>
                <div>
                  <h3 className="text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                    Adicionar Atleta ao Rachão
                  </h3>
                  <p className="text-xs text-[#9AA7B8]">
                    Selecione um atleta cadastrado para incluir imediatamente no evento
                  </p>
                </div>
              </div>
              <button
                onClick={() => setIsModalAvulsoOpen(false)}
                className="p-1 rounded-lg text-[#9AA7B8] hover:text-white hover:bg-[#1C2635] transition-colors"
              >
                <X size={18} />
              </button>
            </div>

            {/* Filtros e Busca */}
            <div className="space-y-3">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9AA7B8]" />
                <Input
                  value={buscaAvulso}
                  onChange={(e) => setBuscaAvulso(e.target.value)}
                  placeholder="Digitar nome do atleta..."
                  className="pl-8 bg-[#1C2635] border-[#273244] text-[#F4F6FA] text-xs rounded-xl h-10"
                />
              </div>

              {/* Filtro de Posição */}
              <div className="flex items-center gap-2">
                {(['todos', 'linha', 'goleiro'] as const).map((pos) => (
                  <button
                    key={pos}
                    type="button"
                    onClick={() => setFiltroPosicaoAvulso(pos)}
                    className={cn(
                      'px-3 py-1 rounded-lg text-xs font-sport uppercase font-bold transition-all border',
                      filtroPosicaoAvulso === pos
                        ? 'bg-[#FF087F] text-white border-[#FF087F]'
                        : 'bg-[#1C2635] text-[#9AA7B8] border-[#273244] hover:text-white'
                    )}
                  >
                    {pos === 'todos' ? 'Todos' : pos === 'linha' ? 'Linha' : 'Goleiro'}
                  </button>
                ))}
              </div>
            </div>

            {/* Lista de Atletas Disponíveis */}
            <div className="max-h-64 overflow-y-auto space-y-2 pr-1">
              {avulsosCandidatos.length === 0 ? (
                <div className="p-6 text-center text-xs text-[#9AA7B8] font-sport uppercase">
                  Nenhum atleta cadastrado disponível com esse critério.
                </div>
              ) : (
                avulsosCandidatos.map((j) => {
                  const ovr = getOfficialOverall(j);
                  return (
                    <div
                      key={j.id}
                      className="flex items-center justify-between p-2.5 rounded-xl border border-[#273244] bg-[#1C2635] hover:border-[#FF087F]/40 transition-colors"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center font-sport font-black text-xs text-[#F4F6FA] shrink-0">
                          {j.foto_url ? (
                            <img src={j.foto_url} alt={j.nome} className="w-full h-full rounded-full object-cover" />
                          ) : (
                            j.nome.substring(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <p className="text-xs font-sport font-bold uppercase text-[#F4F6FA] truncate">
                            {j.nome}
                          </p>
                          <span className={cn(
                            'text-[10px] font-sport uppercase font-bold',
                            j.posicao === 'goleiro' ? 'text-[#38BDF8]' : 'text-[#A3FF12]'
                          )}>
                            {j.posicao === 'goleiro' ? 'Goleiro' : 'Linha'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        {ovr.hasOverall && (
                          <span className="text-[10px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-2 py-0.5 rounded">
                            OVR {ovr.ovr}
                          </span>
                        )}
                        <Button
                          size="sm"
                          onClick={() => {
                            handleAdicionarDoModal(j);
                            setIsModalAvulsoOpen(false);
                            setBuscaAvulso('');
                          }}
                          className="h-8 px-2.5 bg-[#FF087F] hover:bg-[#E0066F] text-white font-sport uppercase text-xs rounded-lg"
                        >
                          <Plus size={12} className="mr-1" /> Adicionar
                        </Button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="flex justify-end pt-3 border-t border-[#273244]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsModalAvulsoOpen(false)}
                className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs"
              >
                Fechar
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
