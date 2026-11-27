import React from 'react';
import { TrendingUp, TrendingDown, Activity, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

export interface TrendPlayer {
  id: number;
  nome: string;
  foto: string | null;
  pontos: number;
}

interface Props {
  tendencias?: {
    em_alta: TrendPlayer[];
    em_queda: TrendPlayer[];
  };
  className?: string;
}

export const TrendsCard: React.FC<Props> = ({ tendencias, className }) => {
  const emAlta = (tendencias?.em_alta || []).slice(0, 3);
  const emQueda = (tendencias?.em_queda || []).slice(0, 3);

  return (
    <div
      className={cn(
        'rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 shadow-xl flex flex-col justify-between h-full transition-all',
        className
      )}
    >
      <div>
        {/* Cabeçalho Unificado: MOVIMENTAÇÕES DA RODADA */}
        <div className="flex items-center justify-between gap-3 mb-4 sm:mb-5 pb-3 border-b border-[#273244]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-[#A3FF12]/10 border border-[#A3FF12]/20 text-[#A3FF12] shrink-0">
              <Activity size={18} />
            </div>
            <div>
              <h3 className="font-sport font-black text-white text-base sm:text-lg uppercase tracking-wider leading-none">
                Movimentações da Rodada
              </h3>
              <p className="font-sans text-[11px] text-[#9AA7B8] uppercase tracking-wider mt-1">
                Oscilação de desempenho
              </p>
            </div>
          </div>
        </div>

        {/* Categorias: EM ALTA e EM QUEDA aproveitando a largura total do painel */}
        <div className="space-y-4">
          {/* SEÇÃO 1: EM ALTA (Verde #A3FF12) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <div className="p-1 rounded-md bg-[#A3FF12]/15 text-[#A3FF12] border border-[#A3FF12]/30">
                  <TrendingUp size={12} />
                </div>
                <span className="font-sport text-xs font-black uppercase tracking-wider text-[#A3FF12]">
                  Em Alta
                </span>
              </div>
              <span className="font-sans text-[10px] text-[#9AA7B8] font-medium">
                Top 3 subidas
              </span>
            </div>

            <div className="space-y-1.5">
              {emAlta.length === 0 ? (
                <p className="text-xs text-[#9AA7B8] py-1.5 px-2 font-sans bg-[#1C2635]/40 rounded-lg">
                  Sem dados nesta rodada
                </p>
              ) : (
                emAlta.map((player, idx) => {
                  const ptsNum = Number(player.pontos);
                  const ptsFormatted = ptsNum > 0 ? `+${ptsNum.toFixed(1)}` : ptsNum.toFixed(1);
                  return (
                    <Link
                      to={`/jogadores/${player.id}`}
                      key={`alta-${player.id}-${idx}`}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#1C2635]/50 border border-[#273244]/70 hover:border-[#A3FF12]/50 hover:bg-[#1C2635] transition-all group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {player.foto ? (
                          <img
                            src={player.foto}
                            alt={player.nome}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#273244] group-hover:border-[#A3FF12]/50 transition-colors"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#080B12] border border-[#273244] flex items-center justify-center text-[10px] font-sport font-bold text-[#F4F6FA] shrink-0">
                            {player.nome.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span className="font-sport text-xs font-bold uppercase tracking-wide text-[#F4F6FA] truncate group-hover:text-[#A3FF12] transition-colors">
                          {player.nome}
                        </span>
                      </div>
                      <span className="font-sport text-xs font-black text-[#A3FF12] shrink-0 tabular-nums">
                        {ptsFormatted} pts
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>

          {/* SEÇÃO 2: EM QUEDA (Vermelho #EF4444) */}
          <div>
            <div className="flex items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <div className="p-1 rounded-md bg-[#EF4444]/15 text-[#EF4444] border border-[#EF4444]/30">
                  <TrendingDown size={12} />
                </div>
                <span className="font-sport text-xs font-black uppercase tracking-wider text-[#EF4444]">
                  Em Queda
                </span>
              </div>
              <span className="font-sans text-[10px] text-[#9AA7B8] font-medium">
                Top 3 quedas
              </span>
            </div>

            <div className="space-y-1.5">
              {emQueda.length === 0 ? (
                <p className="text-xs text-[#9AA7B8] py-1.5 px-2 font-sans bg-[#1C2635]/40 rounded-lg">
                  Sem dados nesta rodada
                </p>
              ) : (
                emQueda.map((player, idx) => {
                  const ptsNum = Number(player.pontos);
                  const ptsFormatted = ptsNum.toFixed(1);
                  return (
                    <Link
                      to={`/jogadores/${player.id}`}
                      key={`queda-${player.id}-${idx}`}
                      className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-[#1C2635]/50 border border-[#273244]/70 hover:border-[#EF4444]/50 hover:bg-[#1C2635] transition-all group"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        {player.foto ? (
                          <img
                            src={player.foto}
                            alt={player.nome}
                            className="w-7 h-7 rounded-full object-cover shrink-0 border border-[#273244] group-hover:border-[#EF4444]/50 transition-colors"
                          />
                        ) : (
                          <div className="w-7 h-7 rounded-full bg-[#080B12] border border-[#273244] flex items-center justify-center text-[10px] font-sport font-bold text-[#F4F6FA] shrink-0">
                            {player.nome.slice(0, 2).toUpperCase()}
                          </div>
                        )}
                        <span className="font-sport text-xs font-bold uppercase tracking-wide text-[#F4F6FA] truncate group-hover:text-[#EF4444] transition-colors">
                          {player.nome}
                        </span>
                      </div>
                      <span className="font-sport text-xs font-black text-[#EF4444] shrink-0 tabular-nums">
                        {ptsFormatted} pts
                      </span>
                    </Link>
                  );
                })
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Rodapé discreto */}
      <div className="pt-3 mt-4 border-t border-[#273244]/60">
        <Link
          to="/analytics"
          className="text-[11px] font-sport font-bold text-[#9AA7B8] hover:text-[#A3FF12] uppercase tracking-wider flex items-center justify-between group transition-colors"
        >
          <span>Evolução completa no Analytics</span>
          <ChevronRight size={13} className="group-hover:translate-x-0.5 transition-transform" />
        </Link>
      </div>
    </div>
  );
};

export const MovimentacoesRodadaCard = TrendsCard;
export default TrendsCard;
