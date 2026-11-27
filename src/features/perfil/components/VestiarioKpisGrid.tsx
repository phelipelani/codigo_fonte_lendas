// Arquivo: src/features/perfil/components/VestiarioKpisGrid.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Zap, Trophy } from 'lucide-react';

interface VestiarioKpisGridProps {
  jogos: number;
  gols: number;
  assists: number;
  vitorias: number;
}

export const VestiarioKpisGrid: React.FC<VestiarioKpisGridProps> = ({
  jogos,
  gols,
  assists,
  vitorias,
}) => {
  const kpis = [
    {
      id: 'partidas',
      label: 'PARTIDAS',
      value: jogos,
      icon: <Zap size={18} className="text-[#38BDF8]" />,
      accentColor: 'text-[#38BDF8]',
      borderColor: 'hover:border-[#38BDF8]/40',
    },
    {
      id: 'gols',
      label: 'GOLS',
      value: gols,
      icon: <span className="text-base select-none">⚽</span>,
      accentColor: 'text-[#22C55E]',
      borderColor: 'hover:border-[#22C55E]/40',
    },
    {
      id: 'assists',
      label: 'ASSIST.',
      value: assists,
      icon: <span className="text-base select-none">👟</span>,
      accentColor: 'text-[#FF087F]',
      borderColor: 'hover:border-[#FF087F]/40',
    },
    {
      id: 'vitorias',
      label: 'VITÓRIAS',
      value: vitorias,
      icon: <Trophy size={18} className="text-[#EAB308]" />,
      accentColor: 'text-[#EAB308]',
      borderColor: 'hover:border-[#EAB308]/40',
    },
  ];

  return (
    <div className="grid grid-cols-2 md:grid-cols-4 gap-3 sm:gap-4 w-full">
      {kpis.map((kpi, idx) => (
        <motion.div
          key={kpi.id}
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.25, delay: idx * 0.05 }}
          className={`relative rounded-2xl bg-[#111722] border border-[#273244] p-4 flex flex-col justify-between shadow-md transition-all ${kpi.borderColor}`}
        >
          <div className="flex items-center justify-between mb-2">
            <span className="font-sport font-bold uppercase text-[11px] sm:text-xs tracking-wider text-[#9AA7B8]">
              {kpi.label}
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#1C2635] flex items-center justify-center border border-white/5 shadow-inner">
              {kpi.icon}
            </div>
          </div>

          <div className="flex items-baseline gap-1">
            <span className="font-sport text-3xl sm:text-4xl font-black text-[#F4F6FA] leading-none">
              {kpi.value}
            </span>
          </div>
        </motion.div>
      ))}
    </div>
  );
};
