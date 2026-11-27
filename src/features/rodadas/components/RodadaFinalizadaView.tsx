// Arquivo: src/features/rodadas/components/RodadaFinalizadaView.tsx
import * as React from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion } from 'framer-motion';
import { Trophy, Users, Loader2, FileText, ArrowRight, Edit3 } from 'lucide-react';
import api from '@/api';
import { cn } from '@/lib/utils';
import { getTeamConfig } from '../config/teamColors';
import { RachaoPartidaReviewModal } from './RachaoPartidaReviewModal';
import { useAuth } from '@/hooks/useAuth';

export function RodadaFinalizadaView({ rodadaId }: { rodadaId: number }) {
  const { isAdmin } = useAuth();
  const [selectedPartidaId, setSelectedPartidaId] = React.useState<number | null>(null);

  const { data: partidas, isLoading } = useQuery({
    queryKey: ['rodada', rodadaId, 'partidas'],
    queryFn: async () => (await api.get(`/campeonatos/rodada/${rodadaId}/partidas`)).data,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <p className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
          Carregando histórico das partidas...
        </p>
      </div>
    );
  }

  if (!partidas || partidas.length === 0) {
    return (
      <div className="flex min-h-[240px] items-center justify-center">
        <div className="text-center p-8 rounded-2xl border border-[#273244] bg-[#161F2E]/60 max-w-md w-full">
          <Users className="mx-auto mb-3 h-10 w-10 text-[#9AA7B8]/40" />
          <h4 className="text-white font-sport font-black uppercase text-base tracking-wider mb-1">
            Nenhuma Partida Realizada
          </h4>
          <p className="text-xs text-[#9AA7B8]">
            Não foram encontradas partidas registradas para este rachão.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header com Badge de Total de Partidas */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[#161F2E] border border-[#273244]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center">
            <Trophy className="h-5 w-5 text-emerald-400" />
          </div>
          <div>
            <span className="text-white font-sport font-black uppercase text-base sm:text-lg tracking-wider block">
              {partidas.length} confrontos finalizados
            </span>
            <span className="text-xs text-[#9AA7B8]">
              Clique em qualquer partida para ver os detalhes da súmula, autores dos gols e cartões.
            </span>
          </div>
        </div>

        {isAdmin && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#FF087F]/10 border border-[#FF087F]/30 text-[#FF087F] text-xs font-sport uppercase font-bold tracking-wider">
            <Edit3 className="w-3.5 h-3.5" />
            Edição de Súmula e Substituições Liberada
          </div>
        )}
      </div>

      {/* Grid de Partidas */}
      <div className="grid gap-4 md:grid-cols-2">
        {partidas.map((p: any, index: number) => {
          const isTime1Winner = p.placar_timeA > p.placar_timeB;
          const isTime2Winner = p.placar_timeB > p.placar_timeA;
          const isEmpate = p.placar_timeA === p.placar_timeB;

          const teamAConfig = getTeamConfig(p.nome_timeA || 'Time A');
          const teamBConfig = getTeamConfig(p.nome_timeB || 'Time B');

          const logoA = p.timeA_logo_url || teamAConfig.logo;
          const logoB = p.timeB_logo_url || teamBConfig.logo;

          return (
            <motion.div
              key={p.id}
              initial={{ opacity: 0, y: 15 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.05 }}
              onClick={() => setSelectedPartidaId(p.id)}
              className="group rounded-2xl border border-[#273244] bg-[#161F2E] p-5 hover:border-[#FF087F]/60 hover:bg-[#1C2635] transition-all cursor-pointer shadow-lg relative overflow-hidden flex flex-col justify-between"
            >
              {/* Efeito Glow no Hover */}
              <div className="absolute top-0 right-0 w-32 h-32 bg-[#FF087F]/5 rounded-full blur-2xl group-hover:bg-[#FF087F]/10 transition-all pointer-events-none" />

              <div>
                {/* Cabeçalho do Card */}
                <div className="flex items-center justify-between pb-3 mb-3 border-b border-[#273244]/60">
                  <span className="text-[11px] font-sport font-black uppercase tracking-wider text-[#9AA7B8]">
                    Partida #{index + 1}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-black/40 text-emerald-400 border border-emerald-500/20 uppercase font-bold">
                    Finalizada
                  </span>
                </div>

                {/* Confronto / Placar */}
                <div className="flex items-center justify-between gap-3">
                  {/* Time A */}
                  <div className={cn(
                    "flex items-center gap-3 flex-1 justify-end min-w-0 transition-transform",
                    isTime1Winner && "scale-[1.02]"
                  )}>
                    <div className="text-right min-w-0">
                      <span className={cn(
                        "font-sport font-black uppercase text-sm sm:text-base block truncate tracking-wide",
                        isTime1Winner ? "text-[#A3FF12]" : "text-white"
                      )}>
                        {p.nome_timeA}
                      </span>
                      {isTime1Winner && (
                        <span className="text-[10px] font-sport font-black uppercase text-emerald-400 tracking-wider">
                          VENCEDOR
                        </span>
                      )}
                    </div>
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden border-2 flex-shrink-0 bg-[#0C1017] p-1 shadow-md",
                      isTime1Winner ? "border-emerald-500/60" : "border-[#273244]"
                    )}>
                      <img src={logoA} alt={p.nome_timeA} className="w-full h-full object-contain" />
                    </div>
                  </div>

                  {/* Placar Central */}
                  <div className={cn(
                    "px-4 py-2 rounded-xl font-sport font-black text-2xl sm:text-3xl min-w-[90px] text-center border shadow-inner flex items-center justify-center gap-2",
                    isEmpate
                      ? "bg-amber-500/10 border-amber-500/30 text-amber-300"
                      : "bg-[#0C1017] border-[#273244] text-white"
                  )}>
                    <span>{p.placar_timeA}</span>
                    <span className="text-[#FF087F] text-lg font-bold">×</span>
                    <span>{p.placar_timeB}</span>
                  </div>

                  {/* Time B */}
                  <div className={cn(
                    "flex items-center gap-3 flex-1 justify-start min-w-0 transition-transform",
                    isTime2Winner && "scale-[1.02]"
                  )}>
                    <div className={cn(
                      "w-12 h-12 rounded-xl flex items-center justify-center overflow-hidden border-2 flex-shrink-0 bg-[#0C1017] p-1 shadow-md",
                      isTime2Winner ? "border-emerald-500/60" : "border-[#273244]"
                    )}>
                      <img src={logoB} alt={p.nome_timeB} className="w-full h-full object-contain" />
                    </div>
                    <div className="text-left min-w-0">
                      <span className={cn(
                        "font-sport font-black uppercase text-sm sm:text-base block truncate tracking-wide",
                        isTime2Winner ? "text-[#A3FF12]" : "text-white"
                      )}>
                        {p.nome_timeB}
                      </span>
                      {isTime2Winner && (
                        <span className="text-[10px] font-sport font-black uppercase text-emerald-400 tracking-wider">
                          VENCEDOR
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              </div>

              {/* Ação Inferior: Ver Súmula & Detalhes */}
              <div className="mt-4 pt-3 border-t border-[#273244]/60 flex items-center justify-between text-xs">
                <span className="text-[#9AA7B8] font-sport uppercase tracking-wider text-[11px] flex items-center gap-1.5">
                  <FileText className="w-3.5 h-3.5 text-[#FF087F]" />
                  {isAdmin ? 'Revisar súmula e atletas' : 'Ver súmula completa'}
                </span>

                <div className="inline-flex items-center gap-1 text-[#FF087F] group-hover:text-white font-sport font-black uppercase tracking-wider text-xs transition-colors">
                  <span>Abrir</span>
                  <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>

      {/* Modal Interativo de Visualização, Revisão e Substituição de Jogadores */}
      <RachaoPartidaReviewModal
        isOpen={!!selectedPartidaId}
        onClose={() => setSelectedPartidaId(null)}
        partidaId={selectedPartidaId}
        rodadaId={rodadaId}
      />
    </div>
  );
}
