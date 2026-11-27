import { memo } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Calendar, Target, ArrowRight, Shield } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export const ActiveChampionshipCard = memo(({ campeonato, index }: any) => {
  const pct = campeonato.total_rodadas ? Math.round(((campeonato.rodadas_completas || 0) / campeonato.total_rodadas) * 100) : 0;
  const dateFormatted = campeonato.data ? formatDate(campeonato.data) : '-';
  const formattedDate = dateFormatted !== '-' ? dateFormatted : 'A definir';
  
  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="group relative flex flex-col rounded-2xl border border-[#273244] bg-[#111722] backdrop-blur-md overflow-hidden hover:border-[#FF087F]/50 hover:shadow-xl hover:shadow-[#FF087F]/10 transition-all cursor-pointer h-full"
    >
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF087F] to-[#A3FF12]" />
      
      <div className="p-4 md:p-5 flex-1 flex flex-col">
        {/* Top Status */}
        <div className="flex items-center justify-between mb-4">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#A3FF12]/10 border border-[#A3FF12]/30 text-[10px] font-sport font-black text-[#A3FF12] uppercase tracking-wider">
            <div className="w-1.5 h-1.5 rounded-full bg-[#A3FF12] animate-pulse" />
            Em andamento
          </div>
          <Calendar size={16} className="text-[#9AA7B8]" />
        </div>

        {/* Center Title & Icon */}
        <div className="flex flex-col items-center justify-center text-center mb-5 mt-1">
          <div className="w-16 h-16 rounded-2xl border border-[#273244] bg-[#1C2635] flex items-center justify-center mb-3 text-[#FF087F] shadow-lg group-hover:scale-105 transition-transform">
            <Shield size={30} />
          </div>
          <h3 className="text-base md:text-lg font-sport font-black uppercase tracking-wider text-[#F4F6FA] group-hover:text-[#FF087F] transition-colors px-2 leading-tight">
            {campeonato.nome}
          </h3>
          <p className="text-[10px] font-sport font-bold uppercase tracking-widest text-[#9AA7B8] mt-1.5 flex items-center justify-center gap-1">
            <Target size={12} className="text-[#A3FF12]" /> {campeonato.formato?.replace(/_/g, ' ') || 'Formato Padrão'}
          </p>
        </div>

        {/* Details Grid */}
        <div className="mt-auto grid grid-cols-2 gap-2.5 mb-4">
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
            <span className="text-[9px] uppercase font-sport font-bold text-[#9AA7B8] tracking-wider">Início</span>
            <span className="text-xs font-bold text-[#F4F6FA]">{formattedDate}</span>
          </div>
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
            <span className="text-[9px] uppercase font-sport font-bold text-[#9AA7B8] tracking-wider">Times</span>
            <span className="text-xs font-bold text-[#F4F6FA]">{campeonato.num_times || 0} equipes</span>
          </div>
        </div>

        {/* Progress */}
        <div className="mb-2">
          <div className="flex justify-between text-[10px] font-sport font-bold uppercase tracking-wider mb-1.5">
            <span className="text-[#9AA7B8]">
              Rodada {Math.min(campeonato.total_rodadas || 1, (campeonato.rodadas_completas || 0) + 1)} / {campeonato.total_rodadas || '?'}
            </span>
            <span className="text-[#A3FF12] font-black">{pct}%</span>
          </div>
          <div className="h-1.5 w-full bg-[#1C2635] rounded-full overflow-hidden border border-[#273244]">
            <div
              className="h-full bg-gradient-to-r from-[#FF087F] to-[#A3FF12] rounded-full transition-all duration-1000 ease-out"
              style={{ width: `${pct}%` }}
            />
          </div>
        </div>
      </div>

      {/* Footer Link */}
      <Link
        to={`/campeonatos/${campeonato.id}`}
        className="flex items-center justify-between p-3.5 border-t border-[#273244] bg-[#1C2635]/60 hover:bg-[#1C2635] transition-colors"
      >
        <span className="text-[11px] font-sport font-black uppercase tracking-wider text-[#FF087F] group-hover:text-white transition-colors">
          Gerenciar Campeonato
        </span>
        <ArrowRight size={14} className="text-[#FF087F] group-hover:translate-x-1 group-hover:text-white transition-transform" />
      </Link>
    </motion.div>
  );
});
