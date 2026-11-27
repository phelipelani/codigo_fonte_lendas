// Arquivo: src/features/perfil/components/VestiarioHeader.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Crown, Sparkles } from 'lucide-react';
import { NotificacoesSino } from '@/features/notificacoes/components/NotificacoesSino';
import logoLendas from '@/assets/Logo.webp';

interface VestiarioHeaderProps {
  nomeJogador: string;
  userRole?: string;
  onOpenCustomizer?: () => void;
  onOpenShare?: () => void;
}

export const VestiarioHeader: React.FC<VestiarioHeaderProps> = ({
  nomeJogador,
  userRole,
  onOpenCustomizer,
  onOpenShare,
}) => {
  const primeiroNome = (nomeJogador || 'CRAQUE').trim().split(' ')[0].toUpperCase();

  return (
    <motion.header
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative w-full flex flex-col gap-2 pt-2 pb-4 border-b border-[#273244]/80"
    >
      {/* Barra superior de status e identificação rápida */}
      <div className="flex items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          <img
            src={logoLendas}
            alt="FutLendas"
            className="h-8 sm:h-9 w-auto drop-shadow-[0_0_12px_rgba(255,8,127,0.4)]"
          />
          <div className="flex items-center gap-1.5">
            <span className="font-sport text-lg sm:text-xl font-black uppercase tracking-wider text-[#F4F6FA]">
              FUT<span className="text-[#FF087F]">LENDAS</span>
            </span>
            {userRole === 'admin' && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-[10px] font-sport font-black uppercase tracking-wider">
                <Crown size={11} className="fill-amber-400" /> Admin
              </span>
            )}
          </div>
        </div>

        {/* Notificações e atalhos rápidos */}
        <div className="flex items-center gap-2">
          <NotificacoesSino />
        </div>
      </div>

      {/* Saudação de Impacto Oficial VESTIÁRIO com efeito Graffiti */}
      <div className="relative mt-2 flex flex-col sm:flex-row sm:items-end justify-between gap-2 overflow-hidden">
        <div>
          <h1 className="font-sport text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-wider text-[#F4F6FA] leading-none">
            FALA, <span className="text-[#FF087F] drop-shadow-[0_0_15px_rgba(255,8,127,0.5)]">{primeiroNome}!</span>
          </h1>
          <div className="flex items-center gap-2 mt-1">
            <div className="h-1 w-8 rounded-full bg-[#FF087F]" />
            <p className="font-sport text-xs sm:text-sm font-bold uppercase tracking-[0.2em] text-[#9AA7B8]">
              SEU VESTIÁRIO
            </p>
          </div>
        </div>

        {/* Graffiti urbano decorativo no canto direito */}
        <div className="hidden sm:flex items-center gap-1.5 text-right opacity-80 select-none">
          <span className="font-sport text-xs font-black uppercase tracking-widest text-[#A3FF12] bg-[#A3FF12]/10 border border-[#A3FF12]/30 px-2.5 py-1 rounded-lg">
            AQUI NASCEM LENDAS 👑
          </span>
        </div>
      </div>
    </motion.header>
  );
};
