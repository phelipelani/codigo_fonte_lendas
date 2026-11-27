import React from 'react';
import { motion } from 'framer-motion';
import { Trophy, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';

interface Props {
  camp?: {
    id: number;
    nome: string;
    formato: string;
    status: string;
    rodada_atual: number | null;
    total_rodadas: number;
    lider: {
      time_id: number;
      nome: string;
      escudo: string | null;
      pontos: number;
    } | null;
    partidas_ultima_rodada: number;
  } | null;
}

export const CurrentCompetitionHero: React.FC<Props> = ({ camp }) => {
  if (!camp) {
    return (
      <div className="rounded-2xl border border-brandBorder bg-[#111722]/80 backdrop-blur-md p-6 text-center shadow-xl">
        <Trophy size={28} className="mx-auto text-brandMuted mb-2" />
        <p className="text-xs sm:text-sm text-brandMuted font-sans">Nenhum campeonato em andamento no momento.</p>
        <Link to="/campeonatos" className="inline-block mt-3 text-xs font-sport uppercase font-bold tracking-wider text-brandPink hover:underline">
          Ver Campeonatos →
        </Link>
      </div>
    );
  }

  const rodadaTexto = camp.rodada_atual !== null
    ? `${String(camp.rodada_atual).padStart(2, '0')} / ${String(camp.total_rodadas).padStart(2, '0')}`
    : `${camp.total_rodadas} rodadas`;

  return (
    <Link to={`/campeonatos/${camp.id}`}>
      <motion.div
        initial={{ opacity: 0, y: 15 }}
        animate={{ opacity: 1, y: 0 }}
        whileHover={{ scale: 1.005 }}
        whileTap={{ scale: 0.99 }}
        className="relative overflow-hidden rounded-2xl border border-brandBorder bg-gradient-to-r from-[#111722] via-[#1C2635] to-[#111722] p-5 sm:p-6 shadow-xl group hover:border-brandPink/40 transition-all duration-300"
      >
        {/* Glow de fundo */}
        <div className="absolute top-0 right-1/4 w-80 h-32 bg-brandPink/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4 sm:gap-6">
          {/* Lado Esquerdo: Troféu, Nome, Status */}
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 sm:w-16 sm:h-16 rounded-2xl bg-[#FF087F]/15 border border-[#FF087F]/30 flex items-center justify-center shrink-0 shadow-lg shadow-[#FF087F]/15">
              <Trophy size={28} className="text-[#FF087F] drop-shadow-md" />
            </div>
            <div>
              <div className="flex items-center gap-2 mb-1">
                <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-danger/15 border border-danger/30 text-[10px] font-sport font-black uppercase tracking-wider text-danger">
                  <span className="w-1.5 h-1.5 rounded-full bg-danger animate-pulse" />
                  AO VIVO
                </span>
                <span className="text-xs text-brandMuted font-sans font-medium uppercase">{camp.formato}</span>
              </div>
              <h2 className="font-sport text-2xl sm:text-3xl font-black uppercase tracking-wide text-textPrimary group-hover:text-brandPink transition-colors leading-tight">
                {camp.nome}
              </h2>
            </div>
          </div>

          {/* Lado Direito / Centro: Rodada Atual + Líder + Última Rodada */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3 sm:gap-6 pt-3 md:pt-0 border-t md:border-t-0 border-brandBorder/60 items-center">
            {/* Bloco Rodada Atual */}
            <div className="bg-[#080B12]/60 rounded-xl border border-brandBorder p-3 text-center sm:text-left">
              <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-brandMuted">Rodada Atual</p>
              <p className="font-sport text-lg sm:text-xl font-black text-textPrimary tracking-wide">{rodadaTexto}</p>
            </div>

            {/* Bloco Líder Atual */}
            {camp.lider && (
              <div className="bg-[#080B12]/60 rounded-xl border border-brandBorder p-3 flex items-center gap-2.5">
                {camp.lider.escudo ? (
                  <img src={camp.lider.escudo} alt={camp.lider.nome} className="w-8 h-8 rounded-full object-contain shrink-0 bg-black/40 p-0.5" />
                ) : (
                  <div className="w-8 h-8 rounded-full bg-[#1C2635] flex items-center justify-center text-xs font-sport font-bold text-textPrimary shrink-0">
                    {camp.lider.nome.slice(0, 2).toUpperCase()}
                  </div>
                )}
                <div className="min-w-0">
                  <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-brandMuted">Líder</p>
                  <p className="font-sport text-sm font-bold text-textPrimary uppercase truncate">{camp.lider.nome}</p>
                  <p className="font-sport text-xs font-bold text-[#A3FF12]">{camp.lider.pontos} pts</p>
                </div>
              </div>
            )}

            {/* Bloco Partidas Última Rodada */}
            <div className="col-span-2 sm:col-span-1 bg-[#080B12]/60 rounded-xl border border-brandBorder p-3 text-center sm:text-left flex items-center justify-between sm:block">
              <div>
                <p className="text-[10px] font-sans font-bold uppercase tracking-wider text-brandMuted">Última Rodada</p>
                <p className="font-sport text-lg sm:text-xl font-black text-[#A3FF12]">{camp.partidas_ultima_rodada} partidas</p>
              </div>
              <ChevronRight size={18} className="text-brandMuted group-hover:text-brandPink group-hover:translate-x-1 transition-all md:hidden" />
            </div>
          </div>
        </div>
      </motion.div>
    </Link>
  );
};
