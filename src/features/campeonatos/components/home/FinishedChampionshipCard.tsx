import { memo } from 'react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { Trophy, Clock, ArrowRight, Crown, CheckCircle } from 'lucide-react';
import { formatDate } from '@/lib/utils';

export const FinishedChampionshipCard = memo(({ campeonato, index }: any) => {
  const dateInicio = campeonato.data ? formatDate(campeonato.data) : '-';
  const formattedInicio = dateInicio !== '-' ? dateInicio : '---';
  const dateFim = campeonato.data_fim ? formatDate(campeonato.data_fim) : '-';
  const formattedFim = dateFim !== '-' ? dateFim : '---';

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.05 }}
      className="group relative flex flex-col rounded-2xl border border-[#273244] bg-[#111722] backdrop-blur-md overflow-hidden hover:border-[#F59E0B]/50 hover:shadow-xl hover:shadow-[#F59E0B]/10 transition-all cursor-pointer h-full"
    >
      <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#F59E0B] to-[#FBBF24] opacity-90" />
      
      <div className="p-4 md:p-5 flex-1 flex flex-col">
        {/* Top Status */}
        <div className="flex items-center justify-between mb-4">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#F59E0B]/10 border border-[#F59E0B]/30 text-[10px] font-sport font-black text-[#F59E0B] uppercase tracking-wider">
            <div className="w-1.5 h-1.5 rounded-full bg-[#F59E0B]" />
            Finalizado
          </div>
          <Trophy size={16} className="text-[#F59E0B]/70" />
        </div>

        {/* Champion Crest & Title */}
        <div className="flex flex-col items-center justify-center text-center mb-5 mt-1 relative">
          <div className="relative w-20 h-20 rounded-full border-2 border-[#F59E0B]/40 p-1 bg-[#1C2635] shadow-[0_0_20px_rgba(245,158,11,0.15)] group-hover:scale-105 transition-transform mb-3">
            <div className="absolute -top-3 left-1/2 -translate-x-1/2 bg-gradient-to-b from-yellow-300 to-amber-500 text-[#080B12] rounded-full p-1.5 shadow-lg border border-yellow-200">
              <Crown size={12} fill="currentColor" />
            </div>
            {campeonato.time_campeao_logo ? (
              <img src={campeonato.time_campeao_logo} alt="Campeão" className="w-full h-full object-cover rounded-full" />
            ) : (
              <div className="w-full h-full rounded-full bg-[#111722] flex items-center justify-center font-sport font-black text-[#F59E0B]">
                {campeonato.time_campeao_nome ? campeonato.time_campeao_nome.substring(0, 2).toUpperCase() : '🏆'}
              </div>
            )}
          </div>
          
          <h3 className="text-base md:text-lg font-sport font-black uppercase tracking-wider text-[#F4F6FA] px-2 leading-tight mb-1">
            {campeonato.nome}
          </h3>
          <p className="text-[10px] font-sport font-bold text-[#F59E0B]/80 uppercase tracking-widest flex items-center justify-center gap-1">
            <Trophy size={11} className="inline -mt-0.5" /> {campeonato.formato?.replace(/_/g, ' ') || 'Torneio'}
          </p>
        </div>

        {/* Details Grid */}
        <div className="mt-auto grid grid-cols-2 gap-2.5 mb-4">
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
            <span className="flex items-center gap-1 text-[9px] uppercase font-sport font-bold text-[#9AA7B8] tracking-wider">
              <Clock size={10} /> Início
            </span>
            <span className="text-xs font-bold text-[#F4F6FA]">{formattedInicio}</span>
          </div>
          <div className="flex flex-col gap-0.5 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
            <span className="flex items-center gap-1 text-[9px] uppercase font-sport font-bold text-[#9AA7B8] tracking-wider">
              <CheckCircle size={10} /> Término
            </span>
            <span className="text-xs font-bold text-[#F4F6FA]">{formattedFim}</span>
          </div>
        </div>

        {/* Champion Name Box */}
        <div className="py-2.5 px-3 rounded-xl bg-[#F59E0B]/10 border border-[#F59E0B]/30 flex items-center justify-center gap-2">
          <Crown size={14} className="text-[#F59E0B]" fill="currentColor" />
          <span className="text-[10px] font-sport font-bold text-[#F59E0B] uppercase tracking-wider">Campeão:</span>
          <span className="text-xs font-sport font-black uppercase tracking-wider text-white truncate">
            {campeonato.time_campeao_nome || 'A definir'}
          </span>
        </div>
      </div>

      {/* Footer Link */}
      <Link
        to={`/campeonatos/${campeonato.id}`}
        className="flex items-center justify-between p-3.5 border-t border-[#273244] bg-[#1C2635]/60 hover:bg-[#1C2635] transition-colors"
      >
        <span className="text-[11px] font-sport font-black uppercase tracking-wider text-[#F59E0B] group-hover:text-white transition-colors">
          Ver Histórico e Estatísticas
        </span>
        <ArrowRight size={14} className="text-[#F59E0B] group-hover:translate-x-1 group-hover:text-white transition-transform" />
      </Link>
    </motion.div>
  );
});
