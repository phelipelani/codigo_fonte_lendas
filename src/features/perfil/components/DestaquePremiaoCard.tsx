// Arquivo: src/features/perfil/components/DestaquePremiaoCard.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Crown, Star, Users, Trophy, Award } from 'lucide-react';

interface DestaquePremiaoCardProps {
  mvpsSemanais?: number;
  melhorDupla?: {
    nome: string;
    total: number;
  } | null;
  titulos?: any[];
  premios?: any[];
}

export const DestaquePremiaoCard: React.FC<DestaquePremiaoCardProps> = ({
  mvpsSemanais = 0,
  melhorDupla,
  titulos = [],
  premios = [],
}) => {
  // Determina o destaque principal: MVPs > Melhor Dupla > Título > Conquistas Gerais
  const hasMvps = mvpsSemanais > 0;
  const hasDupla = !!melhorDupla && (melhorDupla.total || 0) > 0;
  const hasTitulos = titulos.length > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-3xl bg-gradient-to-br from-[#1C1425] via-[#111722] to-[#0A101A] border border-[#273244] p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden group"
    >
      {/* Glow e luz neon de fundo */}
      <div className="pointer-events-none absolute -top-12 -right-12 w-44 h-44 rounded-full bg-[#FF087F]/20 blur-2xl" />

      {/* Header do Destaque */}
      <div className="relative z-10 flex items-center justify-between pb-3 border-b border-[#273244]/80">
        <div className="flex items-center gap-2">
          <Star size={16} className="text-[#FF087F] fill-[#FF087F]" />
          <h3 className="font-sport text-lg sm:text-xl font-black uppercase tracking-wider text-[#F4F6FA]">
            {hasMvps ? 'CRAQUE DA RODADA' : hasDupla ? 'MELHOR DUPLA' : 'RECONHECIMENTO'}
          </h3>
        </div>

        <span className="font-sport font-black uppercase text-[10px] tracking-wider px-2 py-0.5 rounded-full bg-[#FF087F]/15 border border-[#FF087F]/40 text-[#FF087F]">
          DESTAQUE
        </span>
      </div>

      {/* Conteúdo Central com Coroa Dourada Oficial */}
      <div className="relative z-10 my-auto py-5 flex flex-col items-center justify-center text-center">
        
        {hasMvps ? (
          <>
            {/* Coroa de Lenda Dourada */}
            <div className="relative mb-3 flex items-center justify-center">
              <div className="absolute inset-0 rounded-full bg-yellow-400/20 blur-xl scale-125" />
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-gradient-to-br from-yellow-400/20 to-amber-600/30 border-2 border-yellow-400/50 shadow-[0_0_25px_rgba(250,204,21,0.4)] flex items-center justify-center">
                <Crown size={38} className="text-yellow-400 fill-yellow-400 drop-shadow-md" />
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-sport text-3xl sm:text-4xl font-black text-yellow-400 leading-none block drop-shadow-md">
                {mvpsSemanais} {mvpsSemanais === 1 ? 'MVP' : 'MVPs'}
              </span>
              <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#9AA7B8]">
                Craque Eleito da Rodada
              </p>
            </div>
          </>
        ) : hasDupla ? (
          <>
            <div className="relative mb-3 flex items-center justify-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#38BDF8]/15 border-2 border-[#38BDF8]/40 shadow-[0_0_20px_rgba(56,189,248,0.3)] flex items-center justify-center">
                <Users size={34} className="text-[#38BDF8]" />
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-sport text-2xl sm:text-3xl font-black text-[#38BDF8] leading-none block">
                {melhorDupla?.nome}
              </span>
              <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#9AA7B8]">
                {melhorDupla?.total} gols construídos juntos
              </p>
            </div>
          </>
        ) : (
          <>
            <div className="relative mb-3 flex items-center justify-center">
              <div className="w-16 h-16 sm:w-20 sm:h-20 rounded-2xl bg-[#A3FF12]/15 border-2 border-[#A3FF12]/40 shadow-[0_0_20px_rgba(163,255,18,0.3)] flex items-center justify-center">
                <Trophy size={34} className="text-[#A3FF12]" />
              </div>
            </div>

            <div className="space-y-1">
              <span className="font-sport text-2xl sm:text-3xl font-black text-white leading-none block">
                EM BUSCA DO TOPO
              </span>
              <p className="text-xs text-[#9AA7B8] font-sans">
                Dispute partidas e ganhe destaque no Hall da Fama oficial.
              </p>
            </div>
          </>
        )}

      </div>

      {/* Rodapé do Card */}
      <div className="relative z-10 pt-3 border-t border-[#273244]/80 flex items-center justify-between text-xs text-[#9AA7B8]">
        <span className="font-sport uppercase text-[11px] tracking-wider">
          {hasTitulos ? `${titulos.length} Título(s) de Taça` : 'FutLendas Hall of Fame'}
        </span>
        <span className="font-sport font-bold uppercase text-[11px] text-[#A3FF12]">
          OFICIAL ★
        </span>
      </div>
    </motion.div>
  );
};
