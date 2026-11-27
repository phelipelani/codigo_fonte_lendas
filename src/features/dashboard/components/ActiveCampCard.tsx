// Arquivo: src/features/dashboard/components/ActiveCampCard.tsx
// Card de Classificação da Temporada Atual do FutLendas
import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Trophy, ChevronRight, AlertCircle, RefreshCw, Inbox } from 'lucide-react';
import { Skeleton } from '@/components/ui/Skeleton';
import api from '@/api';
import { cn } from '@/lib/utils';

interface ActiveCampCardProps {
  camp: {
    id: number;
    nome: string;
    formato?: string;
    rodada_atual?: number | null;
  } | null;
  className?: string;
}

const ClassificacaoRow = React.memo(function ClassificacaoRow({
  item,
  index,
}: {
  item: any;
  index: number;
}) {
  const isLeader = index === 0;

  return (
    <div
      className={cn(
        'grid grid-cols-[1.5rem_1fr_2rem_2rem_2rem] gap-x-2 items-center px-2.5 py-1.5 rounded-xl transition-all',
        isLeader
          ? 'bg-[#A3FF12]/[0.07] border-l-2 border-l-[#A3FF12]'
          : index === 1
          ? 'border-l-2 border-l-[#38BDF8]/60 bg-[#1C2635]/40'
          : index === 2
          ? 'border-l-2 border-l-[#F59E0B]/60 bg-[#1C2635]/20'
          : 'hover:bg-[#1C2635]/30',
      )}
    >
      {/* Posição */}
      <span
        className={cn(
          'font-sport text-xs font-black text-center',
          isLeader
            ? 'text-[#A3FF12]'
            : index === 1
            ? 'text-[#38BDF8]'
            : index === 2
            ? 'text-[#F59E0B]'
            : 'text-[#9AA7B8]',
        )}
      >
        {item.posicao ?? index + 1}º
      </span>

      {/* Escudo + Nome do Time */}
      <div className="flex items-center gap-2 min-w-0">
        {item.logo_url ? (
          <img
            src={item.logo_url}
            alt={item.nome}
            className="w-5 h-5 rounded-md object-contain shrink-0"
            loading="lazy"
          />
        ) : (
          <div className="w-5 h-5 rounded-md bg-[#1C2635] border border-[#273244] flex items-center justify-center shrink-0">
            <span className="font-sport text-[8px] font-bold text-[#9AA7B8]">
              {item.nome?.substring(0, 2).toUpperCase() || 'TL'}
            </span>
          </div>
        )}
        <span
          className={cn(
            'font-sport text-xs uppercase tracking-wider truncate',
            isLeader ? 'font-black text-[#F4F6FA]' : 'font-bold text-[#F4F6FA]/80',
          )}
        >
          {item.nome}
        </span>
      </div>

      {/* Pontos */}
      <span
        className={cn(
          'font-sport text-xs font-black text-center tabular-nums',
          isLeader ? 'text-[#A3FF12]' : 'text-[#F4F6FA]',
        )}
      >
        {item.pontos}
      </span>

      {/* Jogos */}
      <span className="font-sport text-[11px] font-bold text-center text-[#9AA7B8] tabular-nums">
        {item.jogos}
      </span>

      {/* Saldo de Gols */}
      <span
        className={cn(
          'font-sport text-[11px] font-black text-center tabular-nums',
          (item.saldo_gols ?? 0) > 0
            ? 'text-[#22C55E]'
            : (item.saldo_gols ?? 0) < 0
            ? 'text-[#EF4444]'
            : 'text-[#9AA7B8]',
        )}
      >
        {(item.saldo_gols ?? 0) > 0
          ? `+${item.saldo_gols}`
          : item.saldo_gols ?? 0}
      </span>
    </div>
  );
});

