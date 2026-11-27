// Arquivo: src/features/Analytics/components/geral/GoalsEvolutionChart.tsx
// Gráfico de Evolução de Gols no Módulo Desempenho
import React, { memo, useState } from 'react';
import { TrendingUp, Activity } from 'lucide-react';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';

export const GoalsEvolutionChart = memo(({ evolucao }: { evolucao: any[] }) => {
  const [filter, setFilter] = useState<number>(10);

  const displayData = evolucao?.slice(-filter) || [];

  return (
    <div className="h-full rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg">
      <div className="flex items-center justify-between mb-4 pb-3 border-b border-[#273244]/60">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-pink-500/10 border border-pink-500/20 text-[#FF087F]">
            <TrendingUp size={16} />
          </div>
          <div>
            <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
              Evolução de Gols
            </h3>
            <p className="font-sans text-[11px] text-[#9AA7B8]">
              Volume de tentos por período
            </p>
          </div>
        </div>

        <select
          className="bg-[#080B12] border border-[#273244] text-[11px] font-sport uppercase tracking-wider text-white rounded-lg px-2.5 py-1.5 outline-none cursor-pointer focus:border-[#FF087F] transition-all"
          value={filter}
          onChange={(e) => setFilter(Number(e.target.value))}
        >
          <option value={10}>Últimos 10 meses</option>
          <option value={6}>Últimos 6 meses</option>
          <option value={100}>Todo o período</option>
        </select>
      </div>

      <div className="flex-1 min-h-[220px] w-full relative">
        {displayData.length > 0 ? (
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={displayData}
              margin={{ top: 10, right: 10, left: -25, bottom: 0 }}
            >
              <defs>
                <linearGradient id="colorGolsDesempenho" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#FF087F" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#FF087F" stopOpacity={0.0} />
                </linearGradient>
              </defs>
              <CartesianGrid
                strokeDasharray="3 3"
                stroke="#273244"
                vertical={false}
              />
              <XAxis
                dataKey="mes_ano"
                stroke="#9AA7B8"
                fontSize={10}
                tickMargin={8}
                axisLine={false}
                tickLine={false}
              />
              <YAxis
                stroke="#9AA7B8"
                fontSize={10}
                axisLine={false}
                tickLine={false}
              />
              <Tooltip
                content={({ active, payload, label }) => {
                  if (active && payload && payload.length) {
                    return (
                      <div className="bg-[#080B12] border border-[#273244] rounded-xl p-2.5 shadow-xl">
                        <p className="font-sans text-[#9AA7B8] text-[10px] uppercase font-bold tracking-wider mb-1">
                          {label}
                        </p>
                        <p className="font-sport font-black text-white text-base leading-none">
                          {payload[0].value}{' '}
                          <span className="text-[#FF087F] text-xs font-bold uppercase tracking-wider">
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
                fill="url(#colorGolsDesempenho)"
                dot={{ fill: '#FF087F', strokeWidth: 0, r: 3 }}
                activeDot={{
                  fill: '#FF087F',
                  strokeWidth: 2,
                  stroke: '#FFFFFF',
                  r: 5,
                }}
              />
            </AreaChart>
          </ResponsiveContainer>
        ) : (
          <div className="absolute inset-0 flex flex-col items-center justify-center text-[#9AA7B8]">
            <Activity size={32} className="mb-2 opacity-30" />
            <p className="font-sport text-xs uppercase font-bold tracking-wider">
              Nenhum dado registrado
            </p>
          </div>
        )}
      </div>
    </div>
  );
});

export default GoalsEvolutionChart;
