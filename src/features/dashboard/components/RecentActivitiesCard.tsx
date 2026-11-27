// Arquivo: src/features/dashboard/components/RecentActivitiesCard.tsx
// Feed cronológico de atividades e eventos recentes do ecossistema FutLendas
import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { Clock, Trophy, Award, Zap, Shield, ChevronRight } from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';

interface RecentActivitiesCardProps {
  ultimaRodada?: {
    data: string | null;
    campeonato_nome: string | null;
    partidas: Array<{
      id: number;
      placarA: number;
      placarB: number;
      timeA: { nome: string; logo: string | null };
      timeB: { nome: string; logo: string | null };
    }>;
  };
  destaques?: {
    mvp: { nome: string; total: string | number } | null;
    pe_de_rato: { nome: string; total: string | number } | null;
  };
  momentos?: {
    maior_goleada: string | null;
    jogo_mais_gols: string | null;
  } | null;
  className?: string;
}

export const RecentActivitiesCard = memo(function RecentActivitiesCard({
  ultimaRodada,
  destaques,
  momentos,
  className,
}: RecentActivitiesCardProps) {
  // Construir itens dinâmicos do feed
  const activities: Array<{
    id: string;
    type: 'match' | 'mvp' | 'milestone' | 'general';
    title: string;
    description: string;
    tag: string;
    time: string;
    icon: React.ReactNode;
    color: string;
  }> = [];

  // Partidas recentes
  if (ultimaRodada?.partidas && ultimaRodada.partidas.length > 0) {
    const p1 = ultimaRodada.partidas[0];
    activities.push({
      id: 'match-1',
      type: 'match',
      title: `${p1.timeA?.nome || 'Time A'} ${p1.placarA} x ${p1.placarB} ${p1.timeB?.nome || 'Time B'}`,
      description: `Partida finalizada pela rodada de ${ultimaRodada.campeonato_nome || 'campeonato'}`,
      tag: 'Partida',
      time: ultimaRodada.data ? new Date(ultimaRodada.data).toLocaleDateString('pt-BR') : 'Recente',
      icon: <Shield size={14} className="text-[#38BDF8]" />,
      color: '#38BDF8',
    });

    if (ultimaRodada.partidas.length > 1) {
      const p2 = ultimaRodada.partidas[1];
      activities.push({
        id: 'match-2',
        type: 'match',
        title: `${p2.timeA?.nome || 'Time A'} ${p2.placarA} x ${p2.placarB} ${p2.timeB?.nome || 'Time B'}`,
        description: 'Confronto finalizado com súmula oficial registrada',
        tag: 'Partida',
        time: ultimaRodada.data ? new Date(ultimaRodada.data).toLocaleDateString('pt-BR') : 'Recente',
        icon: <Shield size={14} className="text-[#38BDF8]" />,
        color: '#38BDF8',
      });
    }
  }

  // MVP da rodada
  if (destaques?.mvp) {
    activities.push({
      id: 'mvp',
      type: 'mvp',
      title: `${destaques.mvp.nome} eleito Craque da Rodada`,
      description: `Com pontuação de destaque (${destaques.mvp.total} pts) na rodada`,
      tag: 'MVP',
      time: 'Concluído',
      icon: <Trophy size={14} className="text-[#A3FF12]" />,
      color: '#A3FF12',
    });
  }

  // Momento / Maior Goleada
  if (momentos?.maior_goleada) {
    activities.push({
      id: 'moment',
      type: 'milestone',
      title: 'Maior Goleada Registrada',
      description: momentos.maior_goleada,
      tag: 'Destaque',
      time: 'Temporada',
      icon: <Zap size={14} className="text-[#FF087F]" />,
      color: '#FF087F',
    });
  }

  // Jogo com mais gols
  if (momentos?.jogo_mais_gols) {
    activities.push({
      id: 'high-score-game',
      type: 'general',
      title: 'Chuva de Gols',
      description: momentos.jogo_mais_gols,
      tag: 'Estatística',
      time: 'Temporada',
      icon: <Award size={14} className="text-[#F59E0B]" />,
      color: '#F59E0B',
    });
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={cn(
        'rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 flex flex-col justify-between shadow-lg',
        className,
      )}
    >
      {/* Cabeçalho */}
      <div className="flex items-center justify-between pb-3 border-b border-[#273244]/60">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/20">
            <Clock size={16} className="text-[#38BDF8]" />
          </div>
          <div>
            <h3 className="font-sport text-sm sm:text-base font-black uppercase tracking-wider text-[#F4F6FA]">
              Atividades Recentes
            </h3>
            <span className="text-[10px] font-sans text-[#9AA7B8]">
              Atualizações e eventos da comunidade
            </span>
          </div>
        </div>

        <Link
          to="/partidas"
          className="text-[10px] font-sport font-bold uppercase tracking-wider text-brandPink hover:text-white transition-colors flex items-center gap-1"
        >
          Ver Todas <ChevronRight size={12} />
        </Link>
      </div>

      {/* Lista de Atividades ou Estado Vazio */}
      {activities.length > 0 ? (
        <div className="divide-y divide-[#273244]/50 my-2">
          {activities.slice(0, 4).map((item) => (
            <div key={item.id} className="py-2.5 first:pt-1 last:pb-1 flex items-start gap-3">
              <div
                className="flex h-8 w-8 items-center justify-center rounded-xl shrink-0 mt-0.5"
                style={{
                  backgroundColor: `${item.color}15`,
                  border: `1px solid ${item.color}30`,
                }}
              >
                {item.icon}
              </div>

              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <span className="font-sport text-xs font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                    {item.title}
                  </span>
                  <span className="text-[9px] font-sans text-[#9AA7B8] shrink-0">
                    {item.time}
                  </span>
                </div>
                <p className="font-sans text-[11px] text-[#9AA7B8] truncate mt-0.5">
                  {item.description}
                </p>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center py-8 text-[#9AA7B8] text-center px-4">
          <Clock size={24} className="mb-2 opacity-30 text-[#38BDF8]" />
          <p className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
            Nenhuma atividade recente registrada
          </p>
          <span className="font-sans text-[11px] text-[#9AA7B8]/60 mt-1">
            Resultados de jogos e premiações aparecerão aqui em tempo real
          </span>
        </div>
      )}

      {/* Rodapé do Card */}
      <div className="pt-2.5 border-t border-[#273244]/60 flex items-center justify-between text-[10px] text-[#9AA7B8]">
        <span className="flex items-center gap-1.5">
          <span className="h-1.5 w-1.5 rounded-full bg-[#22C55E] animate-pulse" />
          Feed em tempo real sincronizado
        </span>
        <span className="font-sport font-bold uppercase tracking-wider text-[#9AA7B8]">
          FutLendas Live
        </span>
      </div>
    </motion.div>
  );
});

export default RecentActivitiesCard;
