// Arquivo: src/features/dashboard/components/DashboardGoalsChart.tsx
// Gráfico de Evolução de Gols integrado ao Dashboard
import React, { memo, useState } from 'react';
import { motion } from 'framer-motion';
import { TrendingUp, Activity, AlertCircle, RefreshCw } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useQuery } from '@tanstack/react-query';
import api from '@/api';
import { Skeleton } from '@/components/ui/Skeleton';
import { cn } from '@/lib/utils';

interface DashboardGoalsChartProps {
  className?: string;
}

export const DashboardGoalsChart = memo(function DashboardGoalsChart({
  className,
}: DashboardGoalsChartProps) {
  const [filter, setFilter] = useState<number>(6);

  const { data, isLoading, isError, refetch } = useQuery({
    queryKey: ['analytics', 'geral'],
    queryFn: async () => {
      const response = await api.get('/analytics/geral');
      return response.data;
    },
    staleTime: 1000 * 60 * 5, // 5 min
  });

  const evolucao = Array.isArray(data?.evolucao) ? data.evolucao : [];
  const displayData = evolucao.slice(-filter);

  const totalGolsExibidos = displayData.reduce(
    (acc: number, curr: any) => acc + (Number(curr?.total_gols) || 0),
    0,
  );

  const hasData = displayData.length > 0;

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
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-[#273244]/60">
        <div className="flex items-center gap-2.5">
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#A3FF12]/10 border border-[#A3FF12]/20">
            <TrendingUp size={16} className="text-[#A3FF12]" />
          </div>
          <div>
            <h3 className="font-sport text-sm sm:text-base font-black uppercase tracking-wider text-[#F4F6FA]">
              Evolução de Gols
            </h3>
            <span className="text-[10px] font-sans text-[#9AA7B8]">
              Volume de gols nos últimos períodos
            </span>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <select
            className="bg-[#1C2635] border border-[#273244] text-[10px] font-sport uppercase tracking-wider text-[#9AA7B8] rounded-lg px-2 py-1 outline-none cursor-pointer focus:border-[#FF087F]/40"
            value={filter}
            onChange={(e) => setFilter(Number(e.target.value))}
          >
            <option value={6}>Últimos 6 meses</option>
            <option value={10}>Últimos 10 meses</option>
            <option value={100}>Todo o período</option>
          </select>
        </div>
      </div>

      {/* Gráfico / Conteúdo */}
      <div className="relative h-44 sm:h-48 w-full my-2 flex items-center justify-center">
        {/* 1. Estado de Carregamento */}
        {isLoading && (
          <div className="w-full h-full flex items-center justify-center">
            <Skeleton className="h-40 w-full rounded-xl" />
          </div>
        )}

        {/* 2. Estado de Falha na Requisição */}
        {!isLoading && isError && (
          <div className="flex flex-col items-center justify-center py-6 px-4 text-center rounded-xl bg-red-500/5 border border-red-500/20 w-full">
            <AlertCircle size={22} className="text-[#EF4444] mb-2" />
            <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#EF4444]">
              Falha ao carregar evolução de gols
            </p>
            <p className="font-sans text-[11px] text-[#9AA7B8] mt-0.5">
              Não foi possível obter o histórico de gols no servidor
            </p>
            <button
              type="button"
              onClick={() => refetch()}
              className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-lg bg-[#1C2635] border border-[#273244] text-[10px] font-sport font-bold uppercase tracking-wider text-[#F4F6FA] hover:text-[#FF087F] hover:border-[#FF087F]/40 transition-colors"
            >
              <RefreshCw size={11} /> Tentar novamente
            </button>
          </div>
        )}

        {/* 3. Estado de Resposta Válida sem Dados */}
        {!isLoading && !isError && !hasData && (
          <div className="flex flex-col items-center justify-center py-8 px-4 text-center text-[#9AA7B8] w-full">
            <Activity size={28} className="mb-2 opacity-30 text-[#FF087F]" />
            <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#9AA7B8]">
              Sem dados de evolução registrados
            </p>
            <span className="font-sans text-[11px] text-[#9AA7B8]/60 mt-1">
              Os registros de gols serão plotados conforme as partidas forem finalizadas
            </span>
          </div>
        )}

        {/* 4. Estado de Resposta Válida com Dados */}
        {!isLoading && !isError && hasData && (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={displayData}
              margin={{ top: 12, right: 10, left: -20, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorGolsDashboard" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF087F" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="#FF087F" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#273244"
                vertical={false}
                opacity={0.6}
              />
              <XAxis
                dataKey="mes_ano"
                stroke="#9AA7B8"
                fontSize={10}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
                fontFamily="Barlow Condensed"
              />
              <YAxis
                stroke="#9AA7B8"
                fontSize={10}
                axisLine={false}
                tickLine={false}
                fontFamily="Barlow Condensed"
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="rounded-xl border border-[#273244] bg-[#080B12]/95 px-3 py-2 shadow-xl backdrop-blur-md">
                        <p className="font-sport text-[11px] font-bold uppercase tracking-wider text-[#9AA7B8]">
                          {label}
                        </p>
                        <p className="font-sport text-base font-black text-[#F4F6FA] mt-0.5">
                          {payload[0].value}{' '}
                          <span className="font-sans text-[11px] font-normal text-[#A3FF12]">
                            gols
                          </span>
                        </p>
                      </div>
                    );
                  }
                  return null;
                }}
              />
              <Area
                type="monotone"
                dataKey="total_gols"
                stroke="#FF087F"
                strokeWidth={2.5}
                fillOpacity={1}
                fill="url(#colorGolsDashboard)"
                dot={{ fill: '#FF087F', strokeWidth: 0, r: 3 }}
                activeDot={{ fill: '#A3FF12', strokeWidth: 2, stroke: '#080B12', r: 5 }}
              />
            </AreaChart>
          </ResponsiveContainer>
        )}
      </div>

      {/* Rodapé informativo */}
      <div className="pt-2.5 border-t border-[#273244]/60 flex items-center justify-between text-[10px] text-[#9AA7B8]">
        {hasData ? (
          <>
            <span className="font-sport uppercase tracking-wider">
              Total no período:{' '}
              <span className="font-black text-[#A3FF12]">{totalGolsExibidos} gols</span>
            </span>
            <span className="font-sport uppercase tracking-wider text-[#FF087F] font-bold">
              Alta competitividade
            </span>
          </>
        ) : (
          <>
            <span className="font-sport uppercase tracking-wider text-[#9AA7B8]">
              Total no período:{' '}
              <span className="font-bold text-[#F4F6FA]">0 gols</span>
            </span>
            <span className="font-sport uppercase tracking-wider text-[#9AA7B8]">
              Sem registros
            </span>
          </>
        )}
      </div>
    </motion.div>
  );
});

export default DashboardGoalsChart;
