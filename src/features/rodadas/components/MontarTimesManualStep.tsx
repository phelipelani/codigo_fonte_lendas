// Arquivo: src/features/rodadas/components/MontarTimesManualStep.tsx
//
// Etapa 3: Composição Manual das Equipes
// REGRA MANDATÓRIA: Separação estrita de categorias.
// Goleiros só podem ocupar a vaga exclusiva de goleiro (1 por time).
// Jogadores de linha só podem ocupar vagas de linha.
// Métricas de balanceamento calculadas exclusivamente sobre atletas de linha.

import * as React from 'react';
import { DragDropContext, Droppable, Draggable, DropResult } from '@hello-pangea/dnd';
import {
  GripVertical,
  Users,
  CheckCircle,
  Crown,
  Rat,
  Minus,
  Plus,
  Shield,
  Loader2,
  Scale,
  AlertTriangle,
  Info,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { TimeManual } from '../api/useSaveTimes';
import {
  JogadorComMarcacoes,
  isGoleiro,
  isJogadorLinha,
} from '../utils/sorteioAutomatico';
import { getOfficialOverall } from '../utils/overallResolver';
import { getTeamConfig } from '../config/teamColors';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

interface Props {
  jogadores: JogadorComMarcacoes[];
  jogadoresPorTime: number;
  numTimesConfig?: number;
  onConfirmar: (times: TimeManual[]) => void;
  isLoading: boolean;
}

interface TimeManualInterno {
  nome: string;
  goleiro: JogadorComMarcacoes | null;
  linhas: JogadorComMarcacoes[];
}

export const MontarTimesManualStep: React.FC<Props> = ({
  jogadores,
  jogadoresPorTime,
  numTimesConfig,
  onConfirmar,
  isLoading,
}) => {
  const [goleirosDisponiveis, setGoleirosDisponiveis] = React.useState<JogadorComMarcacoes[]>([]);
  const [linhasDisponiveis, setLinhasDisponiveis] = React.useState<JogadorComMarcacoes[]>([]);
  const [times, setTimes] = React.useState<TimeManualInterno[]>([]);
  const [usarBotoes, setUsarBotoes] = React.useState(false);
  const [jogadorSelecionado, setJogadorSelecionado] = React.useState<number | null>(null);

  // Vagas dinâmicas de linha por equipe:
  // Se a equipe possui goleiro alocado, tem (jogadoresPorTime - 1) vagas de linha.
  // Se a equipe NÃO possui goleiro alocado, pode receber até jogadoresPorTime atletas de linha.
  const getVagasLinhaDoTime = React.useCallback(
    (time: TimeManualInterno) => {
      return time.goleiro ? Math.max(1, jogadoresPorTime - 1) : Math.max(1, jogadoresPorTime);
    },
    [jogadoresPorTime]
  );

  React.useEffect(() => {
    const isMobile = window.innerWidth < 768;
    setUsarBotoes(isMobile);
  }, []);

  React.useEffect(() => {
    // Separação estrita dos atletas disponíveis por categoria
    setGoleirosDisponiveis(jogadores.filter((j) => isGoleiro(j)));
    setLinhasDisponiveis(jogadores.filter((j) => !isGoleiro(j)));

    const numTimes =
      numTimesConfig && numTimesConfig > 0
        ? numTimesConfig
        : Math.max(2, Math.floor(jogadores.length / Math.max(1, jogadoresPorTime)));

    const timesIniciais: TimeManualInterno[] = [];
    for (let i = 0; i < numTimes; i++) {
      const config = getTeamConfig(i);
      timesIniciais.push({
        nome: config.nome,
        goleiro: null,
        linhas: [],
      });
    }
    setTimes(timesIniciais);
  }, [jogadores, jogadoresPorTime, numTimesConfig]);

  // Recálculo de métricas em tempo real exclusivamente sobre a linha
  const calcularMetricasLinha = (jogadoresLinha: JogadorComMarcacoes[]) => {
    let soma = 0;
    let craques = 0;
    let pes = 0;

    jogadoresLinha.forEach((j) => {
      const ovr = getOfficialOverall(j);
      soma += ovr.hasOverall && ovr.nivel !== null ? ovr.nivel : 5.0;
      if (j.is_craque) craques++;
      if (j.is_pe_de_rato) pes++;
    });

    const media = jogadoresLinha.length > 0 ? Number((soma / jogadoresLinha.length).toFixed(1)) : 0;
    return {
      soma: Number(soma.toFixed(1)),
      media,
      craques,
      pes,
    };
  };

  // Métricas globais de equilíbrio entre equipes
  const metricasGlobais = React.useMemo(() => {
    const medias = times.map((t) => calcularMetricasLinha(t.linhas).media);
    const maiorMedia = Math.max(...medias, 0);
    const menorMedia = Math.min(...medias, 0);
    const diferenca = Number((maiorMedia - menorMedia).toFixed(1));

    let status: 'excelente' | 'equilibrado' | 'atencao' = 'excelente';
    if (diferenca > 1.2) status = 'atencao';
    else if (diferenca > 0.6) status = 'equilibrado';

    return { maiorMedia, menorMedia, diferenca, status };
  }, [times]);

  // ========== AÇÕES VIA BOTÕES (Mobile) ==========
  const adicionarGoleiroNoTime = (goleiroId: number, timeIndex: number) => {
    const g = goleirosDisponiveis.find((j) => j.id === goleiroId);
    if (!g || !isGoleiro(g)) {
      toast.error('Apenas atletas classificados como goleiro podem ser alocados aqui.');
      return;
    }

    if (times[timeIndex].goleiro) {
      toast.warning('Esta equipe já possui um goleiro. Remova o atual antes de adicionar outro.');
      return;
    }

    if (times[timeIndex].linhas.length >= jogadoresPorTime) {
      toast.warning(`Esta equipe já possui ${jogadoresPorTime} atletas de linha. Remova um atleta antes de adicionar um goleiro.`);
      return;
    }

    setGoleirosDisponiveis((prev) => prev.filter((j) => j.id !== goleiroId));
    setTimes((prev) =>
      prev.map((t, idx) =>
        idx === timeIndex ? { ...t, goleiro: { ...g, posicao_efetiva: 'goleiro' } } : t
      )
    );
    setJogadorSelecionado(null);
  };

  const removerGoleiroDoTime = (timeIndex: number) => {
    const atual = times[timeIndex].goleiro;
    if (!atual) return;

    setTimes((prev) =>
      prev.map((t, idx) => (idx === timeIndex ? { ...t, goleiro: null } : t))
    );
    setGoleirosDisponiveis((prev) => [...prev, atual]);
  };

  const adicionarLinhaNoTime = (jogadorId: number, timeIndex: number) => {
    const j = linhasDisponiveis.find((x) => x.id === jogadorId);
    if (!j) return;
    if (isGoleiro(j)) {
      toast.error('Goleiros não podem ser alocados em vagas de linha.');
      return;
    }

    const vagasLinhaTime = getVagasLinhaDoTime(times[timeIndex]);
    if (times[timeIndex].linhas.length >= vagasLinhaTime) {
      toast.warning(`Esta equipe já atingiu o limite de ${vagasLinhaTime} atletas de linha.`);
      return;
    }

    setLinhasDisponiveis((prev) => prev.filter((x) => x.id !== jogadorId));
    setTimes((prev) =>
      prev.map((t, idx) =>
        idx === timeIndex
          ? { ...t, linhas: [...t.linhas, { ...j, posicao_efetiva: 'linha' }] }
          : t
      )
    );
    setJogadorSelecionado(null);
  };

  const removerLinhaDoTime = (jogadorId: number, timeIndex: number) => {
    const j = times[timeIndex].linhas.find((x) => x.id === jogadorId);
    if (!j) return;

    setTimes((prev) =>
      prev.map((t, idx) =>
        idx === timeIndex
          ? { ...t, linhas: t.linhas.filter((x) => x.id !== jogadorId) }
          : t
      )
    );
    setLinhasDisponiveis((prev) => [...prev, j]);
  };

  // ========== AÇÕES VIA DRAG AND DROP (Desktop) ==========
  const handleDragEnd = (result: DropResult) => {
    const { source, destination, draggableId } = result;
    if (!destination) return;

    if (source.droppableId === destination.droppableId && source.index === destination.index) {
      return;
    }

    const isSourceGoleirosDisp = source.droppableId === 'disp-goleiros';
    const isSourceLinhasDisp = source.droppableId === 'disp-linhas';
    const isDestGoleirosDisp = destination.droppableId === 'disp-goleiros';
    const isDestLinhasDisp = destination.droppableId === 'disp-linhas';

    const destMatchGoleiro = destination.droppableId.match(/^time-(\d+)-goleiro$/);
    const destMatchLinha = destination.droppableId.match(/^time-(\d+)-linha$/);
    const sourceMatchGoleiro = source.droppableId.match(/^time-(\d+)-goleiro$/);
    const sourceMatchLinha = source.droppableId.match(/^time-(\d+)-linha$/);

    // 1. Goleiros Disponíveis -> Vaga de Goleiro
    if (isSourceGoleirosDisp && destMatchGoleiro) {
      const timeIdx = parseInt(destMatchGoleiro[1], 10);
      const targetTime = times[timeIdx];

      if (targetTime.goleiro) {
        toast.warning('Esta equipe já possui um goleiro. Remova o atual primeiro.');
        return;
      }

      if (targetTime.linhas.length >= jogadoresPorTime) {
        toast.warning(`Esta equipe já possui ${jogadoresPorTime} atletas de linha. Remova um atleta antes de alocar um goleiro.`);
        return;
      }

      const goleiro = goleirosDisponiveis[source.index];
      setGoleirosDisponiveis((prev) => prev.filter((_, idx) => idx !== source.index));
      setTimes((prev) =>
        prev.map((t, idx) =>
          idx === timeIdx ? { ...t, goleiro: { ...goleiro, posicao_efetiva: 'goleiro' } } : t
        )
      );
      return;
    }

    // 2. TENTATIVA INVÁLIDA: Goleiro -> Vaga de Linha
    if ((isSourceGoleirosDisp || sourceMatchGoleiro) && destMatchLinha) {
      toast.warning('Goleiros não podem ser alocados em vagas de linha. Atribua-os na vaga de goleiro.');
      return;
    }

    // 3. TENTATIVA INVÁLIDA: Jogador de Linha -> Vaga de Goleiro
    if ((isSourceLinhasDisp || sourceMatchLinha) && destMatchGoleiro) {
      toast.warning('Apenas atletas classificados como goleiro podem ocupar a vaga de goleiro.');
      return;
    }

    // 4. Linhas Disponíveis -> Vaga de Linha
    if (isSourceLinhasDisp && destMatchLinha) {
      const timeIdx = parseInt(destMatchLinha[1], 10);
      const targetTime = times[timeIdx];
      const vagasLinhaTime = getVagasLinhaDoTime(targetTime);

      if (targetTime.linhas.length >= vagasLinhaTime) {
        toast.warning(`Esta equipe já possui ${vagasLinhaTime} atletas de linha.`);
        return;
      }

      const jogador = linhasDisponiveis[source.index];
      setLinhasDisponiveis((prev) => prev.filter((_, idx) => idx !== source.index));
      setTimes((prev) =>
        prev.map((t, idx) => {
          if (idx === timeIdx) {
            const novasLinhas = [...t.linhas];
            novasLinhas.splice(destination.index, 0, { ...jogador, posicao_efetiva: 'linha' });
            return { ...t, linhas: novasLinhas };
          }
          return t;
        })
      );
      return;
    }

    // 5. Vaga de Goleiro -> Goleiros Disponíveis
    if (sourceMatchGoleiro && isDestGoleirosDisp) {
      const timeIdx = parseInt(sourceMatchGoleiro[1], 10);
      const goleiro = times[timeIdx].goleiro;
      if (!goleiro) return;

      setTimes((prev) =>
        prev.map((t, idx) => (idx === timeIdx ? { ...t, goleiro: null } : t))
      );
      setGoleirosDisponiveis((prev) => {
        const copy = [...prev];
        copy.splice(destination.index, 0, goleiro);
        return copy;
      });
      return;
    }

    // 6. Vaga de Linha -> Linhas Disponíveis
    if (sourceMatchLinha && isDestLinhasDisp) {
      const timeIdx = parseInt(sourceMatchLinha[1], 10);
      const jogador = times[timeIdx].linhas[source.index];

      setTimes((prev) =>
        prev.map((t, idx) =>
          idx === timeIdx
            ? { ...t, linhas: t.linhas.filter((_, i) => i !== source.index) }
            : t
        )
      );
      setLinhasDisponiveis((prev) => {
        const copy = [...prev];
        copy.splice(destination.index, 0, jogador);
        return copy;
      });
      return;
    }

    // 7. Vaga de Linha -> Outra Vaga de Linha
    if (sourceMatchLinha && destMatchLinha) {
      const srcIdx = parseInt(sourceMatchLinha[1], 10);
      const dstIdx = parseInt(destMatchLinha[1], 10);

      if (srcIdx === dstIdx) {
        setTimes((prev) =>
          prev.map((t, idx) => {
            if (idx === srcIdx) {
              const copy = [...t.linhas];
              const [removido] = copy.splice(source.index, 1);
              copy.splice(destination.index, 0, removido);
              return { ...t, linhas: copy };
            }
            return t;
          })
        );
        return;
      }

      const vagasLinhaDest = getVagasLinhaDoTime(times[dstIdx]);
      if (times[dstIdx].linhas.length >= vagasLinhaDest) {
        toast.warning(`A equipe de destino já possui ${vagasLinhaDest} atletas de linha.`);
        return;
      }

      const jogador = times[srcIdx].linhas[source.index];
      setTimes((prev) =>
        prev.map((t, idx) => {
          if (idx === srcIdx) {
            return { ...t, linhas: t.linhas.filter((_, i) => i !== source.index) };
          }
          if (idx === dstIdx) {
            const copy = [...t.linhas];
            copy.splice(destination.index, 0, jogador);
            return { ...t, linhas: copy };
          }
          return t;
        })
      );
    }
  };

  const handleNomeTimeChange = (timeIndex: number, novoNome: string) => {
    setTimes((prev) =>
      prev.map((t, idx) => (idx === timeIndex ? { ...t, nome: novoNome } : t))
    );
  };

  const handleConfirmar = () => {
    // Validação: cada time deve ter pelo menos 1 atleta
    const payloadTimes: TimeManual[] = times.map((t) => ({
      nome: t.nome,
      jogadores: t.goleiro ? [t.goleiro, ...t.linhas] : t.linhas,
    }));

    if (payloadTimes.some((t) => t.jogadores.length === 0)) {
      toast.error('Cada equipe deve ter pelo menos um atleta alocado.');
      return;
    }

    onConfirmar(payloadTimes);
  };

  // Card do Jogador
  const JogadorItemCard = ({
    jogador,
    onRemover,
    isGoleiroSlot,
  }: {
    jogador: JogadorComMarcacoes;
    onRemover?: () => void;
    isGoleiroSlot?: boolean;
  }) => {
    const ovr = getOfficialOverall(jogador);

    return (
      <div
        className={cn(
          'flex items-center gap-2 rounded-xl border p-2.5 transition-all',
          jogador.is_craque
            ? 'border-amber-500/40 bg-amber-500/10'
            : jogador.is_pe_de_rato
            ? 'border-red-500/40 bg-red-500/10'
            : isGoleiroSlot
            ? 'border-[#38BDF8]/40 bg-[#38BDF8]/10'
            : 'border-[#273244] bg-[#1C2635]',
          onRemover === undefined && 'hover:border-[#FF087F]/40 cursor-grab'
        )}
      >
        <GripVertical className="h-4 w-4 text-[#9AA7B8]/40 shrink-0" />

        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-1.5">
            <span className="font-sport font-bold text-xs uppercase text-[#F4F6FA] truncate">
              {jogador.nome}
            </span>
            {jogador.is_craque && (
              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-sport font-black bg-amber-500 text-black shrink-0">
                <Crown size={10} className="mr-0.5 fill-black" /> CRAQUE
              </span>
            )}
            {jogador.is_pe_de_rato && (
              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-sport font-black bg-red-500 text-white shrink-0">
                <Rat size={10} className="mr-0.5 fill-white" /> PÉ DE RATO
              </span>
            )}
          </div>
          <div className="flex items-center gap-1.5 text-[10px] text-[#9AA7B8] mt-0.5">
            <span className={cn('uppercase font-bold', isGoleiro(jogador) ? 'text-[#38BDF8]' : 'text-[#A3FF12]')}>
              {isGoleiro(jogador) ? 'Goleiro Oficial' : 'Linha'}
            </span>
            {jogador.joga_recuado && <span className="text-[#38BDF8]">• Recuado</span>}
          </div>
        </div>

        {/* Overall Oficial */}
        <div className="text-right shrink-0">
          {ovr.hasOverall ? (
            <span className="inline-flex items-center px-2 py-0.5 rounded-md bg-[#A3FF12]/10 border border-[#A3FF12]/30 text-[10px] font-sport font-black text-[#A3FF12]">
              OVR {ovr.ovr} (Nv.{ovr.nivel})
            </span>
          ) : (
            <span className="inline-flex items-center px-1.5 py-0.5 rounded-md bg-amber-500/10 border border-amber-500/30 text-[9px] font-sport font-bold text-amber-400">
              Sem aval.
            </span>
          )}
        </div>

        {onRemover && (
          <button
            type="button"
            onClick={onRemover}
            className="h-6 w-6 flex items-center justify-center rounded-lg bg-red-500/10 text-red-400 hover:bg-red-500/20 shrink-0 transition-colors ml-1"
            title="Remover do time"
          >
            <Minus size={12} />
          </button>
        )}
      </div>
    );
  };

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
              Etapa 3 • Montagem Manual e Balanço
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Composição Manual das Equipes
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
            Goleiros e jogadores de linha são geridos em vagas distintas. As métricas de linha são recalculadas em tempo real.
          </p>
        </div>

        <Button
          onClick={handleConfirmar}
          disabled={isLoading || times.some((t) => t.linhas.length === 0)}
          size="lg"
          className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-sm px-6 h-12 shadow-lg shadow-[#A3FF12]/20"
        >
          {isLoading ? (
            <>
              <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Salvando...
            </>
          ) : (
            <>
              Confirmar Times <CheckCircle className="ml-2 h-4 w-4" />
            </>
          )}
        </Button>
      </div>

      {/* Barra de Transparência do Balanceamento da Linha */}
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-[#1C2635] border border-[#273244] flex items-center justify-center text-[#A3FF12] shrink-0">
            <Scale size={20} />
          </div>
          <div>
            <div className="text-[10px] font-sport font-bold uppercase tracking-wider text-[#9AA7B8]">
              Dispersão da Linha (Sem Goleiros)
            </div>
            <div className="text-sm font-sport font-black text-[#F4F6FA] flex items-center gap-2">
              <span>
                Diferença Max-Min: <strong className="text-[#A3FF12]">{metricasGlobais.diferenca} pts</strong>
              </span>
              <span
                className={cn(
                  'text-[10px] px-2 py-0.5 rounded-full font-bold uppercase border',
                  metricasGlobais.status === 'excelente' &&
                    'bg-[#22C55E]/10 text-[#22C55E] border-[#22C55E]/30',
                  metricasGlobais.status === 'equilibrado' &&
                    'bg-[#38BDF8]/10 text-[#38BDF8] border-[#38BDF8]/30',
                  metricasGlobais.status === 'atencao' &&
                    'bg-amber-500/10 text-amber-400 border-amber-500/30'
                )}
              >
                {metricasGlobais.status === 'excelente'
                  ? 'Excelente Equilíbrio'
                  : metricasGlobais.status === 'equilibrado'
                  ? 'Equilibrado'
                  : 'Atenção: Dispersão Elevada'}
              </span>
            </div>
          </div>
        </div>

        {/* Resumo compacto de cada time */}
        <div className="flex flex-wrap items-center gap-2">
          {times.map((t, idx) => {
            const m = calcularMetricasLinha(t.linhas);
            return (
              <div key={idx} className="bg-[#1C2635] border border-[#273244] px-2.5 py-1.5 rounded-xl text-center">
                <span className="text-[9px] font-sport font-bold uppercase text-[#9AA7B8] block">{t.nome}</span>
                <span className="text-xs font-sport font-black text-[#F4F6FA]">
                  Média {m.media}
                  {t.goleiro && <span className="text-[#38BDF8] ml-1">🧤1</span>}
                  {m.craques > 0 && <span className="text-amber-400 ml-1">👑{m.craques}</span>}
                  {m.pes > 0 && <span className="text-red-400 ml-1">🐀{m.pes}</span>}
                </span>
              </div>
            );
          })}
        </div>
      </div>

      {/* Interface Drag and Drop ou Botões Mobile */}
      {usarBotoes ? (
        /* Modo Mobile com Botões */
        <div className="space-y-4">
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 space-y-4">
            {/* Goleiros Disponíveis */}
            <div>
              <h3 className="text-xs font-sport font-bold uppercase tracking-wider text-[#38BDF8] mb-2 flex items-center gap-1.5">
                <Shield size={14} /> Goleiros Disponíveis ({goleirosDisponiveis.length})
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {goleirosDisponiveis.map((g) => (
                  <div
                    key={g.id}
                    onClick={() => setJogadorSelecionado(g.id === jogadorSelecionado ? null : g.id)}
                    className={cn(
                      'cursor-pointer rounded-xl border p-2 transition-all',
                      jogadorSelecionado === g.id
                        ? 'border-[#38BDF8] bg-[#38BDF8]/10'
                        : 'border-[#273244] bg-[#1C2635]'
                    )}
                  >
                    <JogadorItemCard jogador={g} isGoleiroSlot />
                  </div>
                ))}
              </div>
            </div>

            {/* Linhas Disponíveis */}
            <div>
              <h3 className="text-xs font-sport font-bold uppercase tracking-wider text-[#9AA7B8] mb-2 flex items-center gap-1.5">
                <Users size={14} className="text-[#A3FF12]" /> Jogadores de Linha Disponíveis ({linhasDisponiveis.length})
              </h3>
              <div className="grid grid-cols-1 gap-2">
                {linhasDisponiveis.map((j) => (
                  <div
                    key={j.id}
                    onClick={() => setJogadorSelecionado(j.id === jogadorSelecionado ? null : j.id)}
                    className={cn(
                      'cursor-pointer rounded-xl border p-2 transition-all',
                      jogadorSelecionado === j.id
                        ? 'border-[#A3FF12] bg-[#A3FF12]/10'
                        : 'border-[#273244] bg-[#1C2635]'
                    )}
                  >
                    <JogadorItemCard jogador={j} />
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Times Mobile */}
          <div className="grid grid-cols-1 gap-4">
            {times.map((time, timeIndex) => {
              const m = calcularMetricasLinha(time.linhas);
              const config = getTeamConfig(time.nome || timeIndex);
              const selecionadoObj =
                goleirosDisponiveis.find((x) => x.id === jogadorSelecionado) ||
                linhasDisponiveis.find((x) => x.id === jogadorSelecionado);

              return (
                <div key={timeIndex} className={cn('rounded-2xl border bg-[#111722] p-4 space-y-3', config.border)}>
                  <div className="flex items-center justify-between pb-2 border-b border-[#273244]">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-[#1C2635] border border-[#273244] p-1 flex items-center justify-center shrink-0">
                        <img src={config.logo} alt={time.nome} className="w-full h-full object-contain" />
                      </div>
                      <Input
                        value={time.nome}
                        onChange={(e) => handleNomeTimeChange(timeIndex, e.target.value)}
                        className="bg-transparent border-0 text-sm font-sport font-black uppercase text-[#F4F6FA] p-0 h-auto"
                      />
                    </div>
                    <span className="text-xs font-sport font-bold text-[#A3FF12]">
                      {time.linhas.length}/{getVagasLinhaDoTime(time)} Linha • Média {m.media}
                    </span>
                  </div>

                  {/* Vaga de Goleiro */}
                  <div className="p-2.5 rounded-xl border border-dashed border-[#38BDF8]/40 bg-[#38BDF8]/5 space-y-1.5">
                    <span className="text-[10px] font-sport font-black uppercase text-[#38BDF8] flex items-center gap-1">
                      <Shield size={12} /> Vaga de Goleiro (1 vaga)
                    </span>
                    {time.goleiro ? (
                      <JogadorItemCard
                        jogador={time.goleiro}
                        onRemover={() => removerGoleiroDoTime(timeIndex)}
                        isGoleiroSlot
                      />
                    ) : (
                      <div className="text-xs text-[#9AA7B8] font-sport uppercase py-1">
                        Goleiro não atribuído
                      </div>
                    )}
                    {selecionadoObj && isGoleiro(selecionadoObj) && !time.goleiro && (
                      <Button
                        size="sm"
                        onClick={() => adicionarGoleiroNoTime(selecionadoObj.id, timeIndex)}
                        className="w-full bg-[#38BDF8]/20 border border-[#38BDF8] text-[#38BDF8] text-xs font-sport uppercase"
                      >
                        <Shield size={12} className="mr-1" /> Atribuir Goleiro Selecionado
                      </Button>
                    )}
                  </div>

                  {/* Vagas de Linha */}
                  <div className="space-y-2 pt-1">
                    <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">
                      Atletas de Linha ({time.linhas.length} / {vagasLinhaPorTime})
                    </span>
                    {time.linhas.map((j) => (
                      <JogadorItemCard
                        key={j.id}
                        jogador={j}
                        onRemover={() => removerLinhaDoTime(j.id, timeIndex)}
                      />
                    ))}
                    {selecionadoObj && !isGoleiro(selecionadoObj) && time.linhas.length < vagasLinhaPorTime && (
                      <Button
                        size="sm"
                        onClick={() => adicionarLinhaNoTime(selecionadoObj.id, timeIndex)}
                        className="w-full bg-[#1C2635] hover:bg-[#A3FF12]/20 border border-[#273244] text-[#A3FF12] text-xs font-sport uppercase"
                      >
                        <Plus size={14} className="mr-1" /> Adicionar na Linha
                      </Button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      ) : (
        /* Modo Desktop com Drag and Drop */
        <DragDropContext onDragEnd={handleDragEnd}>
          <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
            {/* Coluna Atletas Disponíveis */}
            <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 flex flex-col h-[750px] space-y-4">
              {/* Seção Goleiros Disponíveis */}
              <div className="flex flex-col h-[220px]">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#273244]">
                  <h3 className="text-xs font-sport font-black uppercase tracking-wider text-[#38BDF8] flex items-center gap-1.5">
                    <Shield size={14} /> Goleiros Disponíveis ({goleirosDisponiveis.length})
                  </h3>
                </div>

                <Droppable droppableId="disp-goleiros">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        'flex-1 overflow-y-auto space-y-2 pr-1 rounded-xl p-1 transition-colors border border-dashed border-[#38BDF8]/20',
                        snapshot.isDraggingOver ? 'bg-[#38BDF8]/10' : 'bg-[#1C2635]/30'
                      )}
                    >
                      {goleirosDisponiveis.map((jogador, index) => (
                        <Draggable key={jogador.id} draggableId={`goleiro-${jogador.id}`} index={index}>
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                            >
                              <JogadorItemCard jogador={jogador} isGoleiroSlot />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {goleirosDisponiveis.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center p-3 text-[#9AA7B8]/50">
                          <CheckCircle size={20} className="text-[#38BDF8] mb-1" />
                          <span className="text-[10px] font-sport uppercase">Todos os goleiros alocados</span>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>

              {/* Seção Jogadores de Linha Disponíveis */}
              <div className="flex-1 flex flex-col min-h-0">
                <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-[#273244]">
                  <h3 className="text-xs font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-1.5">
                    <Users size={14} className="text-[#A3FF12]" /> Linha Disponíveis ({linhasDisponiveis.length})
                  </h3>
                </div>

                <Droppable droppableId="disp-linhas">
                  {(provided, snapshot) => (
                    <div
                      ref={provided.innerRef}
                      {...provided.droppableProps}
                      className={cn(
                        'flex-1 overflow-y-auto space-y-2 pr-1 rounded-xl p-1 transition-colors border border-dashed border-[#273244]',
                        snapshot.isDraggingOver ? 'bg-[#1C2635]/60' : 'bg-[#1C2635]/30'
                      )}
                    >
                      {linhasDisponiveis.map((jogador, index) => (
                        <Draggable key={jogador.id} draggableId={`linha-${jogador.id}`} index={index}>
                          {(dragProvided) => (
                            <div
                              ref={dragProvided.innerRef}
                              {...dragProvided.draggableProps}
                              {...dragProvided.dragHandleProps}
                            >
                              <JogadorItemCard jogador={jogador} />
                            </div>
                          )}
                        </Draggable>
                      ))}
                      {provided.placeholder}
                      {linhasDisponiveis.length === 0 && (
                        <div className="h-full flex flex-col items-center justify-center text-center p-4 text-[#9AA7B8]">
                          <CheckCircle size={24} className="text-[#22C55E] mb-2" />
                          <span className="text-xs font-sport font-bold uppercase">Todos os atletas de linha alocados!</span>
                        </div>
                      )}
                    </div>
                  )}
                </Droppable>
              </div>
            </div>

            {/* Grade dos Times */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 auto-rows-max">
              {times.map((time, timeIndex) => {
                const m = calcularMetricasLinha(time.linhas);
                const vagasLinhaTime = getVagasLinhaDoTime(time);
                const isFullLinha = time.linhas.length >= vagasLinhaTime;
                const config = getTeamConfig(time.nome || timeIndex);

                return (
                  <div
                    key={timeIndex}
                    className={cn(
                      'rounded-2xl border bg-[#111722] p-4 flex flex-col justify-between shadow-lg transition-all space-y-3',
                      config.border
                    )}
                  >
                    <div>
                      {/* Header do Time */}
                      <div className="flex items-center justify-between pb-3 border-b border-[#273244] mb-3">
                        <div className="flex items-center gap-2.5">
                          <div className="w-9 h-9 rounded-xl bg-[#1C2635] border border-[#273244] p-1 flex items-center justify-center shrink-0 shadow-md">
                            <img src={config.logo} alt={time.nome} className="w-full h-full object-contain" />
                          </div>
                          <Input
                            value={time.nome}
                            onChange={(e) => handleNomeTimeChange(timeIndex, e.target.value)}
                            className="bg-transparent border-0 text-base font-sport font-black uppercase text-[#F4F6FA] p-0 h-auto focus:ring-0"
                          />
                        </div>
                        <div className="flex items-center gap-2">
                          <span
                            className={cn(
                              'text-xs font-sport font-black px-2 py-0.5 rounded-full border',
                              isFullLinha
                                ? 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30'
                                : 'bg-[#1C2635] text-[#9AA7B8] border-[#273244]'
                            )}
                          >
                            {time.linhas.length}/{vagasLinhaTime} Linha
                          </span>
                        </div>
                      </div>

                      {/* Resumo Esportivo da Linha */}
                      <div className="grid grid-cols-3 gap-2 bg-[#1C2635] p-2 rounded-xl mb-3 text-center">
                        <div>
                          <span className="text-[9px] font-sport font-bold uppercase text-[#9AA7B8] block">Média Linha</span>
                          <span className="text-sm font-sport font-black text-[#A3FF12]">{m.media}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-sport font-bold uppercase text-amber-400 block">Craques</span>
                          <span className="text-sm font-sport font-black text-amber-400">{m.craques}</span>
                        </div>
                        <div>
                          <span className="text-[9px] font-sport font-bold uppercase text-red-400 block">Pé de Rato</span>
                          <span className="text-sm font-sport font-black text-red-400">{m.pes}</span>
                        </div>
                      </div>

                      {/* VAGA EXCLUSIVA DE GOLEIRO (1 VAGA) */}
                      <div className="mb-3">
                        <span className="text-[10px] font-sport font-black uppercase text-[#38BDF8] flex items-center gap-1 mb-1.5">
                          <Shield size={12} /> Vaga Exclusiva de Goleiro (1 vaga)
                        </span>

                        <Droppable droppableId={`time-${timeIndex}-goleiro`}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className={cn(
                                'min-h-[56px] rounded-xl p-1.5 transition-colors border border-dashed flex flex-col justify-center',
                                snapshot.isDraggingOver
                                  ? 'bg-[#38BDF8]/15 border-[#38BDF8]'
                                  : time.goleiro
                                  ? 'border-[#38BDF8]/40 bg-[#38BDF8]/5'
                                  : 'border-[#273244] bg-[#080B12]/40'
                              )}
                            >
                              {time.goleiro ? (
                                <Draggable draggableId={`alocado-gol-${time.goleiro.id}`} index={0}>
                                  {(dragProvided) => (
                                    <div
                                      ref={dragProvided.innerRef}
                                      {...dragProvided.draggableProps}
                                      {...dragProvided.dragHandleProps}
                                    >
                                      <JogadorItemCard
                                        jogador={time.goleiro!}
                                        onRemover={() => removerGoleiroDoTime(timeIndex)}
                                        isGoleiroSlot
                                      />
                                    </div>
                                  )}
                                </Draggable>
                              ) : (
                                <div className="text-center py-2 text-[#9AA7B8]/40 text-[11px] font-sport uppercase">
                                  Arraste um goleiro para cá
                                </div>
                              )}
                              {provided.placeholder}
                            </div>
                          )}
                        </Droppable>
                      </div>

                      {/* VAGAS DE JOGADORES DE LINHA */}
                      <div>
                        <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] flex items-center gap-1 mb-1.5">
                          <Users size={12} className="text-[#A3FF12]" /> Vagas de Linha ({time.linhas.length} / {vagasLinhaPorTime})
                        </span>

                        <Droppable droppableId={`time-${timeIndex}-linha`}>
                          {(provided, snapshot) => (
                            <div
                              ref={provided.innerRef}
                              {...provided.droppableProps}
                              className={cn(
                                'min-h-[140px] space-y-2 rounded-xl p-1.5 transition-colors',
                                snapshot.isDraggingOver
                                  ? 'bg-[#1C2635]/80 border border-dashed border-[#A3FF12]'
                                  : 'bg-[#080B12]/40'
                              )}
                            >
                              {time.linhas.map((jogador, index) => (
                                <Draggable key={jogador.id} draggableId={`time-${timeIndex}-${jogador.id}`} index={index}>
                                  {(dragProvided) => (
                                    <div
                                      ref={dragProvided.innerRef}
                                      {...dragProvided.draggableProps}
                                      {...dragProvided.dragHandleProps}
                                    >
                                      <JogadorItemCard
                                        jogador={jogador}
                                        onRemover={() => removerLinhaDoTime(jogador.id, timeIndex)}
                                      />
                                    </div>
                                  )}
                                </Draggable>
                              ))}
                              {provided.placeholder}
                              {time.linhas.length === 0 && (
                                <div className="h-24 flex flex-col items-center justify-center text-center p-3 text-[#9AA7B8]/40 border border-dashed border-[#273244] rounded-xl">
                                  <Users size={18} className="mb-1" />
                                  <span className="text-[10px] font-sport uppercase">Arraste jogadores de linha para cá</span>
                                </div>
                              )}
                            </div>
                          )}
                        </Droppable>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </DragDropContext>
      )}
    </div>
  );
};
