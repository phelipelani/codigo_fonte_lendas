// Arquivo: src/features/dashboard/routes/DashboardPage.tsx
// Dashboard HQ completo — Mobile, Tablet e Desktop com os 9 blocos de referência
import React from 'react';
import { motion } from 'framer-motion';
import { ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import icDashboard from '@/assets/icones/dashboard.webp';

import { useDashboardOverview } from '../api/useDashboardOverview';
import { DashboardSummaryKPIs } from '../components/DashboardSummaryKPIs';
import { CurrentCompetitionHero } from '../components/CurrentCompetitionHero';
import { RachaHighlightsHero } from '../components/RachaHighlightsHero';
import { RoundHighlightsSection } from '../components/RoundHighlightsSection';
import { LatestRoundMatches } from '../components/LatestRoundMatches';
import { RoundMomentsCard } from '../components/RoundMomentsCard';
import { TrendsCard } from '../components/TrendsCard';
import { TopPlayersCard } from '../components/TopPlayersCard';
import { FutLendasHistoryCard } from '../components/FutLendasHistoryCard';
import { ActiveCampCard } from '../components/ActiveCampCard';
import { ResultsDistributionCard } from '../components/ResultsDistributionCard';
import { RecentActivitiesCard } from '../components/RecentActivitiesCard';
import { DashboardGoalsChart } from '../components/DashboardGoalsChart';
import { RankingTimesCard } from '../components/RankingTimesCard';
import { Skeleton } from '@/components/ui/Skeleton';

export function DashboardPage() {
  const { data, isLoading, isError } = useDashboardOverview();

  if (isLoading) {
    return (
      <div className="min-h-screen space-y-6 pb-20">
        <Skeleton className="h-16 w-64 rounded-xl" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
          <Skeleton className="h-28 rounded-2xl" />
        </div>
        <Skeleton className="h-40 w-full rounded-2xl" />
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-6">
          <Skeleton className="h-80 md:col-span-1 lg:col-span-5 rounded-2xl" />
          <Skeleton className="h-80 md:col-span-1 lg:col-span-7 rounded-2xl" />
        </div>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-[50vh] flex flex-col items-center justify-center text-center p-6">
        <h2 className="text-xl font-sport font-black uppercase text-white mb-2">
          Erro ao carregar o Dashboard
        </h2>
        <p className="text-sm font-sans text-[#9AA7B8] mb-4">
          Não foi possível sincronizar os dados do servidor.
        </p>
        <button
          onClick={() => window.location.reload()}
          className="px-5 py-2.5 rounded-xl bg-brandPink text-white font-sport font-bold text-xs uppercase tracking-wider hover:bg-brandPink/90 transition-all shadow-lg"
        >
          Tentar Novamente
        </button>
      </div>
    );
  }

  return (
    <div className="min-h-screen space-y-5 sm:space-y-6 pb-28 md:pb-20 lg:pb-16 text-[#F4F6FA] overflow-x-hidden">
      {/* ── 1. CABEÇALHO HQ ─────────────────────────────────────────────────── */}
      <motion.header
        initial={{ opacity: 0, y: -10 }}
        animate={{ opacity: 1, y: 0 }}
        className="flex items-center justify-between gap-3 pt-1"
      >
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="h-2 w-2 rounded-full bg-[#FF087F] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-[0.2em] text-[#FF087F]">
              FutLendas HQ
            </span>
          </div>
          <h1 className="flex items-center gap-2.5 sm:gap-3.5">
            <img
              src={icDashboard}
              alt=""
              className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow-md shrink-0 object-contain"
            />
            <span className="font-sport text-3xl sm:text-4xl md:text-[42px] font-black uppercase tracking-wide text-textPrimary leading-none">
              Dashboard
            </span>
          </h1>
          <p className="font-sans text-xs sm:text-sm text-brandMuted mt-1.5 hidden sm:block">
            Centro de comando oficial do campeonato e estatísticas
          </p>
        </div>

        <Link to="/partidas" className="shrink-0">
          <motion.button
            whileTap={{ scale: 0.95 }}
            className="flex items-center gap-1.5 rounded-xl border border-brandBorder bg-surfaceElevated px-3.5 py-2 sm:px-4 sm:py-2.5 text-xs font-sport font-bold uppercase tracking-wider text-textPrimary hover:border-brandPink/40 hover:bg-surfaceHover transition-all shadow-sm"
          >
            Histórico <ArrowRight size={14} className="text-brandPink" />
          </motion.button>
        </Link>
      </motion.header>

      {/* ── 2. QUATRO INDICADORES (KPIs) ────────────────────────────────────── */}
      <DashboardSummaryKPIs totais={data.totais} />

      {/* ── 3. PAINEL CONDICIONAL: CAMPEONATO ATIVO OU DESTAQUES DO RACHA ──── */}
      {data.campeonato_atual ? (
        <CurrentCompetitionHero camp={data.campeonato_atual} />
      ) : (
        <RachaHighlightsHero
          destaques={data.destaques_racha}
          ultimoCampeonato={data.ultimo_campeonato}
        />
      )}

      {/* ── MOBILE LAYOUT (< 768px, Empilhado com proteção da barra inferior) ─ */}
      <div className="flex flex-col gap-5 md:hidden">
        {/* Última Rodada */}
        <LatestRoundMatches ultimaRodada={data.ultima_rodada} />

        {/* Destaques da Rodada */}
        <RoundHighlightsSection destaques={data.destaques} />

        {/* Classificação da Temporada */}
        <ActiveCampCard camp={data.campeonato_atual} />

        {/* Distribuição de Resultados */}
        <ResultsDistributionCard
          partidas={data.ultima_rodada?.partidas}
          totalPartidas={data.totais?.total_partidas}
        />

        {/* Evolução de Gols */}
        <DashboardGoalsChart />

        {/* Atividades Recentes */}
        <RecentActivitiesCard
          ultimaRodada={data.ultima_rodada}
          destaques={data.destaques}
          momentos={data.momentos}
        />

        {/* Momentos da Rodada */}
        <RoundMomentsCard momentos={data.momentos} destaques={data.destaques} />

        {/* Top 5 Jogadores */}
        <TopPlayersCard jogadores={data.top_jogadores} />

        {/* Tendências */}
        <TrendsCard tendencias={data.tendencias} />

        {/* Ranking de Campeões */}
        <div className="pt-2">
          <RankingTimesCard campeoes={data.campeoes} />
        </div>

        {/* História do FutLendas */}
        <FutLendasHistoryCard historia={data.historia} />
      </div>

      {/* ── TABLET LAYOUT (768px – 1023px, Grid Balanceado de 2 Colunas) ──────── */}
      <div className="hidden md:grid md:grid-cols-2 lg:hidden gap-5 items-start">
        {/* Linha 1 Tablet: Última Rodada (Col 1) + Destaques da Rodada (Col 2) */}
        <div className="col-span-1 h-full">
          <LatestRoundMatches ultimaRodada={data.ultima_rodada} />
        </div>
        <div className="col-span-1 h-full">
          <RoundHighlightsSection destaques={data.destaques} />
        </div>

        {/* Linha 2 Tablet: Classificação (Col 1) + Distribuição de Resultados (Col 2) */}
        <div className="col-span-1 h-full">
          <ActiveCampCard camp={data.campeonato_atual} />
        </div>
        <div className="col-span-1 h-full">
          <ResultsDistributionCard
            partidas={data.ultima_rodada?.partidas}
            totalPartidas={data.totais?.total_partidas}
          />
        </div>

        {/* Linha 3 Tablet: Evolução de Gols (Col 1) + Atividades Recentes (Col 2) */}
        <div className="col-span-1 h-full">
          <DashboardGoalsChart />
        </div>
        <div className="col-span-1 h-full">
          <RecentActivitiesCard
            ultimaRodada={data.ultima_rodada}
            destaques={data.destaques}
            momentos={data.momentos}
          />
        </div>

        {/* Linha 4 Tablet: Momentos (Col-span-2) */}
        <div className="col-span-2 h-full">
          <RoundMomentsCard momentos={data.momentos} destaques={data.destaques} />
        </div>

        {/* Linha 5 Tablet: Top 5 Jogadores (Col 1) + Movimentações da Rodada (Col 2) */}
        <div className="col-span-1 h-full">
          <TopPlayersCard jogadores={data.top_jogadores} />
        </div>
        <div className="col-span-1 h-full">
          <TrendsCard tendencias={data.tendencias} />
        </div>

        {/* Linha 6 Tablet: Ranking de Times (Protagonista - 2 Colunas) */}
        <div className="col-span-2">
          <RankingTimesCard campeoes={data.campeoes} />
        </div>

        {/* Linha 7 Tablet: História do FutLendas (2 Colunas) */}
        <div className="col-span-2">
          <FutLendasHistoryCard historia={data.historia} />
        </div>
      </div>

      {/* ── DESKTOP LAYOUT (>= 1024px, Centro de Comando 12 Colunas) ──────────── */}
      <div className="hidden lg:flex flex-col gap-6">
        {/* Linha 3: Última Rodada (5 colunas) + Destaques da Rodada (7 colunas) */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-5">
            <LatestRoundMatches ultimaRodada={data.ultima_rodada} />
          </div>
          <div className="col-span-7">
            <RoundHighlightsSection destaques={data.destaques} />
          </div>
        </div>

        {/* Linha 4: Classificação da Temporada (5 cols) + Evolução de Gols (4 cols) + Distribuição (3 cols) */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-5">
            <ActiveCampCard camp={data.campeonato_atual} />
          </div>
          <div className="col-span-4">
            <DashboardGoalsChart />
          </div>
          <div className="col-span-3">
            <ResultsDistributionCard
              partidas={data.ultima_rodada?.partidas}
              totalPartidas={data.totais?.total_partidas}
            />
          </div>
        </div>

        {/* Linha 5: Atividades Recentes (4 cols) + Momentos da Rodada (4 cols) + Top 5 Jogadores (4 cols) */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-4">
            <RecentActivitiesCard
              ultimaRodada={data.ultima_rodada}
              destaques={data.destaques}
              momentos={data.momentos}
            />
          </div>
          <div className="col-span-4">
            <RoundMomentsCard momentos={data.momentos} destaques={data.destaques} />
          </div>
          <div className="col-span-4">
            <TopPlayersCard jogadores={data.top_jogadores} />
          </div>
        </div>

        {/* Linha 6: Movimentações da Rodada (3 cols) + Ranking de Times (6 cols) + História do FutLendas (3 cols) */}
        <div className="grid grid-cols-12 gap-6 items-stretch">
          <div className="col-span-3 h-full">
            <TrendsCard tendencias={data.tendencias} />
          </div>
          <div className="col-span-6 h-full">
            <RankingTimesCard campeoes={data.campeoes} />
          </div>
          <div className="col-span-3 h-full">
            <FutLendasHistoryCard historia={data.historia} />
          </div>
        </div>
      </div>
    </div>
  );
}

export default DashboardPage;
