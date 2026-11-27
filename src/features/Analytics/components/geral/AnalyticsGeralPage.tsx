// Arquivo: src/features/Analytics/components/geral/AnalyticsGeralPage.tsx
// Aba Geral do Módulo DESEMPENHO — 9 Seções Oficiais Padronizadas
import React, { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import {
  Loader2,
  AlertTriangle,
  Activity,
  Crown,
  Goal,
  Shield,
  Trophy,
  Zap,
  Users,
  Swords,
} from 'lucide-react';
import api from '@/api';

// Componentes compartilhados
import { DesempenhoSectionHeader } from '../shared/DesempenhoSectionHeader';
import { ScoringLegendModal } from '../shared/ScoringLegendModal';

// Seções e Cards da Aba Geral
import { OverviewCards } from './OverviewCards';
import { AnalyticsFilters } from './AnalyticsFilters';
import { GeneralLeaderboard } from './GeneralLeaderboard';
import { GoalsEvolutionChart } from './GoalsEvolutionChart';
import { TopScorersCard } from './TopScorersCard';
import { TopAssistsCard } from './TopAssistsCard';
import { DefendersCleanSheetsCard } from './DefendersCleanSheetsCard';
import { GoalkeepersCleanSheetsCard } from './GoalkeepersCleanSheetsCard';
import { CardsRankingCard } from './CardsRankingCard';
import { IndividualAwardsCard } from './IndividualAwardsCard';
import { EfficiencyAndRecordsCard } from './EfficiencyAndRecordsCard';
import { ChampionDuosTable } from './ChampionDuosTable';
import { HistoricalMatchesRecords } from './HistoricalMatchesRecords';
import { LeaguesRanking } from './LeaguesRanking';
import { CupsHistory } from './CupsHistory';
import { CompetitionHistory } from './CompetitionHistory';

export function AnalyticsGeralPage() {
  const [filterTitulos, setFilterTitulos] = useState<boolean>(true); // true = Com títulos
  const [filterPosicao, setFilterPosicao] = useState<'todos' | 'linha' | 'goleiro'>('linha'); // Padrão: linha

  const { data, isLoading, isError } = useQuery({
    queryKey: ['analytics', 'geral'],
    queryFn: async () => {
      const response = await api.get('/analytics/geral');
      return response.data;
    },
    retry: 1,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center py-24 gap-3">
        <Loader2 className="h-9 w-9 animate-spin text-[#FF087F]" />
        <span className="font-sport font-bold text-xs uppercase tracking-wider text-[#9AA7B8]">
          Carregando estatísticas de desempenho...
        </span>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="p-8 text-center rounded-2xl border border-red-500/30 bg-[#111722]/90 backdrop-blur-md my-6"
      >
        <AlertTriangle className="mx-auto mb-3 h-10 w-10 text-red-400" />
        <p className="text-white font-sport font-bold text-lg uppercase tracking-wider">
          Não foi possível carregar os dados de desempenho
        </p>
        <p className="text-[#9AA7B8] font-sans text-xs mt-1">
          Verifique a conexão ou tente novamente em instantes.
        </p>
      </motion.div>
    );
  }

  return (
    <div className="space-y-8 sm:space-y-10 pb-16">
      {/* ── SEÇÃO 01 — VISÃO PANORÂMICA ────────────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="01"
          titulo="Visão Panorâmica"
          subtitulo="Estatísticas consolidadas de todas as competições e partidas"
          icone={<Activity size={16} />}
          acoes={<ScoringLegendModal />}
        />
        <OverviewCards totais={data.totais} />
      </section>

      {/* ── SEÇÃO 02 — CLASSIFICAÇÃO GERAL ─────────────────────────────────── */}
      <section className="space-y-4">
        <DesempenhoSectionHeader
          numero="02"
          titulo="Classificação Geral"
          subtitulo="Tabela oficial de pontuação e ranking de atletas da temporada e histórico"
          icone={<Crown size={16} />}
        />

        {/* Filtros Padronizados */}
        <AnalyticsFilters
          comTitulos={filterTitulos}
          onChangeComTitulos={setFilterTitulos}
          posicao={filterPosicao}
          onChangePosicao={setFilterPosicao}
        />

        {/* Tabela de Classificação */}
        <GeneralLeaderboard
          data={data.rankingPontuacao || []}
          comTitulos={filterTitulos}
          posicao={filterPosicao}
        />
      </section>

      {/* ── SEÇÃO 03 — DESEMPENHO OFENSIVO ─────────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="03"
          titulo="Desempenho Ofensivo"
          subtitulo="Volume de gols, artilharia e principais garçons em campo"
          icone={<Goal size={16} />}
        />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6 items-stretch">
          <div className="lg:col-span-1 h-full">
            <GoalsEvolutionChart evolucao={data.evolucao || []} />
          </div>
          <div className="lg:col-span-1 h-full">
            <TopScorersCard artilheiros={data.rankings?.artilheiros || []} />
          </div>
          <div className="lg:col-span-1 h-full">
            <TopAssistsCard garcons={data.rankings?.garcons || []} />
          </div>
        </div>
      </section>

      {/* ── SEÇÃO 04 — DEFESA E DISCIPLINA ─────────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="04"
          titulo="Defesa e Disciplina"
          subtitulo="Clean sheets de zagueiros e goleiros e cartões disciplinares"
          icone={<Shield size={16} />}
        />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 sm:gap-6 items-stretch">
          <DefendersCleanSheetsCard zagueiros={data.rankings?.zagueiros || []} />
          <GoalkeepersCleanSheetsCard goleiros={data.rankings?.goleiros || []} />
          <CardsRankingCard cartoes={data.cartoes || []} />
        </div>
      </section>

      {/* ── SEÇÃO 05 — PREMIAÇÕES INDIVIDUAIS ──────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="05"
          titulo="Premiações Individuais"
          subtitulo="Reconhecimento das lendas e destaques de rodadas"
          icone={<Trophy size={16} />}
        />
        <IndividualAwardsCard
          premios={data.premios || { mvps: [], pe_de_rato: [] }}
          destaqueRodada={data.destaqueRodada}
          peDeRatoRodada={data.peDeRatoRodada}
        />
      </section>

      {/* ── SEÇÃO 06 — EFICIÊNCIA E RECORDES ───────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="06"
          titulo="Eficiência e Recordes"
          subtitulo="Médias esportivas, aproveitamento e muralhas defensivas"
          icone={<Zap size={16} />}
        />
        <EfficiencyAndRecordsCard
          mediaGols={data.rankings?.mediaGols || []}
          zagueiros={data.rankings?.zagueiros || []}
          goleiros={data.rankings?.goleiros || []}
        />
      </section>

      {/* ── SEÇÃO 07 — DUPLAS E SINERGIA ───────────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="07"
          titulo="Duplas e Sinergia"
          subtitulo="Parcerias históricas e duplas mais vencedoras"
          icone={<Users size={16} />}
        />
        <ChampionDuosTable
          duplas={data.championDuos || []}
          melhorDupla={data.melhorDupla}
        />
      </section>

      {/* ── SEÇÃO 08 — PARTIDAS HISTÓRICAS ─────────────────────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="08"
          titulo="Partidas Históricas"
          subtitulo="Confrontos memoráveis e recordes absolutos de jogos"
          icone={<Swords size={16} />}
        />
        <HistoricalMatchesRecords recordes={data.recordes} />
      </section>

      {/* ── SEÇÃO 09 — DINASTIAS E HISTÓRICO DE COMPETIÇÕES ────────────────── */}
      <section>
        <DesempenhoSectionHeader
          numero="09"
          titulo="Dinastias e Histórico de Competições"
          subtitulo="Quadro de honra de equipes, copas e ligas realizadas"
          icone={<Trophy size={16} />}
        />
        <div className="grid grid-cols-1 xl:grid-cols-[1fr_340px] gap-4 sm:gap-6 items-start">
          <div className="flex flex-col gap-4 sm:gap-6">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 sm:gap-6 items-stretch">
              <LeaguesRanking campeoes={data.campeoes || []} />
              <CupsHistory copas={data.copas || []} />
            </div>
          </div>
          <CompetitionHistory historico={data.historico || []} />
        </div>
      </section>
    </div>
  );
}

export default AnalyticsGeralPage;
