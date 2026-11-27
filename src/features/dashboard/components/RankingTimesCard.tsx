// Arquivo: src/features/dashboard/components/RankingTimesCard.tsx
// Componente protagonista do bloco inferior do Dashboard (6 colunas)
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Trophy, ChevronRight, Award, Flame, Shield, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';
import { cn, formatDateYear } from '@/lib/utils';

// Assets oficiais de times para fallback
import logoAmarelo from '@/assets/times/Logo_FL-Amarelo.png';
import logoAzul from '@/assets/times/Logo_FL-Azul.png';
import logoBranco from '@/assets/times/Logo_FL-Branco.png';
import logoLaranja from '@/assets/times/Logo_FL-Laranja.png';
import logoPreto from '@/assets/times/Logo_FL-Preto.png';
import logoRosa from '@/assets/times/Logo_FL-Rosa.png';
import logoVerde from '@/assets/times/Logo_FL-Verde.png';
import logoVermelho from '@/assets/times/Logo_FL-Vermelho.png';

export function resolveTeamLogo(name: string, url?: string | null): string {
  if (url && url.trim().length > 0) return url;
  const n = (name || '').toLowerCase();
  if (n.includes('amarel')) return logoAmarelo;
  if (n.includes('azul')) return logoAzul;
  if (n.includes('branc')) return logoBranco;
  if (n.includes('laranj')) return logoLaranja;
  if (n.includes('pret')) return logoPreto;
  if (n.includes('rosa')) return logoRosa;
  if (n.includes('verd')) return logoVerde;
  if (n.includes('vermelh')) return logoVermelho;
  return logoAmarelo;
}

interface Conquista {
  nome: string;
  data: string;
}

export interface CampeaoTime {
  id: number;
  nome: string;
  escudo_url?: string | null;
  formato: string;
  titulos: number;
  conquistas: Conquista[];
}

interface RankingTimesCardProps {
  campeoes?: CampeaoTime[];
  className?: string;
}

type ModoRanking = 'titulos' | 'corridos' | 'copas';

const themeColors = {
  1: {
    border: 'border-[#D4A72C]/60',
    bg: 'bg-gradient-to-b from-[#8A6415]/25 via-[#1C2635]/80 to-[#111722]',
    glow: 'shadow-[0_0_25px_rgba(255,201,64,0.18)]',
    badgeBg: 'bg-gradient-to-b from-[#FFF1A8] to-[#D4A72C]',
    badgeText: 'text-[#8A6415]',
    titleText: 'text-[#FFD86A]',
    accentColor: '#FFD86A',
    trophyIcon: 'text-[#D4A72C]',
  },
  2: {
    border: 'border-[#AEB7C2]/60',
    bg: 'bg-gradient-to-b from-[#68737F]/25 via-[#1C2635]/80 to-[#111722]',
    glow: 'shadow-[0_0_20px_rgba(190,200,210,0.12)]',
    badgeBg: 'bg-gradient-to-b from-[#E2E7EC] to-[#AEB7C2]',
    badgeText: 'text-[#4A5568]',
    titleText: 'text-[#E2E7EC]',
    accentColor: '#E2E7EC',
    trophyIcon: 'text-[#AEB7C2]',
  },
  3: {
    border: 'border-[#D39A62]/50',
    bg: 'bg-gradient-to-b from-[#704326]/25 via-[#1C2635]/80 to-[#111722]',
    glow: 'shadow-[0_0_20px_rgba(180,112,61,0.12)]',
    badgeBg: 'bg-gradient-to-b from-[#D39A62] to-[#A96F3D]',
    badgeText: 'text-[#3E1F0A]',
    titleText: 'text-[#D39A62]',
    accentColor: '#D39A62',
    trophyIcon: 'text-[#A96F3D]',
  },
};

