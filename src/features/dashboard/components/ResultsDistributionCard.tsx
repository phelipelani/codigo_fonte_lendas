// Arquivo: src/features/dashboard/components/ResultsDistributionCard.tsx
// Gráfico Donut oficial de Distribuição de Resultados
import React, { memo } from 'react';
import { motion } from 'framer-motion';
import { PieChart, Pie, Cell, ResponsiveContainer, Tooltip } from 'recharts';
import { PieChart as PieChartIcon } from 'lucide-react';
import { cn } from '@/lib/utils';

interface ResultsDistributionCardProps {
  partidas?: Array<{
    placarA: number;
    placarB: number;
  }>;
  totalPartidas?: number;
  className?: string;
}

export const ResultsDistributionCard = memo(function ResultsDistributionCard({
  partidas = [],
  totalPartidas,
  className,
}: ResultsDistributionCardProps) {
  // Calcular distribuição a partir das partidas ou dos totais
  let vitorias = 0;
  let empates = 0;
  let derrotas = 0;

  if (partidas.length > 0) {
    partidas.forEach((p) => {
      if (p.placarA > p.placarB) {
        vitorias += 1;
        derrotas += 1;
      } else if (p.placarB > p.placarA) {
        vitorias += 1;
        derrotas += 1;
      } else {
        empates += 1;
      }
    });
  }

  const rawTotal = vitorias + empates + derrotas;
  const hasData = rawTotal > 0 || (typeof totalPartidas === 'number' && totalPartidas > 0);

  const data = [
    { name: 'Vitórias', value: vitorias, color: '#22C55E' },
    { name: 'Empates', value: empates, color: '#F59E0B' },
    { name: 'Derrotas', value: derrotas, color: '#EF4444' },
  ];

  const total = rawTotal > 0 ? rawTotal : (totalPartidas ?? 0);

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
          <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-[#22C55E]/10 border border-[#22C55E]/20">
            <PieChartIcon size={16} className="text-[#22C55E]" />
          </div>
          <div>
            <h3 className="font-sport text-sm sm:text-base font-black uppercase tracking-wider text-[#F4F6FA]">
              Distribuição de Resultados
            </h3>
            <span className="text-[10px] font-sans text-[#9AA7B8]">
              Desfecho das partidas na temporada
            </span>
          </div>
        </div>

        <span className="text-[11px] font-sport font-black text-[#A3FF12] bg-[#A3FF12]/10 px-2 py-0.5 rounded-md border border-[#A3FF12]/20 uppercase">
          {total} Jogos
        </span>
      </div>

      {/* Donut Chart ou Estado Vazio */}
      <div className="relative h-44 sm:h-48 w-full my-2 flex items-center justify-center">
        {hasData && total > 0 ? (
          <>
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  innerRadius={50}
                  outerRadius={70}
                  paddingAngle={4}
                  dataKey="value"
                  stroke="none"
                >
                  {data.map((entry, index) => (
                    <Cell key={`cell-${index}`} fill={entry.color} />
                  ))}
                </Pie>
                <Tooltip
                  content={({ active, payload }) => {
                    if (active && payload && payload.length) {
                      const item = payload[0];
                      const percent = total > 0 ? Math.round(((item.value as number) / total) * 100) : 0;
                      return (
                        <div className="rounded-xl border border-[#273244] bg-[#080B12]/95 px-3 py-2 shadow-xl backdrop-blur-md">
                          <p className="font-sport text-xs font-bold uppercase tracking-wider text-[#F4F6FA]">
                            {item.name}
                          </p>
                          <p className="font-sans text-xs text-[#9AA7B8] mt-0.5">
                            <span className="font-bold text-white">{item.value}</span> ({percent}%)
                          </p>
                        </div>
                      );
                    }
                    return null;
                  }}
                />
              </PieChart>
            </ResponsiveContainer>

            {/* Total no Centro do Donut */}
            <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
              <span className="font-sport text-2xl font-black text-[#F4F6FA] leading-none">
                {total}
              </span>
              <span className="font-sport text-[9px] font-bold text-[#9AA7B8] uppercase tracking-wider mt-0.5">
                Partidas
              </span>
            </div>
          </>
        ) : (
          <div className="flex flex-col items-center justify-center text-[#9AA7B8] text-center px-4 py-8">
            <PieChartIcon size={28} className="mb-2 opacity-30 text-[#22C55E]" />
            <p className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
              Nenhuma partida registrada na temporada
            </p>
            <span className="font-sans text-[11px] text-[#9AA7B8]/60 mt-1">
              A distribuição será exibida após a conclusão de jogos
            </span>
          </div>
        )}
      </div>

      {/* Legenda Informativa */}
      <div className="grid grid-cols-3 gap-2 pt-3 border-t border-[#273244]/60">
        {data.map((item) => {
          const percent = total > 0 ? Math.round((item.value / total) * 100) : 0;
          return (
            <div
              key={item.name}
              className="flex flex-col items-center justify-center p-2 rounded-xl bg-[#1C2635]/60 border border-[#273244]/50"
            >
              <div className="flex items-center gap-1.5 mb-0.5">
                <span
                  className="h-2 w-2 rounded-full"
                  style={{ backgroundColor: item.color }}
                />
                <span className="font-sport text-[10px] font-bold uppercase tracking-wider text-[#9AA7B8]">
                  {item.name}
                </span>
              </div>
              <span className="font-sport text-sm font-black text-[#F4F6FA] leading-none">
                {item.value}
              </span>
              <span className="font-sans text-[9px] text-[#9AA7B8] mt-0.5">
                {percent}%
              </span>
            </div>
          );
        })}
      </div>
    </motion.div>
  );
});

export default ResultsDistributionCard;
