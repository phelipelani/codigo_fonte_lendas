import React from 'react';
import { Crown, ArrowRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';

interface TopPlayer {
  id: number;
  nome: string;
  foto_url: string | null;
  jogos: number;
  pontos: number;
  titulos: number;
}

interface Props {
  jogadores?: TopPlayer[];
}

export const TopPlayersCard: React.FC<Props> = ({ jogadores = [] }) => {
  const topList = jogadores.slice(0, 5);

  return (
    <div className="rounded-2xl border border-brandBorder bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 shadow-xl flex flex-col justify-between">
      <div>
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Crown size={18} className="text-amber-400 fill-amber-400" />
            <h3 className="font-sport text-base sm:text-lg font-bold text-textPrimary uppercase tracking-wider">
              Top 5 Jogadores
            </h3>
          </div>
          <Link
            to="/analytics"
            className="text-xs font-sport uppercase tracking-wider font-bold text-brandMuted hover:text-brandPink transition-colors"
          >
            Geral →
          </Link>
        </div>

        <div className="space-y-2">
          {topList.map((player, idx) => {
            const isFirst = idx === 0;

            return (
              <Link
                to={`/jogadores/${player.id}`}
                key={player.id}
                className={`flex items-center justify-between p-2.5 rounded-xl border transition-all group ${
                  isFirst
                    ? 'bg-[#FF087F]/10 border-[#FF087F]/30 hover:border-[#FF087F]/60'
                    : 'bg-[#080B12]/60 border-brandBorder/60 hover:bg-[#1C2635] hover:border-brandBorder'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  <span
                    className={`w-5 text-center font-sport text-sm font-black ${
                      isFirst ? 'text-[#FF087F]' : 'text-brandMuted'
                    }`}
                  >
                    #{idx + 1}
                  </span>

                  {player.foto_url ? (
                    <img
                      src={player.foto_url}
                      alt={player.nome}
                      className="w-8 h-8 rounded-full object-cover shrink-0 border border-brandBorder"
                    />
                  ) : (
                    <div className="w-8 h-8 rounded-full bg-[#1C2635] flex items-center justify-center text-xs font-sport font-bold text-textPrimary shrink-0">
                      {player.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}

                  <div className="min-w-0">
                    <span className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wide text-textPrimary truncate block group-hover:text-brandPink transition-colors">
                      {player.nome}
                    </span>
                    {player.titulos > 0 && (
                      <span className="text-[10px] font-sport uppercase font-bold text-amber-400 flex items-center gap-1">
                        <Trophy size={10} /> {player.titulos} {player.titulos === 1 ? 'título' : 'títulos'}
                      </span>
                    )}
                  </div>
                </div>

                <div className="text-right shrink-0">
                  <span className="font-sport text-sm sm:text-base font-black text-[#A3FF12]">
                    {Number(player.pontos).toFixed(1)}
                  </span>
                  <span className="text-[9px] font-sport font-bold text-brandMuted block uppercase tracking-wider">pts</span>
                </div>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="pt-3 mt-3 border-t border-brandBorder/60 text-center">
        <Link
          to="/analytics"
          className="text-xs font-sport uppercase tracking-wider font-bold text-brandPink hover:underline inline-flex items-center gap-1"
        >
          Ver Analytics Completo <ArrowRight size={12} />
        </Link>
      </div>
    </div>
  );
};
