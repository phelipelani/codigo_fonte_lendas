// Arquivo: src/features/perfil/components/UltimasPartidasCard.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Clock, ChevronRight, ArrowRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { formatDateShortMonth } from '@/lib/utils';

export interface UltimaPartidaItem {
  partida_id: number;
  data: string;
  time_jogador: string;
  time_adversario: string;
  placar_time: number;
  placar_adversario: number;
  resultado: 'vitoria' | 'empate' | 'derrota' | string;
  gols_jogador?: number;
  assistencias_jogador?: number;
}

interface UltimasPartidasCardProps {
  partidas?: UltimaPartidaItem[];
}

export const UltimasPartidasCard: React.FC<UltimasPartidasCardProps> = ({ partidas = [] }) => {
  const getBadgeResultado = (resultado: string) => {
    switch (resultado) {
      case 'vitoria':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] font-sport font-black uppercase text-[10px] tracking-wider">
            VITÓRIA
          </span>
        );
      case 'derrota':
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-red-500/15 border border-red-500/40 text-red-400 font-sport font-black uppercase text-[10px] tracking-wider">
            DERROTA
          </span>
        );
      case 'empate':
      default:
        return (
          <span className="px-2.5 py-0.5 rounded-full bg-slate-500/15 border border-slate-500/40 text-slate-300 font-sport font-black uppercase text-[10px] tracking-wider">
            EMPATE
          </span>
        );
    }
  };

  const formatShortDate = (dateStr: string) => {
    try {
      if (!dateStr) return '--/--';
      const parts = dateStr.split('-');
      if (parts.length === 3) {
        return `${parts[2]}/${parts[1]}`;
      }
      return dateStr;
    } catch {
      return dateStr;
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-3xl bg-[#111722] border border-[#273244] p-5 sm:p-6 shadow-xl flex flex-col justify-between"
    >
      <div>
        {/* Cabeçalho do Card */}
        <div className="flex items-center justify-between pb-3 border-b border-[#273244]/80 mb-3">
          <div className="flex items-center gap-2">
            <Clock size={16} className="text-[#FF087F]" />
            <h3 className="font-sport text-lg sm:text-xl font-black uppercase tracking-wider text-[#F4F6FA]">
              ÚLTIMAS PARTIDAS
            </h3>
          </div>

          <Link
            to="/partidas"
            className="flex items-center gap-1 font-sport text-xs font-bold uppercase tracking-wider text-[#9AA7B8] hover:text-[#FF087F] transition-colors"
          >
            <span>VER TODAS</span>
            <ChevronRight size={14} />
          </Link>
        </div>

        {/* Lista de Partidas */}
        {partidas.length === 0 ? (
          <div className="py-8 text-center text-[#9AA7B8]">
            <p className="text-xs font-sans">Nenhuma partida finalizada registrada recentemente.</p>
          </div>
        ) : (
          <div className="space-y-2">
            {partidas.map((item, idx) => (
              <div
                key={item.partida_id || idx}
                className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-[#1C2635]/50 border border-white/5 hover:border-[#FF087F]/30 hover:bg-[#1C2635]/80 transition-all"
              >
                {/* Data */}
                <div className="text-left shrink-0">
                  <span className="font-sport font-black text-xs text-[#9AA7B8]">
                    {formatShortDate(item.data)}
                  </span>
                </div>

                {/* Adversário / Time */}
                <div className="flex-1 min-w-0 text-left px-2">
                  <span className="font-sport font-bold uppercase text-xs sm:text-sm text-[#F4F6FA] truncate block">
                    {item.time_adversario || 'Confronto Oficial'}
                  </span>
                  {(item.gols_jogador || item.assistencias_jogador) ? (
                    <span className="text-[10px] text-[#A3FF12] font-sans">
                      {item.gols_jogador ? `⚽ ${item.gols_jogador} gol${item.gols_jogador > 1 ? 's' : ''}` : ''}
                      {item.assistencias_jogador ? ` 👟 ${item.assistencias_jogador} assist` : ''}
                    </span>
                  ) : null}
                </div>

                {/* Placar Oficial */}
                <div className="font-sport font-black text-sm sm:text-base text-white tracking-wider shrink-0 px-1">
                  <span className={item.placar_time > item.placar_adversario ? 'text-[#22C55E]' : item.placar_time < item.placar_adversario ? 'text-red-400' : 'text-slate-200'}>
                    {item.placar_time}
                  </span>
                  <span className="text-[#9AA7B8] mx-1">×</span>
                  <span className={item.placar_adversario > item.placar_time ? 'text-[#22C55E]' : item.placar_adversario < item.placar_time ? 'text-red-400' : 'text-slate-200'}>
                    {item.placar_adversario}
                  </span>
                </div>

                {/* Badge de Resultado */}
                <div className="shrink-0">
                  {getBadgeResultado(item.resultado)}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </motion.div>
  );
};
