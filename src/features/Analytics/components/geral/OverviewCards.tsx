// Arquivo: src/features/Analytics/components/geral/OverviewCards.tsx
// Seção 01: Visão Panorâmica (4 KPIs padronizados no Design System oficial)
import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { Activity, Goal, Calendar, Users, Trophy } from 'lucide-react';
import { cn } from '@/lib/utils';

interface KPICardProps {
  title: string;
  value: string | number;
  subtitle?: string;
  icon: any;
  iconBg: string;
  iconColor: string;
  delay?: number;
}

const KPICard = memo(({
  title,
  value,
  subtitle,
  icon: Icon,
  iconBg,
  iconColor,
  delay = 0,
}: KPICardProps) => (
  <motion.div
    initial={{ opacity: 0, y: 15 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ delay, duration: 0.25 }}
    className="relative overflow-hidden rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg hover:border-[#273244]/80 transition-all group"
  >
    {/* Glow de fundo discreto */}
    <div className="absolute top-0 right-0 w-24 h-24 bg-white/[0.02] rounded-full blur-2xl pointer-events-none" />

    <div className="relative z-10 flex items-start justify-between mb-3">
      <span className="font-sans text-[11px] font-bold uppercase tracking-wider text-[#9AA7B8]">
        {title}
      </span>
      <div
        className={cn(
          'w-9 h-9 rounded-xl flex items-center justify-center border shrink-0 transition-transform group-hover:scale-105',
          iconBg
        )}
      >
        <Icon size={18} className={iconColor} />
      </div>
    </div>

    <div className="relative z-10">
      <h3 className="font-sport font-black text-3xl sm:text-4xl text-white tracking-tight leading-none mb-1.5">
        {value}
      </h3>
      {subtitle && (
        <p className="font-sans text-[11px] text-[#9AA7B8] font-medium leading-tight">
          {subtitle}
        </p>
      )}
    </div>
  </motion.div>
));

export function OverviewCards({ totais, ano }: { totais: any; ano?: number | null }) {
  const mediaGols =
    totais?.total_jogos > 0
      ? (totais.total_gols / totais.total_jogos).toFixed(2)
      : '0.00';

  const sufixoAno = ano ? ` em ${ano}` : '';

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      <KPICard
        title="Total de Jogos"
        value={totais?.total_jogos || 0}
        subtitle={`Partidas oficiais apuradas${sufixoAno}`}
        icon={Calendar}
        iconBg="bg-cyan-500/10 border-cyan-500/20"
        iconColor="text-[#38BDF8]"
        delay={0}
      />
      <KPICard
        title="Gols Marcados"
        value={totais?.total_gols || 0}
        subtitle={`Média de ${mediaGols} por partida${sufixoAno}`}
        icon={Goal}
        iconBg="bg-emerald-500/10 border-emerald-500/20"
        iconColor="text-[#A3FF12]"
        delay={0.05}
      />
      <KPICard
        title="Média de Gols"
        value={mediaGols}
        subtitle={`${totais?.total_gols || 0} gols no total${sufixoAno}`}
        icon={Activity}
        iconBg="bg-pink-500/10 border-pink-500/20"
        iconColor="text-[#FF087F]"
        delay={0.1}
      />
      <KPICard
        title="Atletas Ativos"
        value={totais?.total_jogadores ?? '-'}
        subtitle={`Jogadores participantes${sufixoAno}`}
        icon={Users}
        iconBg="bg-amber-500/10 border-amber-500/20"
        iconColor="text-[#F59E0B]"
        delay={0.15}
      />
    </div>
  );
}

export default OverviewCards;
