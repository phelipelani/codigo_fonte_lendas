import React from 'react';
import { motion } from 'framer-motion';
import { Activity, Users, TrendingUp, Goal } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Props {
  totais?: {
    total_partidas: number;
    total_gols: number;
    total_jogadores: number;
    media_gols: number;
  };
}

export const DashboardSummaryKPIs: React.FC<Props> = ({ totais }) => {
  const stats = [
    {
      title: 'Partidas',
      value: totais?.total_partidas ?? 0,
      icon: Activity,
      color: 'text-[#FF087F]',
      bgGlow: 'bg-[#FF087F]/10 border-[#FF087F]/30',
      link: '/partidas',
    },
    {
      title: 'Gols',
      value: totais?.total_gols ?? 0,
      icon: Goal,
      color: 'text-[#A3FF12]',
      bgGlow: 'bg-[#A3FF12]/10 border-[#A3FF12]/30',
      link: '/analytics',
    },
    {
      title: 'Jogadores',
      value: totais?.total_jogadores ?? 0,
      icon: Users,
      color: 'text-[#38BDF8]',
      bgGlow: 'bg-[#38BDF8]/10 border-[#38BDF8]/30',
      link: '/jogadores',
    },
    {
      title: 'Gols / Jogo',
      value: totais?.media_gols ?? 0,
      icon: TrendingUp,
      color: 'text-[#F59E0B]',
      bgGlow: 'bg-[#F59E0B]/10 border-[#F59E0B]/30',
      link: '/analytics',
    },
  ];

  return (
    <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
      {stats.map((stat, idx) => {
        const Icon = stat.icon;
        return (
          <Link to={stat.link} key={stat.title}>
            <motion.div
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: idx * 0.05 }}
              whileHover={{ y: -3, scale: 1.01 }}
              whileTap={{ scale: 0.98 }}
              className="relative overflow-hidden rounded-2xl border border-brandBorder bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 shadow-xl group hover:border-[#FF087F]/40 transition-all duration-300"
            >
              <div className="flex items-center justify-between mb-2">
                <span className="text-xs font-sans font-semibold uppercase tracking-wider text-brandMuted">
                  {stat.title}
                </span>
                <div className={`p-2 rounded-xl border ${stat.bgGlow} transition-transform group-hover:scale-110`}>
                  <Icon size={18} className={stat.color} />
                </div>
              </div>
              <div className="flex items-baseline gap-2">
                <span className="font-sport text-3xl sm:text-4xl font-extrabold text-textPrimary tabular-nums leading-none">
                  {stat.value}
                </span>
              </div>
            </motion.div>
          </Link>
        );
      })}
    </div>
  );
};