export const RankingTimesCard: React.FC<RankingTimesCardProps> = ({ campeoes = [], className }) => {
  const [modo, setModo] = useState<ModoRanking>('titulos');

  // Buscar dados reais da última Liga / Pontos Corridos
  const { data: ligaInfo } = useQuery({
    queryKey: ['pontos-corridos-tabela-dashboard'],
    queryFn: async () => {
      try {
        const resCamps = await api.get('/campeonatos');
        const camps = Array.isArray(resCamps.data) ? resCamps.data : [];
        const liga =
          camps.find(
            (c: any) =>
              (c.formato === 'liga' || c.formato === 'pontos_corridos') &&
              c.status === 'finalizado'
          ) || camps.find((c: any) => c.formato === 'liga');
        if (liga?.id) {
          const resTab = await api.get(`/campeonatos/${liga.id}/classificacao`);
          if (Array.isArray(resTab.data) && resTab.data.length > 0) {
            return { ligaNome: liga.nome, tabela: resTab.data };
          }
        }
      } catch (err) {
        // Fallback gracioso
      }
      return null;
    },
    staleTime: 1000 * 60 * 5,
  });

  // 1. Dados para MODO TITULOS (Todos os formatos consolidados)
  const timesTitulosConsolidados = React.useMemo(() => {
    const map = new Map<number, CampeaoTime>();
    campeoes.forEach((c) => {
      if (!map.has(c.id)) {
        map.set(c.id, {
          ...c,
          conquistas: [...(c.conquistas || [])],
        });
      } else {
        const existing = map.get(c.id)!;
        existing.titulos += c.titulos;
        existing.conquistas = [...existing.conquistas, ...(c.conquistas || [])];
      }
    });
    return Array.from(map.values()).sort((a, b) => b.titulos - a.titulos);
  }, [campeoes]);

  // 2. Dados para MODO COPAS
  const copasCampeoes = React.useMemo(() => {
    return campeoes
      .filter((c) => {
        const f = (c.formato || '').toLowerCase().replace('-', '_');
        return f === 'mata_mata' || f === 'copa';
      })
      .sort((a, b) => b.titulos - a.titulos);
  }, [campeoes]);

  // 3. Dados para MODO PONTOS CORRIDOS (Tabela real da liga)
  const tabelaPontosCorridos = ligaInfo?.tabela || [];

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-6 shadow-xl flex flex-col justify-between h-full relative overflow-hidden transition-all',
        className
      )}
    >
      {/* Background sutil */}
      <div className="absolute inset-0 bg-gradient-to-br from-white/[0.02] to-transparent pointer-events-none" />

      <div>
        {/* Cabeçalho Oficial: Título em Linha Única + Seletor de 3 Modos */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6 pb-4 border-b border-[#273244]/60 relative z-10">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[#FFD86A] shrink-0">
              <Trophy size={20} />
            </div>
            <div className="min-w-0">
              <h3 className="font-sport font-black text-white text-base sm:text-xl uppercase tracking-wider whitespace-nowrap leading-none">
                Ranking de Times
              </h3>
              <p className="font-sans text-[11px] text-[#9AA7B8] uppercase tracking-wider mt-1">
                {modo === 'titulos'
                  ? 'Quadro geral de campeões'
                  : modo === 'corridos'
                  ? `Pontos Corridos • ${ligaInfo?.ligaNome || 'Liga Oficial'}`
                  : 'Histórico de campeões em copas'}
              </p>
            </div>
          </div>

          {/* Seletor dos Três Modos: Rosa FutLendas (#FF087F) no ativo */}
          <div className="inline-flex items-center p-1 rounded-xl bg-[#080B12] border border-[#273244] shrink-0 self-start md:self-auto shadow-inner">
            <button
              type="button"
              onClick={() => setModo('titulos')}
              className={cn(
                'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                modo === 'titulos'
                  ? 'bg-[#FF087F] text-white shadow-md'
                  : 'text-[#9AA7B8] hover:text-white'
              )}
            >
              Campeões / Títulos
            </button>
            <button
              type="button"
              onClick={() => setModo('corridos')}
              className={cn(
                'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                modo === 'corridos'
                  ? 'bg-[#FF087F] text-white shadow-md'
                  : 'text-[#9AA7B8] hover:text-white'
              )}
            >
              Pontos Corridos
            </button>
            <button
              type="button"
              onClick={() => setModo('copas')}
              className={cn(
                'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                modo === 'copas'
                  ? 'bg-[#FF087F] text-white shadow-md'
                  : 'text-[#9AA7B8] hover:text-white'
              )}
            >
              Copas
            </button>
          </div>
        </div>

        {/* ── CONTEÚDO CONFORME O MODO ATIVO ── */}
        <div className="relative z-10 w-full min-h-[260px]">
          {/* MODO 1: CAMPEÕES / TÍTULOS */}
          {modo === 'titulos' && (
            <ModoCampeoesTitulos times={timesTitulosConsolidados} />
          )}

          {/* MODO 2: PONTOS CORRIDOS */}
          {modo === 'corridos' && (
            <ModoPontosCorridos
              tabela={tabelaPontosCorridos}
              ligaNome={ligaInfo?.ligaNome}
            />
          )}

          {/* MODO 3: COPAS */}
          {modo === 'copas' && <ModoCopas times={copasCampeoes} />}
        </div>
      </div>

      {/* Rodapé Oficial: Acesso à Classificação Completa */}
      <div className="pt-3 mt-5 border-t border-[#273244]/60 flex items-center justify-between text-xs font-sport relative z-10">
        <span className="font-sans text-[11px] text-[#9AA7B8]">
          Dados oficiais consolidados
        </span>
        <Link
          to="/times"
          className="font-bold text-[#FF087F] hover:text-[#FF087F]/80 uppercase tracking-wider flex items-center gap-1 group transition-colors"
        >
          <span>Ver classificação completa de times</span>
          <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
};

// ── SUBCOMPONENTE 1: MODO CAMPEÕES / TÍTULOS ─────────────────────────────────
function ModoCampeoesTitulos({ times }: { times: CampeaoTime[] }) {
  if (times.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Trophy size={40} className="text-white/10 mb-3" />
        <p className="text-sm font-sport font-bold uppercase text-[#9AA7B8]">
          Nenhum campeão registrado
        </p>
      </div>
    );
  }

  const top3 = times.slice(0, 3);
  const restantes = times.slice(3);

  // Ordem visual do pódio no Desktop: 2º (esq) - 1º (centro) - 3º (dir)
  const podiumDesktop = [
    { pos: 2 as const, team: top3[1] },
    { pos: 1 as const, team: top3[0] },
    { pos: 3 as const, team: top3[2] },
  ].filter((p) => Boolean(p.team));

  return (
    <div className="space-y-4">
      {/* Pódio Visual dos 3 Primeiros Times */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-3">
        {podiumDesktop.map(({ pos, team }) => {
          const theme = themeColors[pos];
          const isFirst = pos === 1;
          const logoSrc = resolveTeamLogo(team.nome, team.escudo_url);

          return (
            <motion.div
              key={`podium-titulos-${team.id}`}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * pos }}
              className={cn(
                'relative flex flex-col items-center rounded-2xl border p-3.5 transition-all text-center',
                theme.border,
                theme.bg,
                theme.glow,
                isFirst ? 'sm:-translate-y-2 z-10' : 'z-0'
              )}
            >
              {/* Badge Posição */}
              <div
                className={cn(
                  'absolute -top-3 flex items-center justify-center font-sport font-black shadow-md rounded-lg',
                  theme.badgeBg,
                  theme.badgeText,
                  isFirst ? 'w-8 h-8 text-sm' : 'w-7 h-7 text-xs'
                )}
              >
                {pos}º
              </div>

              {/* Escudo Oficial do Time (Sem substitutos genéricos) */}
              <div
                className={cn(
                  'relative rounded-2xl overflow-hidden bg-[#080B12]/80 border-2 p-2 flex items-center justify-center mt-2 mb-2.5 shadow-inner',
                  theme.border,
                  isFirst ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16'
                )}
              >
                <img
                  src={logoSrc}
                  alt={team.nome}
                  className="w-full h-full object-contain drop-shadow"
                />
              </div>

              {/* Nome do Time */}
              <h4 className="font-sport font-black text-[#F4F6FA] text-sm uppercase tracking-wide truncate w-full px-1">
                {team.nome}
              </h4>

              {/* Títulos */}
              <div className="flex items-center justify-center gap-1 mt-1">
                <Trophy size={13} className={theme.trophyIcon} />
                <span className={cn('font-sport font-black text-sm sm:text-base', theme.titleText)}>
                  {team.titulos}
                </span>
                <span className="font-sport text-[10px] font-bold text-[#9AA7B8] uppercase tracking-wider">
                  {team.titulos === 1 ? 'Título' : 'Títulos'}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Classificação Compacta dos Times Seguintes (4º em diante) */}
      {restantes.length > 0 && (
        <div className="pt-2">
          <div className="rounded-xl border border-[#273244] bg-[#080B12]/60 overflow-hidden divide-y divide-[#273244]/60">
            {restantes.map((team, idx) => {
              const posReal = idx + 4;
              const logoSrc = resolveTeamLogo(team.nome, team.escudo_url);
              return (
                <div
                  key={`restante-${team.id}`}
                  className="flex items-center justify-between px-3 py-2 hover:bg-[#1C2635]/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-sport text-xs font-bold text-[#9AA7B8] w-5 text-center">
                      {posReal}º
                    </span>
                    <img
                      src={logoSrc}
                      alt={team.nome}
                      className="w-6 h-6 rounded-md object-contain shrink-0 bg-[#080B12] p-0.5 border border-[#273244]"
                    />
                    <span className="font-sport text-xs font-bold uppercase text-[#F4F6FA] truncate">
                      {team.nome}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Trophy size={12} className="text-[#E5B842]" />
                    <span className="font-sport text-xs font-black text-[#FFD86A]">
                      {team.titulos}
                    </span>
                    <span className="font-sport text-[10px] text-[#9AA7B8] uppercase">
                      {team.titulos === 1 ? 'Tít' : 'Títs'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── SUBCOMPONENTE 2: MODO PONTOS CORRIDOS ────────────────────────────────────
// Regras reais da liga: Pontos (PTS), Jogos (J), Vitórias (V), Saldo de Gols (SG)
function ModoPontosCorridos({
  tabela,
  ligaNome,
}: {
  tabela: any[];
  ligaNome?: string;
}) {
  if (tabela.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Shield size={40} className="text-white/10 mb-3" />
        <h4 className="text-sm font-sport font-bold uppercase text-[#9AA7B8]">
          Sem classificação de pontos corridos disponível
        </h4>
        <p className="text-xs font-sans text-[#9AA7B8]/70 mt-1">
          A classificação oficial será atualizada conforme as partidas forem finalizadas.
        </p>
      </div>
    );
  }

  const top3 = tabela.slice(0, 3);
  const restantes = tabela.slice(3);

  const podiumDesktop = [
    { pos: 2 as const, team: top3[1] },
    { pos: 1 as const, team: top3[0] },
    { pos: 3 as const, team: top3[2] },
  ].filter((p) => Boolean(p.team));

  return (
    <div className="space-y-4">
      {/* Pódio Visual com Pontos Reais e Desempenho */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-3">
        {podiumDesktop.map(({ pos, team }) => {
          const theme = themeColors[pos];
          const isFirst = pos === 1;
          const logoSrc = resolveTeamLogo(team.nome, team.logo_url);

          return (
            <motion.div
              key={`podium-pc-${team.time_id || team.id}`}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * pos }}
              className={cn(
                'relative flex flex-col items-center rounded-2xl border p-3.5 transition-all text-center',
                theme.border,
                theme.bg,
                theme.glow,
                isFirst ? 'sm:-translate-y-2 z-10' : 'z-0'
              )}
            >
              {/* Badge Posição */}
              <div
                className={cn(
                  'absolute -top-3 flex items-center justify-center font-sport font-black shadow-md rounded-lg',
                  theme.badgeBg,
                  theme.badgeText,
                  isFirst ? 'w-8 h-8 text-sm' : 'w-7 h-7 text-xs'
                )}
              >
                {pos}º
              </div>

              {/* Escudo Oficial */}
              <div
                className={cn(
                  'relative rounded-2xl overflow-hidden bg-[#080B12]/80 border-2 p-2 flex items-center justify-center mt-2 mb-2.5 shadow-inner',
                  theme.border,
                  isFirst ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16'
                )}
              >
                <img
                  src={logoSrc}
                  alt={team.nome}
                  className="w-full h-full object-contain drop-shadow"
                />
              </div>

              {/* Nome do Time */}
              <h4 className="font-sport font-black text-[#F4F6FA] text-sm uppercase tracking-wide truncate w-full px-1">
                {team.nome}
              </h4>

              {/* Pontuação Real (PTS) */}
              <div className="flex items-center justify-center gap-1 mt-1">
                <span className={cn('font-sport font-black text-base sm:text-lg tabular-nums', theme.titleText)}>
                  {team.pontos}
                </span>
                <span className="font-sport text-xs font-bold text-[#9AA7B8] uppercase">
                  PTS
                </span>
              </div>

              {/* Detalhes de Desempenho: Jogos, Vitórias, SG */}
              <div className="flex items-center justify-center gap-2 mt-1 text-[10px] font-sport text-[#9AA7B8]">
                <span>{team.jogos}J</span>
                <span>•</span>
                <span className="text-[#A3FF12] font-bold">{team.vitorias}V</span>
                <span>•</span>
                <span className={Number(team.saldo_gols) >= 0 ? 'text-[#38BDF8]' : 'text-[#EF4444]'}>
                  SG {Number(team.saldo_gols) > 0 ? `+${team.saldo_gols}` : team.saldo_gols}
                </span>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Classificação Compacta dos Times Restantes da Liga */}
      {restantes.length > 0 && (
        <div className="pt-2">
          <div className="rounded-xl border border-[#273244] bg-[#080B12]/60 overflow-hidden divide-y divide-[#273244]/60">
            {restantes.map((team, idx) => {
              const posReal = idx + 4;
              const logoSrc = resolveTeamLogo(team.nome, team.logo_url);
              return (
                <div
                  key={`restante-pc-${team.time_id || team.id}`}
                  className="grid grid-cols-[2rem_1fr_3rem_2.5rem_2.5rem] items-center px-3 py-2 text-xs font-sport hover:bg-[#1C2635]/40 transition-colors"
                >
                  <span className="font-bold text-[#9AA7B8] text-center">
                    {posReal}º
                  </span>
                  <div className="flex items-center gap-2 min-w-0">
                    <img
                      src={logoSrc}
                      alt={team.nome}
                      className="w-5 h-5 rounded-md object-contain shrink-0 bg-[#080B12] p-0.5 border border-[#273244]"
                    />
                    <span className="font-bold uppercase text-[#F4F6FA] truncate">
                      {team.nome}
                    </span>
                  </div>
                  <span className="font-black text-[#A3FF12] text-center tabular-nums">
                    {team.pontos} PTS
                  </span>
                  <span className="text-[#9AA7B8] text-center tabular-nums">
                    {team.jogos}J
                  </span>
                  <span
                    className={cn(
                      'font-bold text-center tabular-nums',
                      Number(team.saldo_gols) >= 0 ? 'text-[#38BDF8]' : 'text-[#EF4444]'
                    )}
                  >
                    {Number(team.saldo_gols) > 0 ? `+${team.saldo_gols}` : team.saldo_gols} SG
                  </span>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

// ── SUBCOMPONENTE 3: MODO COPAS ──────────────────────────────────────────────
function ModoCopas({ times }: { times: CampeaoTime[] }) {
  if (times.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-center">
        <Award size={40} className="text-white/10 mb-3" />
        <h4 className="text-sm font-sport font-bold uppercase text-[#9AA7B8]">
          Nenhuma copa finalizada registrada
        </h4>
        <p className="text-xs font-sans text-[#9AA7B8]/70 mt-1">
          Os títulos dos torneios mata-mata serão listados aqui.
        </p>
      </div>
    );
  }

  const top3 = times.slice(0, 3);
  const restantes = times.slice(3);

  const podiumDesktop = [
    { pos: 2 as const, team: top3[1] },
    { pos: 1 as const, team: top3[0] },
    { pos: 3 as const, team: top3[2] },
  ].filter((p) => Boolean(p.team));

  return (
    <div className="space-y-4">
      {/* Pódio Visual de Copas */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-3">
        {podiumDesktop.map(({ pos, team }) => {
          const theme = themeColors[pos];
          const isFirst = pos === 1;
          const logoSrc = resolveTeamLogo(team.nome, team.escudo_url);
          const ultimaCopa = team.conquistas?.[0]?.nome;

          return (
            <motion.div
              key={`podium-copas-${team.id}`}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 * pos }}
              className={cn(
                'relative flex flex-col items-center rounded-2xl border p-3.5 transition-all text-center',
                theme.border,
                theme.bg,
                theme.glow,
                isFirst ? 'sm:-translate-y-2 z-10' : 'z-0'
              )}
            >
              {/* Badge Posição */}
              <div
                className={cn(
                  'absolute -top-3 flex items-center justify-center font-sport font-black shadow-md rounded-lg',
                  theme.badgeBg,
                  theme.badgeText,
                  isFirst ? 'w-8 h-8 text-sm' : 'w-7 h-7 text-xs'
                )}
              >
                {pos}º
              </div>

              {/* Escudo Oficial */}
              <div
                className={cn(
                  'relative rounded-2xl overflow-hidden bg-[#080B12]/80 border-2 p-2 flex items-center justify-center mt-2 mb-2.5 shadow-inner',
                  theme.border,
                  isFirst ? 'w-16 h-16 sm:w-20 sm:h-20' : 'w-14 h-14 sm:w-16 sm:h-16'
                )}
              >
                <img
                  src={logoSrc}
                  alt={team.nome}
                  className="w-full h-full object-contain drop-shadow"
                />
              </div>

              {/* Nome do Time */}
              <h4 className="font-sport font-black text-[#F4F6FA] text-sm uppercase tracking-wide truncate w-full px-1">
                {team.nome}
              </h4>

              {/* Quantidade de Copas */}
              <div className="flex items-center justify-center gap-1 mt-1">
                <Award size={13} className={theme.trophyIcon} />
                <span className={cn('font-sport font-black text-sm sm:text-base', theme.titleText)}>
                  {team.titulos}
                </span>
                <span className="font-sport text-[10px] font-bold text-[#9AA7B8] uppercase tracking-wider">
                  {team.titulos === 1 ? 'Copa' : 'Copas'}
                </span>
              </div>

              {/* Última Conquista */}
              {ultimaCopa && (
                <span className="font-sport text-[10px] text-[#A3FF12] font-bold uppercase truncate max-w-full px-1 mt-0.5">
                  {ultimaCopa}
                </span>
              )}
            </motion.div>
          );
        })}
      </div>

      {/* Outras Equipes com Copas */}
      {restantes.length > 0 && (
        <div className="pt-2">
          <div className="rounded-xl border border-[#273244] bg-[#080B12]/60 overflow-hidden divide-y divide-[#273244]/60">
            {restantes.map((team, idx) => {
              const posReal = idx + 4;
              const logoSrc = resolveTeamLogo(team.nome, team.escudo_url);
              return (
                <div
                  key={`restante-copas-${team.id}`}
                  className="flex items-center justify-between px-3 py-2 hover:bg-[#1C2635]/40 transition-colors"
                >
                  <div className="flex items-center gap-2.5 min-w-0">
                    <span className="font-sport text-xs font-bold text-[#9AA7B8] w-5 text-center">
                      {posReal}º
                    </span>
                    <img
                      src={logoSrc}
                      alt={team.nome}
                      className="w-6 h-6 rounded-md object-contain shrink-0 bg-[#080B12] p-0.5 border border-[#273244]"
                    />
                    <span className="font-sport text-xs font-bold uppercase text-[#F4F6FA] truncate">
                      {team.nome}
                    </span>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <Award size={12} className="text-[#FFD86A]" />
                    <span className="font-sport text-xs font-black text-[#FFD86A]">
                      {team.titulos}
                    </span>
                    <span className="font-sport text-[10px] text-[#9AA7B8] uppercase">
                      {team.titulos === 1 ? 'Copa' : 'Copas'}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

export default RankingTimesCard;
