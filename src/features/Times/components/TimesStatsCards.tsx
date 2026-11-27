import { motion } from 'framer-motion';
import { Users, Crown, Trophy } from 'lucide-react';

interface TimesStatsCardsProps {
  total: number;
  comCapitao: number;
  ativos: number;
}

export function TimesStatsCards({ total, comCapitao, ativos }: TimesStatsCardsProps) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:gap-4 mb-6">
      {/* TOTAL */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3 }}
        className="relative overflow-hidden rounded-xl border border-[#FF087F]/30 bg-[#111722]/85 backdrop-blur-md p-3 sm:p-4 shadow-lg transition-all hover:border-[#FF087F]/60"
      >
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#FF087F]/15 border border-[#FF087F]/30 text-[#FF087F]">
            <Users size={16} />
          </div>
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-slate-400">
            Total
          </span>
        </div>
        <p className="font-['Barlow_Condensed'] text-2xl sm:text-3xl font-black text-white tracking-tight">
          {total}
        </p>
      </motion.div>

      {/* COM CAPITÃO */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.05 }}
        className="relative overflow-hidden rounded-xl border border-[#F59E0B]/30 bg-[#111722]/85 backdrop-blur-md p-3 sm:p-4 shadow-lg transition-all hover:border-[#F59E0B]/60"
      >
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B]">
            <Crown size={16} />
          </div>
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-amber-400/80">
            Com Capitão
          </span>
        </div>
        <p className="font-['Barlow_Condensed'] text-2xl sm:text-3xl font-black text-[#F59E0B] tracking-tight">
          {comCapitao}
        </p>
      </motion.div>

      {/* ATIVOS */}
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.3, delay: 0.1 }}
        className="relative overflow-hidden rounded-xl border border-[#A3FF12]/30 bg-[#111722]/85 backdrop-blur-md p-3 sm:p-4 shadow-lg transition-all hover:border-[#A3FF12]/60"
      >
        <div className="flex items-center gap-2 mb-1.5">
          <div className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[#A3FF12]/15 border border-[#A3FF12]/30 text-[#A3FF12]">
            <Trophy size={16} />
          </div>
          <span className="text-[10px] sm:text-xs font-bold uppercase tracking-wider text-[#A3FF12]/80">
            Ativos
          </span>
        </div>
        <p className="font-['Barlow_Condensed'] text-2xl sm:text-3xl font-black text-[#A3FF12] tracking-tight">
          {ativos}
        </p>
      </motion.div>
    </div>
  );
}
