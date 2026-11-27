// Arquivo: src/features/rodadas/routes/RachaoRelatorioFinalPage.tsx
//
// Relatório Final Oficial do Rachão — FutLendas
// Apresenta o fechamento esportivo consolidado do evento:
// - Cabeçalho do evento com status FINALIZADO
// - 4 KPIs: Partidas, Gols, Assistências e Atletas Únicos
// - Destaques Individuais: MVP e Pé de Rato em evidência, Artilheiro, Garçom, Zagueiro e Goleiro
// - Desempenho dos Times com Gráficos Donut (Rosca), logotipo oficial da cor no centro e elenco histórico

import React, { useMemo } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  Calendar,
  Trophy,
  Flame,
  Sparkles,
  Shield,
  ShieldCheck,
  Crown,
  Rat,
  Users,
  Swords,
  Play,
  FileText,
  AlertCircle,
  Loader2,
  CheckCircle2,
  UserCheck,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';
import { useRachao } from '../api/useRachoes';
import { useGetTimes, JogadorComTime } from '../api/useGetTimes';
import { usePremiosRodada, PremioRodada } from '../api/usePremiosRodada';
import { getTeamConfig } from '../config/teamColors';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';

// Partida da Rodada
interface PartidaRodada {
  id: number;
  rodada_id: number;
  status: string;
  placar_timeA: number;
  placar_timeB: number;
  timeA_id: number;
  nome_timeA: string;
  timeA_logo_url?: string;
  timeB_id: number;
  nome_timeB: string;
  timeB_logo_url?: string;
  goleiro_timeA_id?: number | null;
  goleiro_timeB_id?: number | null;
}

// Donut Chart SVG Component
interface DonutChartProps {
  vitorias: number;
  empates: number;
  derrotas: number;
  logoUrl?: string;
  teamName: string;
}

const TeamDonutChart: React.FC<DonutChartProps> = ({
  vitorias,
  empates,
  derrotas,
  logoUrl,
  teamName,
}) => {
  const total = vitorias + empates + derrotas;
  const radius = 40;
  const strokeWidth = 10;
  const circumference = 2 * Math.PI * radius;

  // Frações
  const pctV = total > 0 ? vitorias / total : 0;
  const pctE = total > 0 ? empates / total : 0;
  const pctD = total > 0 ? derrotas / total : 0;

  const dashV = circumference * pctV;
  const dashE = circumference * pctE;
  const dashD = circumference * pctD;

  const offsetV = 0;
  const offsetE = -dashV;
  const offsetD = -(dashV + dashE);

  return (
    <div className="relative flex flex-col items-center justify-center">
      <div className="relative w-32 h-32 flex items-center justify-center">
        <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
          {/* Fundo Neutro */}
          <circle
            cx="50"
            cy="50"
            r={radius}
            fill="transparent"
            stroke="#273244"
            strokeWidth={strokeWidth}
          />
          {total > 0 ? (
            <>
              {/* Vitórias (Verde) */}
              {vitorias > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="#A3FF12"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashV} ${circumference - dashV}`}
                  strokeDashoffset={offsetV}
                  strokeLinecap="round"
                />
              )}
              {/* Empates (Âmbar) */}
              {empates > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="#EAB308"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashE} ${circumference - dashE}`}
                  strokeDashoffset={offsetE}
                />
              )}
              {/* Derrotas (Vermelho) */}
              {derrotas > 0 && (
                <circle
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke="#EF4444"
                  strokeWidth={strokeWidth}
                  strokeDasharray={`${dashD} ${circumference - dashD}`}
                  strokeDashoffset={offsetD}
                  strokeLinecap="round"
                />
              )}
            </>
          ) : (
            <circle
              cx="50"
              cy="50"
              r={radius}
              fill="transparent"
              stroke="#273244"
              strokeWidth={strokeWidth}
            />
          )}
        </svg>

        {/* Logo Oficial Centralizada */}
        <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
          {logoUrl ? (
            <img
              src={logoUrl}
              alt={teamName}
              className="w-14 h-14 object-contain drop-shadow-md"
            />
          ) : (
            <span className="text-xs font-sport font-black uppercase text-[#9AA7B8]">
              {teamName.substring(0, 3)}
            </span>
          )}
        </div>
      </div>

      {/* Legenda compacta W / D / L */}
      <div className="flex items-center gap-3 mt-2 text-xs font-sport uppercase tracking-wider">
        <span className="flex items-center gap-1 text-[#A3FF12]">
          <span className="w-2 h-2 rounded-full bg-[#A3FF12]" />
          {vitorias}V
        </span>
        <span className="flex items-center gap-1 text-[#EAB308]">
          <span className="w-2 h-2 rounded-full bg-[#EAB308]" />
          {empates}E
        </span>
        <span className="flex items-center gap-1 text-[#EF4444]">
          <span className="w-2 h-2 rounded-full bg-[#EF4444]" />
          {derrotas}D
        </span>
      </div>
    </div>
  );
};

