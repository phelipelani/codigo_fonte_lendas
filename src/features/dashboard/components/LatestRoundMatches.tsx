import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { Calendar, ArrowRight, Trophy } from 'lucide-react';
import { Link } from 'react-router-dom';
import MatchDetailModal from '@/components/shared/MatchDetailModal';
import { formatDate } from '@/lib/utils';

interface MatchItem {
  id: number;
  placarA: number;
  placarB: number;
  duracao_segundos: number;
  timeA: {
    id: number;
    nome: string;
    logo: string | null;
  };
  timeB: {
    id: number;
    nome: string;
    logo: string | null;
  };
}

interface Props {
  ultimaRodada?: {
    rodada_id: number | null;
    data: string | null;
    campeonato_id?: number | null;
    is_rachao?: boolean;
    campeonato_nome: string | null;
    partidas: MatchItem[];
  };
}

export const LatestRoundMatches: React.FC<Props> = ({ ultimaRodada }) => {
  const [selectedMatchId, setSelectedMatchId] = useState<number | null>(null);

  const partidas = ultimaRodada?.partidas || [];

  if (partidas.length === 0) {
    return (
      <div className="rounded-2xl border border-brandBorder bg-[#111722]/90 backdrop-blur-md p-6 text-center shadow-xl">
        <Calendar size={28} className="mx-auto text-brandMuted mb-2" />
        <p className="text-xs sm:text-sm text-brandMuted font-sans">Nenhuma partida finalizada na última rodada.</p>
        <Link to="/partidas" className="inline-block mt-3 text-xs font-sport uppercase font-bold tracking-wider text-brandPink hover:underline">
          Ver todas as partidas →
        </Link>
      </div>
    );
  }

  return (
    <>
      <div className="rounded-2xl border border-brandBorder bg-[#111722]/90 backdrop-blur-md p-4 sm:p-6 shadow-xl flex flex-col h-full">
        {/* Header */}
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Calendar size={18} className="text-[#FF087F]" />
            <h3 className="font-sport text-base sm:text-lg font-bold text-textPrimary uppercase tracking-wider">
              Última Rodada
            </h3>
            {ultimaRodada?.data && (
              <span className="text-[10px] font-sport uppercase font-bold text-brandMuted bg-surfaceElevated border border-brandBorder px-2 py-0.5 rounded-full">
                {formatDate(ultimaRodada.data)}
              </span>
            )}
          </div>
          <Link
            to="/partidas"
            className="text-xs font-sport uppercase tracking-wider font-bold text-brandMuted hover:text-brandPink flex items-center gap-1 transition-colors"
          >
            Ver todos <ArrowRight size={12} />
          </Link>
        </div>

        {/* Lista de Partidas */}
        <div className="space-y-2 flex-1 overflow-y-auto max-h-[380px] pr-1 scrollbar-thin scrollbar-thumb-white/10">
          {partidas.map((match, idx) => {
            const winA = match.placarA > match.placarB;
            const winB = match.placarB > match.placarA;

            return (
              <motion.div
                key={match.id}
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: idx * 0.03 }}
                whileHover={{ scale: 1.01 }}
                onClick={() => setSelectedMatchId(match.id)}
                className="flex items-center justify-between p-2.5 sm:p-3 rounded-xl border border-brandBorder/60 bg-[#080B12]/60 hover:bg-[#1C2635] hover:border-brandPink/30 transition-all cursor-pointer"
              >
                {/* Time A */}
                <div className="flex items-center gap-2 flex-1 min-w-0 justify-end">
                  <span
                    className={`font-sport uppercase tracking-wide text-xs sm:text-sm truncate ${
                      winA ? 'text-[#A3FF12] font-black' : 'text-brandMuted font-bold'
                    }`}
                  >
                    {match.timeA.nome}
                  </span>
                  {match.timeA.logo ? (
                    <img
                      src={match.timeA.logo}
                      alt={match.timeA.nome}
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-contain shrink-0 bg-black/40 p-0.5"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-[#1C2635] flex items-center justify-center text-[9px] font-sport font-bold text-textPrimary shrink-0">
                      {match.timeA.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                {/* Placar Central */}
                <div className="px-3 sm:px-4 py-1 mx-2 rounded-lg bg-[#080B12] border border-brandBorder shrink-0 font-sport font-black text-sm sm:text-base flex items-center gap-2">
                  <span className={winA ? 'text-[#A3FF12]' : 'text-textPrimary'}>{match.placarA}</span>
                  <span className="text-brandMuted text-xs font-sans">x</span>
                  <span className={winB ? 'text-[#A3FF12]' : 'text-textPrimary'}>{match.placarB}</span>
                </div>

                {/* Time B */}
                <div className="flex items-center gap-2 flex-1 min-w-0 justify-start">
                  {match.timeB.logo ? (
                    <img
                      src={match.timeB.logo}
                      alt={match.timeB.nome}
                      className="w-6 h-6 sm:w-7 sm:h-7 rounded-full object-contain shrink-0 bg-black/40 p-0.5"
                    />
                  ) : (
                    <div className="w-6 h-6 rounded-full bg-[#1C2635] flex items-center justify-center text-[9px] font-sport font-bold text-textPrimary shrink-0">
                      {match.timeB.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <span
                    className={`font-sport uppercase tracking-wide text-xs sm:text-sm truncate ${
                      winB ? 'text-[#A3FF12] font-black' : 'text-brandMuted font-bold'
                    }`}
                  >
                    {match.timeB.nome}
                  </span>
                </div>
              </motion.div>
            );
          })}
        </div>

        {/* Footer Link */}
        <div className="pt-3 mt-3 border-t border-white/5 text-center">
          <Link
            to="/partidas"
            className="text-xs font-bold text-cyan-400 hover:underline uppercase tracking-wider inline-flex items-center gap-1.5"
          >
            Ver todos os resultados da rodada <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Modal de Detalhes da Partida ao Clicar */}
      {selectedMatchId && (
        <MatchDetailModal
          partida={partidas.find((p) => p.id === selectedMatchId) || { id: selectedMatchId }}
          matchId={selectedMatchId}
          onClose={() => setSelectedMatchId(null)}
        />
      )}
    </>
  );
};
