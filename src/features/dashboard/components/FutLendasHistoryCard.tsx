import React from 'react';
import { Landmark, ArrowRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface Props {
  historia?: {
    campeonatos_realizados: number;
    times_participaram: number;
    partidas_disputadas: number;
    gols_marcados: number;
    media_gols: number;
    mvps_distribuidos: number;
  };
  className?: string;
}

export const FutLendasHistoryCard: React.FC<Props> = ({ historia, className }) => {
  const items = [
    { label: 'Campeonatos', value: historia?.campeonatos_realizados ?? 0 },
    { label: 'Times', value: historia?.times_participaram ?? 0 },
    { label: 'Partidas', value: historia?.partidas_disputadas ?? 0 },
    { label: 'Gols', value: historia?.gols_marcados ?? 0 },
    { label: 'Média Gols/Jogo', value: Number(historia?.media_gols ?? 0).toFixed(1) },
    { label: 'MVPs Distribuídos', value: historia?.mvps_distribuidos ?? 0 },
  ];

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 shadow-xl flex flex-col justify-between h-full transition-all',
        className
      )}
    >
      <div>
        {/* Cabeçalho */}
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5 pb-3 border-b border-[#273244]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#E5B842]/10 border border-[#E5B842]/20 text-[#E5B842] shrink-0">
              <Landmark size={18} />
            </div>
            <div>
              <h3 className="font-sport font-black text-white text-base sm:text-lg uppercase tracking-wider leading-none">
                História do FutLendas
              </h3>
              <p className="font-sans text-[11px] text-[#9AA7B8] uppercase tracking-wider mt-1">
                Legado acumulado
              </p>
            </div>
          </div>
        </div>

        {/* Grade 2 Colunas x 3 Linhas */}
        <div className="grid grid-cols-2 gap-2.5 sm:gap-3">
          {items.map((item) => (
            <div
              key={item.label}
              className="p-3 rounded-xl border border-[#273244] bg-[#1C2635]/60 hover:bg-[#1C2635] hover:border-[#E5B842]/30 transition-all text-center flex flex-col items-center justify-center min-h-[72px]"
            >
              <span className="font-sport text-xl sm:text-2xl font-black text-[#F4F6FA] tabular-nums leading-tight">
                {item.value}
              </span>
              <span className="font-sans text-[10px] sm:text-[11px] font-bold text-[#9AA7B8] uppercase tracking-wider mt-1 leading-none truncate max-w-full">
                {item.label}
              </span>
            </div>
          ))}
        </div>
      </div>

      {/* Ação Oficial: VER HALL DA FAMA E LEGADO */}
      <div className="pt-3 mt-4 border-t border-[#273244]/60">
        <Link
          to="/hall-da-fama"
          className="w-full py-2.5 px-3 rounded-xl bg-[#1C2635]/80 hover:bg-[#1C2635] border border-[#273244] hover:border-[#E5B842]/40 text-xs font-sport font-bold uppercase tracking-wider text-[#FFD86A] hover:text-[#FFF1A8] transition-all flex items-center justify-center gap-1.5 shadow-sm group"
        >
          <span>Ver Hall da Fama e Legado</span>
          <ArrowRight size={13} className="group-hover:translate-x-1 transition-transform" />
        </Link>
      </div>
    </div>
  );
};

export default FutLendasHistoryCard;