export const RachaoRelatorioFinalPage: React.FC = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const rachaoId = Number(id);

  // Queries oficiais
  const { data: rachao, isLoading: isLoadingRachao, isError: isErrorRachao } = useRachao(rachaoId);
  const { data: jogadoresComTime = [], isLoading: isLoadingTimes } = useGetTimes(rachaoId);
  const { data: premios = [], isLoading: isLoadingPremios } = usePremiosRodada(rachaoId);

  // Partidas realizadas
  const { data: partidas = [], isLoading: isLoadingPartidas } = useQuery<PartidaRodada[]>({
    queryKey: ['campeonatos', 'rodada', rachaoId, 'partidas'],
    queryFn: async () => {
      const res = await api.get(`/campeonatos/rodada/${rachaoId}/partidas`);
      return res.data || [];
    },
    enabled: !!rachaoId,
  });

  // Agrupamento dos Times e Cálculo das Campanhas
  const timesCampanha = useMemo(() => {
    if (!jogadoresComTime) return [];

    // Agrupa jogadores por número do time
    const grupos = jogadoresComTime.reduce((acc, j) => {
      const num = j.numero_time;
      if (!acc[num]) {
        acc[num] = {
          numero: num,
          nome: j.nome_time || `Time ${num}`,
          jogadores: [],
        };
      }
      acc[num].jogadores.push(j);
      return acc;
    }, {} as Record<number, { numero: number; nome: string; jogadores: JogadorComTime[] }>);

    const lista = Object.values(grupos).sort((a, b) => a.numero - b.numero);

    // Mapeamento e cálculo de W/D/L e saldo para cada time
    return lista.map((t) => {
      const configSalva = rachao?.config_times?.find((c) => c.numero === t.numero);
      const visual = configSalva?.cor
        ? getTeamConfig(configSalva.cor)
        : getTeamConfig(t.nome || (t.numero - 1));

      let vitorias = 0;
      let empates = 0;
      let derrotas = 0;
      let golsPro = 0;
      let golsContra = 0;

      // Percorre partidas finalizadas
      partidas.forEach((p) => {
        const isTimeA =
          p.timeA_id === t.numero ||
          (p.nome_timeA && p.nome_timeA.toLowerCase() === t.nome.toLowerCase());
        const isTimeB =
          p.timeB_id === t.numero ||
          (p.nome_timeB && p.nome_timeB.toLowerCase() === t.nome.toLowerCase());

        if (isTimeA) {
          golsPro += p.placar_timeA;
          golsContra += p.placar_timeB;
          if (p.placar_timeA > p.placar_timeB) vitorias++;
          else if (p.placar_timeA === p.placar_timeB) empates++;
          else derrotas++;
        } else if (isTimeB) {
          golsPro += p.placar_timeB;
          golsContra += p.placar_timeA;
          if (p.placar_timeB > p.placar_timeA) vitorias++;
          else if (p.placar_timeB === p.placar_timeA) empates++;
          else derrotas++;
        }
      });

      const jogos = vitorias + empates + derrotas;
      const saldo = golsPro - golsContra;
      const pontos = vitorias * 3 + empates;

      return {
        numero: t.numero,
        nome: configSalva?.nome || t.nome || visual.nome,
        cor: visual.nome,
        logo: visual.logo,
        jogadores: t.jogadores,
        jogos,
        vitorias,
        empates,
        derrotas,
        golsPro,
        golsContra,
        saldo,
        pontos,
      };
    });
  }, [jogadoresComTime, rachao?.config_times, partidas]);

  // KPIs consolidados
  const kpis = useMemo(() => {
    const partidasDisputadas = partidas.length > 0 ? partidas.length : (rachao?.total_partidas ?? 0);

    const golsValidos =
      partidas.length > 0
        ? partidas.reduce((acc, p) => acc + (p.placar_timeA || 0) + (p.placar_timeB || 0), 0)
        : (rachao?.total_gols ?? 0);

    const assistencias = rachao?.total_assists ?? 0;

    // Jogadores únicos
    const ids = new Set<number>();
    jogadoresComTime.forEach((j) => ids.add(j.id));
    const atletasUnicos = ids.size > 0 ? ids.size : (rachao?.total_atletas_unicos || rachao?.total_participantes || 0);

    return {
      partidas: partidasDisputadas,
      gols: golsValidos,
      assists: assistencias,
      atletas: atletasUnicos,
    };
  }, [partidas, rachao, jogadoresComTime]);

  // Separação dos Prêmios por Categoria
  const destaques = useMemo(() => {
    const getPremio = (tipo: PremioRodada['tipo_premio']) => {
      return premios.filter((p) => p.tipo_premio === tipo);
    };

    return {
      mvp: getPremio('mvp_rodada'),
      peDeRato: getPremio('pe_de_rato_rodada'),
      artilheiro: getPremio('artilheiro_rodada'),
      garcom: getPremio('garcom_rodada'),
      zagueiro: getPremio('melhor_zagueiro_rodada'),
      goleiro: getPremio('melhor_goleiro_rodada'),
    };
  }, [premios]);

  // Loading State
  if (isLoadingRachao || isLoadingTimes || isLoadingPremios || isLoadingPartidas) {
    return (
      <div className="flex flex-col items-center justify-center min-h-[60vh] gap-4 p-8">
        <Loader2 className="h-10 w-10 animate-spin text-[#FF087F]" />
        <span className="text-sm font-sport font-black uppercase tracking-wider text-[#9AA7B8]">
          Carregando Relatório Final do Rachão...
        </span>
      </div>
    );
  }

  // Error State
  if (isErrorRachao || !rachao) {
    return (
      <div className="p-8 max-w-md mx-auto my-12 bg-[#111722] border border-[#273244] rounded-2xl text-center space-y-4 shadow-xl">
        <AlertCircle className="mx-auto h-12 w-12 text-[#EF4444]" />
        <h2 className="text-xl font-sport font-black uppercase tracking-wider text-white">
          Rachão não encontrado
        </h2>
        <p className="text-xs text-[#9AA7B8]">
          Não foi possível carregar as informações deste evento esportivo.
        </p>
        <Button
          onClick={() => navigate('/rachoes')}
          className="bg-[#1C2635] text-white hover:bg-[#273244] font-sport uppercase text-xs"
        >
          <ChevronLeft className="mr-1 h-4 w-4" /> Voltar aos Rachões
        </Button>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-8">
      {/* 1. CABEÇALHO DO EVENTO */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-6 border-b border-[#273244]">
        <div className="space-y-2">
          <div className="flex items-center gap-2">
            <Button
              variant="ghost"
              size="sm"
              onClick={() => navigate('/rachoes')}
              className="bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs h-8 px-2.5"
            >
              <ChevronLeft className="mr-1 h-3.5 w-3.5" /> Voltar
            </Button>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-sport font-black uppercase tracking-wider bg-[#A3FF12]/15 text-[#A3FF12] border border-[#A3FF12]/30">
              <CheckCircle2 size={13} /> FINALIZADO
            </span>
          </div>

          <div className="flex flex-wrap items-baseline gap-3">
            <h1 className="text-3xl sm:text-4xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
              RACHÃO #{rachao.id}
            </h1>
            <span className="text-sm font-sport text-[#9AA7B8] flex items-center gap-1.5">
              <Calendar size={14} className="text-[#FF087F]" />
              {formatDate(rachao.data)}
            </span>
          </div>

          <p className="text-xs text-[#9AA7B8]">
            Relatório de encerramento esportivo • {timesCampanha.length} equipes participantes • {kpis.atletas} atletas presentes
          </p>
        </div>

        {/* Botão Secundário para Correções de Súmula */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            onClick={() => navigate(`/rachoes/${rachaoId}/partidas`)}
            className="bg-[#1C2635] border-[#273244] text-[#F4F6FA] hover:text-[#A3FF12] hover:border-[#A3FF12]/50 font-sport uppercase tracking-wider text-xs h-11 px-4"
            title="Abrir tela de partidas para consulta ou correções autorizadas"
          >
            <Play size={14} className="mr-2 text-[#A3FF12]" /> Ver Partidas / Súmula
          </Button>
        </div>
      </div>

      {/* 2. 4 CARDS DE KPIS DO EVENTO */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Partidas Disputadas */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-[#FF087F]/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Partidas Disputadas
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FF087F]/10 border border-[#FF087F]/20 flex items-center justify-center text-[#FF087F]">
              <Swords size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#F4F6FA]">
            {kpis.partidas}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">Confrontos válidos concluídos</p>
        </div>

        {/* Gols Válidos */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-[#A3FF12]/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Gols Válidos
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#A3FF12]/10 border border-[#A3FF12]/20 flex items-center justify-center text-[#A3FF12]">
              <Flame size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#F4F6FA]">
            {kpis.gols}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">Total de bolas na rede</p>
        </div>

        {/* Assistências Registradas */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-sky-400/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Assistências
            </span>
            <div className="w-8 h-8 rounded-xl bg-sky-400/10 border border-sky-400/20 flex items-center justify-center text-sky-400">
              <Sparkles size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#F4F6FA]">
            {kpis.assists}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">Passes diretos para gol</p>
        </div>

        {/* Atletas Únicos */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-yellow-400/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Atletas Únicos
            </span>
            <div className="w-8 h-8 rounded-xl bg-yellow-400/10 border border-yellow-400/20 flex items-center justify-center text-yellow-400">
              <Users size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#F4F6FA]">
            {kpis.atletas}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">Jogadores participantes</p>
        </div>
      </div>

      {/* 3. SEÇÃO DESTAQUES DO RACHÃO */}
      <section className="space-y-4">
        <div className="flex items-center gap-2">
          <Trophy size={18} className="text-[#FF087F]" />
          <h2 className="text-xl sm:text-2xl font-sport font-black uppercase tracking-wider text-white">
            Destaques do Rachão
          </h2>
        </div>

        {/* Banner Duplo: MVP & Pé de Rato (Destaque Principal) */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Card MVP */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-2xl border-2 border-yellow-400/50 bg-gradient-to-br from-[#1C2635] via-[#111722] to-yellow-950/20 p-5 sm:p-6 shadow-xl relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-all">
              <Crown size={120} className="text-yellow-400" />
            </div>

            <div className="flex items-center gap-2 mb-4">
              <span className="px-3 py-1 rounded-full text-[11px] font-sport font-black uppercase tracking-wider bg-yellow-400/20 text-yellow-400 border border-yellow-400/40 flex items-center gap-1.5 shadow-md">
                <Crown size={14} /> MVP DO RACHÃO
              </span>
            </div>

            {destaques.mvp.length > 0 ? (
              <div className="space-y-3">
                {destaques.mvp.map((p) => (
                  <div key={p.id} className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#080B12] border-2 border-yellow-400/60 overflow-hidden shrink-0 flex items-center justify-center shadow-lg shadow-yellow-400/10">
                      {p.foto_url || p.avatar_url ? (
                        <img
                          src={p.foto_url || p.avatar_url || ''}
                          alt={p.jogador_nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-lg font-sport font-black text-yellow-400">
                          {p.jogador_nome.substring(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl sm:text-2xl font-sport font-black uppercase text-white truncate">
                        {p.jogador_nome}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-sport font-black uppercase px-2 py-0.5 rounded bg-yellow-400/20 text-yellow-300">
                          {p.pontuacao} PTS
                        </span>
                        <span className="text-[11px] text-[#9AA7B8]">Maior pontuação</span>
                      </div>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-[#9AA7B8] pt-2 border-t border-[#273244]/60">
                  Eleito melhor da rodada pelo índice oficial de pontuação de performance e equilíbrio.
                </p>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#9AA7B8]">
                Sem jogador qualificado para MVP neste evento.
              </div>
            )}
          </motion.div>

          {/* Card Pé de Rato */}
          <motion.div
            initial={{ opacity: 0, y: 15 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="rounded-2xl border-2 border-amber-600/40 bg-gradient-to-br from-[#1C2635] via-[#111722] to-amber-950/20 p-5 sm:p-6 shadow-xl relative overflow-hidden group"
          >
            <div className="absolute top-0 right-0 p-3 opacity-10 group-hover:opacity-20 transition-all">
              <Rat size={120} className="text-amber-500" />
            </div>

            <div className="flex items-center gap-2 mb-4">
              <span className="px-3 py-1 rounded-full text-[11px] font-sport font-black uppercase tracking-wider bg-amber-500/20 text-amber-400 border border-amber-500/40 flex items-center gap-1.5 shadow-md">
                <Rat size={14} /> PÉ DE RATO DO RACHÃO
              </span>
            </div>

            {destaques.peDeRato.length > 0 ? (
              <div className="space-y-3">
                {destaques.peDeRato.map((p) => (
                  <div key={p.id} className="flex items-center gap-4">
                    <div className="w-16 h-16 rounded-2xl bg-[#080B12] border-2 border-amber-500/40 overflow-hidden shrink-0 flex items-center justify-center shadow-lg shadow-amber-500/10">
                      {p.foto_url || p.avatar_url ? (
                        <img
                          src={p.foto_url || p.avatar_url || ''}
                          alt={p.jogador_nome}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <span className="text-lg font-sport font-black text-amber-400">
                          {p.jogador_nome.substring(0, 2).toUpperCase()}
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <h3 className="text-xl sm:text-2xl font-sport font-black uppercase text-white truncate">
                        {p.jogador_nome}
                      </h3>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs font-sport font-black uppercase px-2 py-0.5 rounded bg-amber-500/20 text-amber-300">
                          {p.pontuacao} PTS
                        </span>
                        <span className="text-[11px] text-[#9AA7B8]">Menor rendimento</span>
                      </div>
                    </div>
                  </div>
                ))}
                <p className="text-xs text-[#9AA7B8] pt-2 border-t border-[#273244]/60">
                  Menor pontuação do encontro esportivo. Faz parte da resenha, semana que vem tem volta!
                </p>
              </div>
            ) : (
              <div className="py-6 text-center text-xs text-[#9AA7B8]">
                Nenhum pé de rato registrado neste evento.
              </div>
            )}
          </motion.div>
        </div>

        {/* Cards Secundários: Artilheiro, Garçom, Zagueiro, Goleiro */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
          {/* Artilheiro */}
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg hover:border-[#FF087F]/40 transition-all">
            <div className="flex items-center justify-between mb-3 text-xs font-sport font-bold uppercase text-[#FF087F]">
              <span className="flex items-center gap-1.5">
                <Flame size={14} /> Artilheiro
              </span>
            </div>
            {destaques.artilheiro.length > 0 ? (
              destaques.artilheiro.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#080B12] border border-[#273244] overflow-hidden shrink-0 flex items-center justify-center">
                    {p.foto_url || p.avatar_url ? (
                      <img src={p.foto_url || p.avatar_url || ''} alt={p.jogador_nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-sport font-black text-white">{p.jogador_nome.substring(0, 2)}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-sport font-bold uppercase text-white block truncate text-sm">
                      {p.jogador_nome}
                    </span>
                    <span className="text-xs font-sport font-black text-[#FF087F]">
                      {p.pontuacao} {p.pontuacao === 1 ? 'GOL' : 'GOLS'}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#9AA7B8] py-2">Sem gols registrados</p>
            )}
          </div>

          {/* Garçom */}
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg hover:border-sky-400/40 transition-all">
            <div className="flex items-center justify-between mb-3 text-xs font-sport font-bold uppercase text-sky-400">
              <span className="flex items-center gap-1.5">
                <Sparkles size={14} /> Garçom
              </span>
            </div>
            {destaques.garcom.length > 0 ? (
              destaques.garcom.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#080B12] border border-[#273244] overflow-hidden shrink-0 flex items-center justify-center">
                    {p.foto_url || p.avatar_url ? (
                      <img src={p.foto_url || p.avatar_url || ''} alt={p.jogador_nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-sport font-black text-white">{p.jogador_nome.substring(0, 2)}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-sport font-bold uppercase text-white block truncate text-sm">
                      {p.jogador_nome}
                    </span>
                    <span className="text-xs font-sport font-black text-sky-400">
                      {p.pontuacao} {p.pontuacao === 1 ? 'ASSIST' : 'ASSISTS'}
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#9AA7B8] py-2">Sem assistências registradas</p>
            )}
          </div>

          {/* Melhor Zagueiro */}
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg hover:border-emerald-400/40 transition-all">
            <div className="flex items-center justify-between mb-3 text-xs font-sport font-bold uppercase text-emerald-400">
              <span className="flex items-center gap-1.5">
                <Shield size={14} /> Melhor Zagueiro
              </span>
            </div>
            {destaques.zagueiro.length > 0 ? (
              destaques.zagueiro.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#080B12] border border-[#273244] overflow-hidden shrink-0 flex items-center justify-center">
                    {p.foto_url || p.avatar_url ? (
                      <img src={p.foto_url || p.avatar_url || ''} alt={p.jogador_nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-sport font-black text-white">{p.jogador_nome.substring(0, 2)}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-sport font-bold uppercase text-white block truncate text-sm">
                      {p.jogador_nome}
                    </span>
                    <span className="text-xs font-sport font-black text-emerald-400">
                      {p.pontuacao} PTS
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#9AA7B8] py-2">Sem zagueiro premiado</p>
            )}
          </div>

          {/* Melhor Goleiro */}
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 shadow-lg hover:border-indigo-400/40 transition-all">
            <div className="flex items-center justify-between mb-3 text-xs font-sport font-bold uppercase text-indigo-400">
              <span className="flex items-center gap-1.5">
                <ShieldCheck size={14} /> Melhor Goleiro
              </span>
            </div>
            {destaques.goleiro.length > 0 ? (
              destaques.goleiro.map((p) => (
                <div key={p.id} className="flex items-center gap-3">
                  <div className="w-11 h-11 rounded-xl bg-[#080B12] border border-[#273244] overflow-hidden shrink-0 flex items-center justify-center">
                    {p.foto_url || p.avatar_url ? (
                      <img src={p.foto_url || p.avatar_url || ''} alt={p.jogador_nome} className="w-full h-full object-cover" />
                    ) : (
                      <span className="text-xs font-sport font-black text-white">{p.jogador_nome.substring(0, 2)}</span>
                    )}
                  </div>
                  <div className="min-w-0 flex-1">
                    <span className="font-sport font-bold uppercase text-white block truncate text-sm">
                      {p.jogador_nome}
                    </span>
                    <span className="text-xs font-sport font-black text-indigo-400">
                      {p.pontuacao} PTS
                    </span>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-xs text-[#9AA7B8] py-2">Sem goleiro premiado</p>
            )}
          </div>
        </div>
      </section>

      {/* 4. SEÇÃO DESEMPENHO DOS TIMES */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users size={18} className="text-[#A3FF12]" />
            <h2 className="text-xl sm:text-2xl font-sport font-black uppercase tracking-wider text-white">
              Desempenho dos Times
            </h2>
          </div>
          <span className="text-xs text-[#9AA7B8]">
            Gráficos oficiais de aproveitamento e composição histórica
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
          {timesCampanha.map((t) => (
            <motion.div
              key={t.numero}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl border border-[#273244] bg-[#111722] p-5 shadow-xl space-y-4"
            >
              {/* Header do Time */}
              <div className="flex items-center justify-between border-b border-[#273244] pb-3">
                <div className="flex items-center gap-3">
                  <div className="w-10 h-10 rounded-xl bg-[#1C2635] border border-[#273244] flex items-center justify-center p-1.5 shrink-0">
                    <img src={t.logo} alt={t.nome} className="w-full h-full object-contain" />
                  </div>
                  <div>
                    <h3 className="text-lg font-sport font-black uppercase text-white">
                      {t.nome}
                    </h3>
                    <span className="text-[11px] font-sport text-[#9AA7B8]">
                      {t.jogadores.length} atletas escalados
                    </span>
                  </div>
                </div>

                <div className="text-right">
                  <span className="text-lg font-sport font-black text-[#A3FF12]">
                    {t.pontos} PTS
                  </span>
                  <span className="block text-[10px] uppercase font-sport text-[#9AA7B8]">
                    {t.jogos} jogos
                  </span>
                </div>
              </div>

              {/* Corpo: Rosca + Resumo Estatístico */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                {/* Donut Chart */}
                <TeamDonutChart
                  vitorias={t.vitorias}
                  empates={t.empates}
                  derrotas={t.derrotas}
                  logoUrl={t.logo}
                  teamName={t.nome}
                />

                {/* Tabela de Números da Campanha */}
                <div className="grid grid-cols-4 gap-2 text-center bg-[#1C2635]/60 rounded-xl p-3 border border-[#273244]">
                  <div>
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">V</span>
                    <span className="text-base font-sport font-black text-[#A3FF12]">{t.vitorias}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">E</span>
                    <span className="text-base font-sport font-black text-[#EAB308]">{t.empates}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">D</span>
                    <span className="text-base font-sport font-black text-[#EF4444]">{t.derrotas}</span>
                  </div>
                  <div>
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">SG</span>
                    <span className={cn(
                      "text-base font-sport font-black",
                      t.saldo > 0 ? "text-[#A3FF12]" : t.saldo < 0 ? "text-[#EF4444]" : "text-white"
                    )}>
                      {t.saldo > 0 ? `+${t.saldo}` : t.saldo}
                    </span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-[#273244]/60">
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">Gols Pró</span>
                    <span className="text-xs font-sport font-bold text-white">{t.golsPro}</span>
                  </div>
                  <div className="col-span-2 pt-1 border-t border-[#273244]/60">
                    <span className="text-[10px] font-sport text-[#9AA7B8] block">Gols Contra</span>
                    <span className="text-xs font-sport font-bold text-white">{t.golsContra}</span>
                  </div>
                </div>
              </div>

              {/* Elenco Histórico do Time */}
              <div className="space-y-2 pt-2 border-t border-[#273244]">
                <span className="text-[10px] font-sport uppercase tracking-wider text-[#9AA7B8] block font-bold">
                  Composição Histórica do Time
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {t.jogadores.map((j) => (
                    <div
                      key={j.id}
                      className="flex items-center justify-between p-2 rounded-xl bg-[#1C2635] border border-[#273244] text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <div className="w-7 h-7 rounded-lg bg-[#080B12] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden">
                          {j.foto_url || j.avatar_url ? (
                            <img src={j.foto_url || j.avatar_url || ''} alt={j.nome} className="w-full h-full object-cover" />
                          ) : (
                            <span className="text-[10px] font-sport font-black text-white">{j.nome.substring(0, 2)}</span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <span className="font-sport font-bold uppercase text-white truncate block">
                            {j.nome}
                          </span>
                          <span className="text-[10px] text-[#9AA7B8]">
                            {j.posicao === 'goleiro' ? 'Goleiro' : j.joga_recuado ? 'Recuado' : 'Linha'}
                          </span>
                        </div>
                      </div>

                      <div className="flex items-center gap-1 shrink-0">
                        {j.is_craque && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-yellow-400/20 text-yellow-400 font-sport uppercase" title="Craque no sorteio">
                            👑
                          </span>
                        )}
                        {j.is_pe_de_rato && (
                          <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-400 font-sport uppercase" title="Pé de Rato no sorteio">
                            🦔
                          </span>
                        )}
                        <span className="px-1.5 py-0.5 rounded bg-[#080B12] border border-[#273244] text-[10px] font-sport font-bold text-[#A3FF12]">
                          OVR {j.overall_snapshot ?? j.nivel ?? 89}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </motion.div>
          ))}
        </div>
      </section>
    </div>
  );
};
