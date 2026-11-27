// Arquivo: src/features/rodadas/components/ResultadoTimesStep.tsx
import * as React from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  Play,
  Users,
  Trophy,
  Shuffle,
  Crown,
  Rat,
  Scale,
  SlidersHorizontal,
  Loader2,
  CheckCircle2,
  Shield,
  HelpCircle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useGetTimes, JogadorComTime } from '../api/useGetTimes';
import { useRachao } from '../api/useRachoes';
import { getOfficialOverall } from '../utils/overallResolver';
import { getTeamConfig, getLogoByColor } from '../config/teamColors';
import { cn } from '@/lib/utils';

interface Props {
  rodadaId: number;
  ligaId: number;
  onResortear?: () => void;
  onAjustarManual?: () => void;
  isRessorteando?: boolean;
}

export const ResultadoTimesStep: React.FC<Props> = ({
  rodadaId,
  ligaId,
  onResortear,
  onAjustarManual,
  isRessorteando,
}) => {
  const navigate = useNavigate();
  const { data: rachao } = useRachao(rodadaId);
  const { data: jogadoresComTime = [], isLoading } = useGetTimes(rodadaId);

  // Agrupamento por número do time
  const timesPorNumero = React.useMemo(() => {
    return jogadoresComTime.reduce((acc, jogador) => {
      const num = jogador.numero_time;
      if (!acc[num]) {
        acc[num] = {
          numero: num,
          nome: jogador.nome_time || `Time ${num}`,
          jogadores: [],
        };
      }
      acc[num].jogadores.push(jogador);
      return acc;
    }, {} as Record<number, { numero: number; nome: string; jogadores: JogadorComTime[] }>);
  }, [jogadoresComTime]);

  const times = React.useMemo(() => {
    return Object.values(timesPorNumero).sort((a, b) => a.numero - b.numero);
  }, [timesPorNumero]);

  // Cálculos de equilíbrio para transparência total
  const metricasPorTime = React.useMemo(() => {
    return times.map((t) => {
      let soma = 0;
      let craques = 0;
      let pes = 0;
      let semAvaliacao = 0;

      const jogadoresLinha = t.jogadores.filter((j) => j.posicao !== 'goleiro');

      jogadoresLinha.forEach((j) => {
        const ovr = getOfficialOverall(j);
        if (ovr.hasOverall && ovr.nivel !== null) {
          soma += ovr.nivel;
        } else {
          semAvaliacao++;
          soma += 5.0; // Padrão neutro de ponderação
        }
        if (j.is_craque) craques++;
        if (j.is_pe_de_rato) pes++;
      });

      const media = jogadoresLinha.length > 0 ? Number((soma / jogadoresLinha.length).toFixed(1)) : 0;
      return {
        numero: t.numero,
        nome: t.nome,
        qtdJogadores: t.jogadores.length,
        qtdLinha: jogadoresLinha.length,
        soma: Number(soma.toFixed(1)),
        media,
        craques,
        pes,
        semAvaliacao,
      };
    });
  }, [times]);

  // Dispersão entre times
  const medias = metricasPorTime.map((m) => m.media);
  const maiorMedia = medias.length > 0 ? Math.max(...medias) : 0;
  const menorMedia = medias.length > 0 ? Math.min(...medias) : 0;
  const diferencaMedia = Number((maiorMedia - menorMedia).toFixed(1));

  let statusDispersao: 'excelente' | 'equilibrado' | 'atencao' = 'excelente';
  if (diferencaMedia > 1.2) statusDispersao = 'atencao';
  else if (diferencaMedia > 0.6) statusDispersao = 'equilibrado';

  const handleIniciarPartidas = () => {
    if (ligaId) {
      navigate(`/ligas/${ligaId}/rodadas/${rodadaId}/partidas`);
    } else {
      navigate(`/rachoes/${rodadaId}/partidas`);
    }
  };

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
          Carregando escalação dos times...
        </span>
      </div>
    );
  }

  if (times.length === 0) {
    return (
      <div className="rounded-2xl border border-dashed border-[#273244] bg-[#111722]/60 p-12 text-center">
        <Users className="mx-auto mb-3 h-10 w-10 text-[#9AA7B8]/40" />
        <h3 className="text-base font-sport font-black uppercase text-[#F4F6FA]">Nenhum time formado ainda</h3>
        <p className="text-xs text-[#9AA7B8] mt-1">Volte à etapa anterior para sortear ou montar os times.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6 max-w-6xl mx-auto">
      {/* Header com Design System */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
              Etapa 4 • Times Oficiais
            </span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Escalação e Transparência do Sorteio
          </h2>
          <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
            Times distribuídos com base no Overall oficial e marcações específicas do evento.
          </p>
        </div>

        {/* Status de Dispersão */}
        <div className="flex items-center gap-3 bg-[#1C2635] border border-[#273244] px-4 py-2.5 rounded-2xl">
          <Scale className="h-5 w-5 text-[#A3FF12]" />
          <div>
            <div className="text-[10px] uppercase font-sport font-bold tracking-wider text-[#9AA7B8]">
              Dispersão Max-Min
            </div>
            <div className="text-sm font-sport font-black text-[#F4F6FA] flex items-center gap-1.5">
              <span>{diferencaMedia} pts</span>
              <span className={cn(
                'text-[9px] px-1.5 py-0.2 rounded font-bold uppercase border',
                statusDispersao === 'excelente' && 'bg-[#22C55E]/15 text-[#22C55E] border-[#22C55E]/30',
                statusDispersao === 'equilibrado' && 'bg-[#38BDF8]/15 text-[#38BDF8] border-[#38BDF8]/30',
                statusDispersao === 'atencao' && 'bg-amber-500/15 text-amber-400 border-amber-500/30'
              )}>
                {statusDispersao === 'excelente' ? 'Excelente' : statusDispersao === 'equilibrado' ? 'Equilibrado' : 'Atenção'}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* Resumo Comparativo de Transparência do Balanceamento */}
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg overflow-x-auto">
        <div className="flex items-center gap-2 mb-3 pb-2 border-b border-[#273244]">
          <Scale size={16} className="text-[#FF087F]" />
          <h3 className="text-xs font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Painel Comparativo de Equilíbrio entre Equipes
          </h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {metricasPorTime.map((m, idx) => (
            <div key={idx} className="rounded-xl border border-[#273244] bg-[#1C2635] p-3 space-y-2">
              <div className="flex items-center justify-between pb-1.5 border-b border-[#273244]">
                <span className="font-sport font-black text-xs uppercase text-[#F4F6FA]">{m.nome}</span>
                <span className="text-[10px] font-sport font-bold px-1.5 py-0.2 rounded bg-[#111722] text-[#9AA7B8]">
                  {m.qtdJogadores} atletas
                </span>
              </div>

              <div className="grid grid-cols-2 gap-2 text-center">
                <div className="bg-[#111722] p-1.5 rounded-lg">
                  <span className="text-[9px] font-sport uppercase text-[#9AA7B8] block">Média</span>
                  <span className="text-sm font-sport font-black text-[#A3FF12]">{m.media}</span>
                </div>
                <div className="bg-[#111722] p-1.5 rounded-lg">
                  <span className="text-[9px] font-sport uppercase text-[#9AA7B8] block">Soma</span>
                  <span className="text-sm font-sport font-black text-[#F4F6FA]">{m.soma}</span>
                </div>
              </div>

              <div className="flex items-center justify-between text-[11px] font-sport font-bold px-1">
                <span className="text-amber-400 flex items-center gap-1">
                  <Crown size={12} /> {m.craques} craque(s)
                </span>
                <span className="text-red-400 flex items-center gap-1">
                  <Rat size={12} /> {m.pes} pé(s)
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grade de Times com Escalação Detalhada */}
      <div className="grid gap-4 md:grid-cols-2">
        {times.map((time, index) => {
          const savedTeam = rachao?.config_times?.find((c) => c.numero === time.numero);
          const config = savedTeam?.cor
            ? getTeamConfig(savedTeam.cor)
            : getTeamConfig(time.nome || (time.numero - 1));
          const metrica = metricasPorTime.find((m) => m.numero === time.numero);

          return (
            <motion.div
              key={time.numero}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.08 }}
              className={cn(
                "rounded-2xl border bg-[#111722] overflow-hidden shadow-xl flex flex-col justify-between",
                config.border
              )}
            >
              {/* Header do Time */}
              <div className="p-4 border-b border-[#273244] bg-[#1C2635]/60 flex items-center justify-between">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-xl border border-[#273244] bg-[#111722] p-1 flex items-center justify-center shrink-0 shadow-md">
                    <img
                      src={config.logo}
                      alt={time.nome}
                      className="h-full w-full object-contain"
                    />
                  </div>
                  <div>
                    <h3 className="text-base font-sport font-black uppercase text-[#F4F6FA]">{time.nome}</h3>
                    <div className="flex items-center gap-2 text-[10px] text-[#9AA7B8] font-sport uppercase">
                      <span>{time.jogadores.length} atletas</span>
                      {metrica && (
                        <>
                          <span>•</span>
                          <span className="text-amber-400 font-bold">👑 {metrica.craques}</span>
                          <span className="text-red-400 font-bold">🐀 {metrica.pes}</span>
                        </>
                      )}
                    </div>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-[9px] font-sport font-bold uppercase text-[#9AA7B8] block">Média da Linha</span>
                  <span className="text-2xl font-sport font-black text-[#A3FF12] block leading-tight">
                    {metrica ? metrica.media : '0.0'}
                  </span>
                </div>
              </div>

              {/* Lista dos Atletas do Time */}
              <div className="p-3 space-y-2">
                {[...time.jogadores]
                  .sort((a, b) => (a.posicao === 'goleiro' ? -1 : b.posicao === 'goleiro' ? 1 : 0))
                  .map((jogador, jIndex) => {
                  const ovr = getOfficialOverall(jogador);
                  const isGol = jogador.posicao === 'goleiro';

                  return (
                    <div
                      key={jogador.id}
                      className={cn(
                        "flex items-center justify-between p-2.5 rounded-xl border transition-colors",
                        isGol
                          ? "bg-[#38BDF8]/10 border-[#38BDF8]/30 hover:border-[#38BDF8]/60"
                          : "bg-[#1C2635] border-[#273244] hover:border-[#FF087F]/30"
                      )}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span className="text-[10px] font-sport font-black text-[#9AA7B8] w-4 text-center">
                          {isGol ? '🧤' : jIndex + 1}
                        </span>
                        <div className={cn(
                          "w-8 h-8 rounded-full border flex items-center justify-center font-sport font-black text-xs shrink-0",
                          isGol
                            ? "bg-[#111722] border-[#38BDF8]/40 text-[#38BDF8]"
                            : "bg-[#111722] border-[#273244] text-[#F4F6FA]"
                        )}>
                          {jogador.foto_url ? (
                            <img src={jogador.foto_url} alt={jogador.nome} className="w-full h-full rounded-full object-cover" />
                          ) : (
                            jogador.nome.substring(0, 2).toUpperCase()
                          )}
                        </div>
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5">
                            <span className="text-xs font-sport font-bold uppercase text-[#F4F6FA] truncate">
                              {jogador.nome}
                            </span>
                            {jogador.is_craque && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-sport font-black bg-amber-500 text-black shrink-0">
                                <Crown size={9} className="mr-0.5 fill-black" /> CRAQUE
                              </span>
                            )}
                            {jogador.is_pe_de_rato && (
                              <span className="inline-flex items-center px-1.5 py-0.2 rounded text-[9px] font-sport font-black bg-red-500 text-white shrink-0">
                                <Rat size={9} className="mr-0.5 fill-white" /> PÉ DE RATO
                              </span>
                            )}
                          </div>
                          <div className="flex items-center gap-1 text-[10px] text-[#9AA7B8]">
                            <span className={cn(
                              "uppercase font-bold",
                              isGol ? "text-[#38BDF8]" : "text-[#A3FF12]"
                            )}>
                              {isGol ? 'Goleiro Oficial' : 'Linha'}
                            </span>
                            {jogador.joga_recuado && <span className="text-[#38BDF8]">• Recuado</span>}
                          </div>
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
                            Sem avaliação
                          </span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Botões de Ação */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4 border-t border-[#273244]">
        {rachao?.status === 'finalizada' || rachao?.status === 'em_andamento' ? (
          <div className="flex items-center gap-2 text-xs font-sport text-[#9AA7B8]">
            <CheckCircle2 className="text-[#A3FF12] h-4 w-4" />
            <span>Composição aprovada • Registro histórico somente para consulta</span>
          </div>
        ) : (
          <div className="flex items-center gap-2">
            {onResortear && (
              <Button
                onClick={onResortear}
                disabled={isRessorteando}
                variant="outline"
                size="lg"
                className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] hover:text-[#A3FF12] font-sport uppercase tracking-wider text-xs h-12"
              >
                {isRessorteando ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Sorteando...
                  </>
                ) : (
                  <>
                    <Shuffle className="mr-2 h-4 w-4" /> Refazer Sorteio
                  </>
                )}
              </Button>
            )}

            {onAjustarManual && (
              <Button
                onClick={onAjustarManual}
                variant="outline"
                size="lg"
                className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-[#F4F6FA] font-sport uppercase tracking-wider text-xs h-12"
              >
                <SlidersHorizontal className="mr-2 h-4 w-4" /> Ajustar Manualmente
              </Button>
            )}
          </div>
        )}

        <Button
          onClick={() => {
            if (rachao?.status === 'finalizada') {
              navigate(`/rachoes/${rodadaId}/relatorio`);
            } else {
              handleIniciarPartidas();
            }
          }}
          size="lg"
          className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 font-sport font-black uppercase tracking-wider text-sm px-8 h-12 shadow-lg shadow-[#A3FF12]/20"
        >
          {rachao?.status === 'finalizada' ? (
            <>
              <CheckCircle2 className="mr-2 h-5 w-5" /> Ver Relatório Final do Rachão
            </>
          ) : (
            <>
              <Play className="mr-2 h-5 w-5" /> Iniciar Partidas do Rachão
            </>
          )}
        </Button>
      </div>
    </div>
  );
};
