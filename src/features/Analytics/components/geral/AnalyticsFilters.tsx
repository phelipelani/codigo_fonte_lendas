// Arquivo: src/features/Analytics/components/geral/AnalyticsFilters.tsx
// Filtros da Classificação Geral do Desempenho
import React, { memo } from 'react';
import { Trophy, Filter, Users, RotateCcw, Calendar, Loader2 } from 'lucide-react';
import { cn } from '@/lib/utils';

interface AnalyticsFiltersProps {
  comTitulos: boolean;
  onChangeComTitulos: (val: boolean) => void;
  posicao: 'todos' | 'linha' | 'goleiro';
  onChangePosicao: (val: 'todos' | 'linha' | 'goleiro') => void;
  ano: string;
  anosDisponiveis: number[];
  onChangeAno: (val: string) => void;
  isLoadingAno?: boolean;
}

export const AnalyticsFilters = memo(
  ({
    comTitulos,
    onChangeComTitulos,
    posicao,
    onChangePosicao,
    ano,
    anosDisponiveis,
    onChangeAno,
    isLoadingAno = false,
  }: AnalyticsFiltersProps) => {
    const anoFiltrado = ano !== 'todos';

    return (
      <div className="flex flex-col lg:flex-row items-stretch lg:items-end gap-3 sm:gap-4 p-3.5 sm:p-4 rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md shadow-md">
        {/* Filtro: Temporada / Ano */}
        <div className="flex-1 space-y-1.5 min-w-[190px]">
          <label
            htmlFor="analytics-filtro-ano"
            className="text-[10px] font-sport font-black text-[#9AA7B8] uppercase tracking-wider flex items-center justify-between"
          >
            <span>Temporada / Ano</span>
            {isLoadingAno && (
              <span className="inline-flex items-center gap-1 text-[#A3FF12]">
                <Loader2 size={10} className="animate-spin" /> Atualizando
              </span>
            )}
          </label>
          <div className="relative">
            <div
              className={cn(
                'absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none',
                anoFiltrado ? 'text-[#A3FF12]' : 'text-[#FF087F]'
              )}
            >
              <Calendar size={14} />
            </div>
            <select
              id="analytics-filtro-ano"
              aria-label="Filtrar desempenho por ano"
              value={ano}
              onChange={(e) => onChangeAno(e.target.value)}
              className={cn(
                'w-full pl-9 pr-8 py-2 bg-[#080B12] border rounded-xl text-xs font-sans text-white appearance-none cursor-pointer focus:outline-none transition-all',
                anoFiltrado
                  ? 'border-[#A3FF12]/60 shadow-[0_0_12px_rgba(163,255,18,0.15)] font-bold'
                  : 'border-[#273244] focus:border-[#FF087F]'
              )}
            >
              <option value="todos">Todos os Anos (Geral)</option>
              {anosDisponiveis.map((yr) => (
                <option key={yr} value={String(yr)}>
                  Temporada {yr}
                </option>
              ))}
            </select>
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#9AA7B8] text-[10px]">
              ▼
            </div>
          </div>
        </div>

        {/* Filtro: Considerar Títulos */}
        <div className="flex-1 space-y-1.5 min-w-[200px]">
          <label className="text-[10px] font-sport font-black text-[#9AA7B8] uppercase tracking-wider block">
            Modalidade de Pontuação
          </label>
          <div className="flex rounded-xl border border-[#273244] bg-[#080B12] p-1 shadow-inner">
            <button
              type="button"
              onClick={() => onChangeComTitulos(true)}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-sport uppercase tracking-wider font-bold transition-all',
                comTitulos
                  ? 'bg-[#FF087F] text-white shadow-md'
                  : 'text-[#9AA7B8] hover:text-white'
              )}
            >
              <Trophy size={13} className="shrink-0" />
              <span>Com Títulos</span>
            </button>
            <button
              type="button"
              onClick={() => onChangeComTitulos(false)}
              className={cn(
                'flex-1 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg text-xs font-sport uppercase tracking-wider font-bold transition-all',
                !comTitulos
                  ? 'bg-[#FF087F] text-white shadow-md'
                  : 'text-[#9AA7B8] hover:text-white'
              )}
            >
              <Filter size={13} className="shrink-0" />
              <span>Sem Títulos</span>
            </button>
          </div>
        </div>

        {/* Filtro: Posição */}
        <div className="flex-1 space-y-1.5 min-w-[200px]">
          <label className="text-[10px] font-sport font-black text-[#9AA7B8] uppercase tracking-wider block">
            Posição na Tabela
          </label>
          <div className="relative">
            <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-[#38BDF8]">
              <Users size={14} />
            </div>
            <select
              value={posicao}
              onChange={(e) => onChangePosicao(e.target.value as any)}
              className="w-full pl-9 pr-8 py-2 bg-[#080B12] border border-[#273244] rounded-xl text-xs font-sans text-white appearance-none cursor-pointer focus:outline-none focus:border-[#FF087F] transition-all"
            >
              <option value="linha">Linha (Exclui Goleiros)</option>
              <option value="goleiro">Apenas Goleiros</option>
              <option value="todos">Todos os Atletas</option>
            </select>
            <div className="absolute inset-y-0 right-0 pr-3 flex items-center pointer-events-none text-[#9AA7B8] text-[10px]">
              ▼
            </div>
          </div>
        </div>

        {/* Botão Limpar Filtros */}
        <button
          type="button"
          onClick={() => {
            onChangeAno('todos');
            onChangeComTitulos(true);
            onChangePosicao('linha');
          }}
          className="h-[38px] px-4 rounded-xl border border-[#273244] bg-[#1C2635] text-xs font-sport uppercase tracking-wider font-bold text-[#9AA7B8] hover:text-white hover:border-[#FF087F]/40 transition-all flex items-center justify-center gap-1.5 self-stretch lg:self-auto shrink-0 shadow-sm active:scale-95"
        >
          <RotateCcw size={13} />
          <span>Limpar</span>
        </button>
      </div>
    );
  }
);

export default AnalyticsFilters;
