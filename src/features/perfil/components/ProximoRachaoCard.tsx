// Arquivo: src/features/perfil/components/ProximoRachaoCard.tsx
import React from 'react';
import { motion } from 'framer-motion';
import { Calendar, MapPin, ChevronRight, CheckCircle2, Clock, AlertCircle } from 'lucide-react';
import { Link } from 'react-router-dom';
import { usePresencaDados } from '@/features/presenca/api/presencaApi';
import { useAuth } from '@/hooks/useAuth';

export const ProximoRachaoCard: React.FC = () => {
  const { user } = useAuth();
  const { data: presencaData, isLoading } = usePresencaDados();

  const config = presencaData?.config;
  const lista = presencaData?.lista;
  const confirmados = presencaData?.jogadores?.confirmados || [];
  const pendentes = presencaData?.jogadores?.pendentes || [];
  const ausentes = presencaData?.jogadores?.ausentes || [];

  // Checar presença do usuário logado
  const currentUserId = user?.id;
  const isConfirmado = confirmados.some(
    (j) => (j.jogador_id && j.jogador_id === user?.jogadorId) || (currentUserId && j.id === currentUserId)
  );
  const isPendente = pendentes.some(
    (j) => (j.jogador_id && j.jogador_id === user?.jogadorId) || (currentUserId && j.id === currentUserId)
  );
  const isAusente = ausentes.some(
    (j) => (j.jogador_id && j.jogador_id === user?.jogadorId) || (currentUserId && j.id === currentUserId)
  );

  const localQuadra = config?.local_racha || 'QUADRA DA VILA';
  const horario = config?.horario_racha || '20:30';
  const diaSemana = config?.dia_racha ? config.dia_racha.toUpperCase() : 'SEMANAL';

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="relative w-full rounded-3xl bg-[#111722] border border-[#273244] p-5 sm:p-6 overflow-hidden shadow-xl"
    >
      {/* Background sutil de quadra noturna */}
      <div className="pointer-events-none absolute inset-0 bg-gradient-to-r from-black/80 via-[#111722]/90 to-black/60 z-0" />
      <div className="pointer-events-none absolute -bottom-10 -left-10 w-48 h-48 rounded-full bg-[#FF087F]/10 blur-3xl z-0" />

      <div className="relative z-10 flex flex-col md:flex-row items-center md:items-stretch justify-between gap-6">
        
        {/* Lado Esquerdo: Informações do Próximo Racha */}
        <div className="flex-1 flex flex-col justify-between text-center md:text-left space-y-3">
          
          <div>
            <div className="flex items-center justify-center md:justify-start gap-2 mb-1.5">
              <Calendar size={14} className="text-[#FF087F]" />
              <span className="font-sport font-black uppercase text-xs tracking-widest text-[#FF087F]">
                PRÓXIMO RACHA
              </span>
            </div>

            <div className="flex flex-wrap items-baseline justify-center md:justify-start gap-2">
              <span className="font-sport text-3xl sm:text-4xl font-black text-[#FF087F] tracking-wide">
                {diaSemana}
              </span>
              <span className="font-sport text-2xl sm:text-3xl font-black text-white">
                • {horario}
              </span>
            </div>

            <div className="flex items-center justify-center md:justify-start gap-1.5 mt-2 text-[#9AA7B8] text-xs font-sans">
              <MapPin size={14} className="text-[#A3FF12] shrink-0" />
              <span className="font-sport font-bold uppercase tracking-wider text-slate-300">
                {localQuadra}
              </span>
            </div>
          </div>

          {/* Badge de Status de Presença do Jogador */}
          <div className="flex flex-wrap items-center justify-center md:justify-start gap-3 pt-2">
            {isConfirmado ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#22C55E]/15 border border-[#22C55E]/40 text-[#22C55E] font-sport font-black uppercase text-xs tracking-wider shadow-sm">
                <CheckCircle2 size={15} /> VAGA CONFIRMADA
              </span>
            ) : isPendente ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-amber-500/15 border border-amber-500/40 text-amber-400 font-sport font-black uppercase text-xs tracking-wider shadow-sm">
                <Clock size={15} /> CONFIRMAÇÃO PENDENTE
              </span>
            ) : isAusente ? (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-red-500/15 border border-red-500/40 text-red-400 font-sport font-black uppercase text-xs tracking-wider shadow-sm">
                <AlertCircle size={15} /> AUSENTE NESTE RACHA
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8] font-sport font-black uppercase text-xs tracking-wider shadow-sm">
                <Clock size={15} /> LISTA ABERTA ({confirmados.length} CONFIRMADOS)
              </span>
            )}
          </div>

        </div>

        {/* Lado Direito: Mini Campo Tático e Ação */}
        <div className="flex flex-col sm:flex-row md:flex-col items-center justify-between gap-4 shrink-0">
          
          {/* Mini Campinho Tático em Neon Verde */}
          <div className="relative w-36 h-20 rounded-xl border border-[#A3FF12]/40 bg-[#080B12]/80 p-1 flex items-center justify-center shadow-inner">
            <div className="w-full h-full border border-dashed border-[#A3FF12]/30 rounded-lg flex items-center justify-between px-2 relative">
              {/* Linha do meio campo */}
              <div className="absolute top-0 bottom-0 left-1/2 w-px bg-[#A3FF12]/30" />
              {/* Círculo central */}
              <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-6 h-6 rounded-full border border-[#A3FF12]/30" />
              {/* Áreas */}
              <div className="w-2.5 h-8 border border-[#A3FF12]/30 border-l-0 rounded-r" />
              <div className="w-2.5 h-8 border border-[#A3FF12]/30 border-r-0 rounded-l" />
            </div>
          </div>

          {/* Botão Ver Detalhes */}
          <Link to="/racha" className="w-full sm:w-auto">
            <button className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-90 text-white font-sport font-black uppercase text-xs tracking-wider shadow-lg shadow-[#FF087F]/20 transition-all active:scale-95">
              <span>VER DETALHES</span>
              <ChevronRight size={15} />
            </button>
          </Link>

        </div>

      </div>
    </motion.div>
  );
};