export const ActiveCampCard = React.memo(function ActiveCampCard({
  camp,
  className,
}: ActiveCampCardProps) {
  const {
    data: tabela,
    isLoading,
    isError,
    refetch,
  } = useQuery({
    queryKey: ['campeonato', camp?.id, 'classificacao-dash'],
    queryFn: async () => {
      if (!camp?.id) return [];
      const res = await api.get(`/campeonatos/${camp.id}/classificacao`);
      return res.data;
    },
    enabled: Boolean(camp?.id),
    staleTime: 1000 * 60 * 3,
  });

  if (!camp) {
    return null;
  }

  const top5 = Array.isArray(tabela) ? tabela.slice(0, 5) : [];
  const hasData = top5.length > 0;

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
        <div className="flex items-center gap-2.5 min-w-0">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-yellow-500/10 border border-yellow-500/20 shrink-0">
            <Trophy size={16} className="text-yellow-400" />
          </div>
          <div className="min-w-0">
            <h3 className="font-sport text-sm sm:text-base font-black uppercase tracking-wider text-[#F4F6FA] truncate">
              Classificação da Temporada
            </h3>
            <span className="text-[10px] font-sans text-[#9AA7B8] truncate block">
              {camp.nome} • {camp.formato || 'Fase de Pontos'}
            </span>
          </div>
        </div>

        <Link
          to={`/campeonatos/${camp.id}`}
          className="text-[10px] font-sport font-bold uppercase tracking-wider text-brandPink hover:text-white transition-colors shrink-0 flex items-center gap-1"
        >
          Tabela Completa <ChevronRight size={12} />
        </Link>
      </div>

      {/* Conteúdo Central */}
      <div className="my-2 space-y-1">
        {/* 1. Estado de Carregamento */}
        {isLoading && (
          <div className="py-2 space-y-1.5">
            {[...Array(5)].map((_, i) => (
              <Skeleton key={i} className="h-7 w-full rounded-lg" />
            ))}
          </div>
        )}

        {/* 2. Estado de Falha na Requisição */}
        {!isLoading && isError && (
          <div className="flex flex-col items-center justify-center py-6 px-4 text-center rounded-xl bg-red-500/5 border border-red-500/20 my-1">
            <AlertCircle size={22} className="text-[#EF4444] mb-2" />
            <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#EF4444]">
              Falha ao carregar classificação
            </p>
            <p className="font-sans text-[11px] text-[#9AA7B8] mt-0.5">
              Não foi possível obter os dados da tabela no servidor
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1C2635] border border-[#273244] text-[10px] font-sport font-bold uppercase tracking-wider text-[#F4F6FA] hover:text-[#A3FF12] hover:border-[#A3FF12]/40 transition-colors"
            >
              <RefreshCw size={11} /> Tentar novamente
            </button>
          </div>
        )}

        {/* 3. Estado de Resposta Válida sem Dados */}
        {!isLoading && !isError && !hasData && (
          <div className="flex flex-col items-center justify-center py-7 px-4 text-center rounded-xl bg-[#1C2635]/20 border border-[#273244]/40 my-1">
            <Inbox size={24} className="text-[#9AA7B8]/40 mb-2" />
            <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#9AA7B8]">
              Nenhuma classificação disponível para este campeonato
            </p>
            <span className="font-sans text-[11px] text-[#9AA7B8]/60 mt-1">
              As pontuações serão computadas assim que as partidas forem disputadas
            </span>
          </div>
        )}

        {/* 4. Estado de Resposta Válida com Dados */}
        {!isLoading && !isError && hasData && (
          <>
            {/* Cabeçalho das Colunas */}
            <div className="grid grid-cols-[1.5rem_1fr_2rem_2rem_2rem] gap-x-2 px-2.5 pb-1 border-b border-[#273244]/40">
              <span className="font-sport text-[9px] font-black uppercase tracking-wider text-[#9AA7B8] text-center">
                #
              </span>
              <span className="font-sport text-[9px] font-black uppercase tracking-wider text-[#9AA7B8]">
                Time
              </span>
              <span className="font-sport text-[9px] font-black uppercase tracking-wider text-[#9AA7B8] text-center">
                P
              </span>
              <span className="font-sport text-[9px] font-black uppercase tracking-wider text-[#9AA7B8] text-center">
                J
              </span>
              <span className="font-sport text-[9px] font-black uppercase tracking-wider text-[#9AA7B8] text-center">
                SG
              </span>
            </div>

            {top5.map((item: any, i: number) => (
              <ClassificacaoRow
                key={item.time_id ?? item.id ?? i}
                item={item}
                index={i}
              />
            ))}
          </>
        )}
      </div>

      {/* Rodapé */}
      <div className="pt-2.5 border-t border-[#273244]/60 flex items-center justify-between text-[10px] text-[#9AA7B8]">
        {hasData ? (
          <>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#A3FF12]" />
              Zona de Classificação Direta
            </span>
            <span className="font-sport font-bold uppercase tracking-wider text-[#9AA7B8]">
              G4 Ativo
            </span>
          </>
        ) : (
          <>
            <span className="flex items-center gap-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#9AA7B8]/40" />
              Aguardando rodadas
            </span>
            <span className="font-sport font-bold uppercase tracking-wider text-[#9AA7B8]">
              Temporada Ativa
            </span>
          </>
        )}
      </div>
    </motion.div>
  );
});

export default ActiveCampCard;
