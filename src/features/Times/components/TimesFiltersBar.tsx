import React, { useState } from 'react';
import { Search, X, SlidersHorizontal, Trophy, Shield, Check } from 'lucide-react';
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from '@/components/ui/Dialog';
import { Button } from '@/components/ui/Button';

export type StatusFilter = 'todos' | 'com_capitao' | 'sem_capitao' | 'com_titulos';
export type OrderFilter = 'nome_asc' | 'nome_desc' | 'mais_titulos' | 'mais_recentes';

interface TimesFiltersBarProps {
  search: string;
  onSearchChange: (value: string) => void;
  statusFilter: StatusFilter;
  onStatusFilterChange: (status: StatusFilter) => void;
  orderFilter: OrderFilter;
  onOrderFilterChange: (order: OrderFilter) => void;
}

export function TimesFiltersBar({
  search,
  onSearchChange,
  statusFilter,
  onStatusFilterChange,
  orderFilter,
  onOrderFilterChange,
}: TimesFiltersBarProps) {
  const [isMobileDrawerOpen, setMobileDrawerOpen] = useState(false);

  const statusOptions: { value: StatusFilter; label: string }[] = [
    { value: 'todos', label: 'Todos os Times' },
    { value: 'com_capitao', label: 'Com Capitão' },
    { value: 'sem_capitao', label: 'Sem Capitão' },
    { value: 'com_titulos', label: 'Com Títulos' },
  ];

  const orderOptions: { value: OrderFilter; label: string }[] = [
    { value: 'nome_asc', label: 'Nome (A-Z)' },
    { value: 'nome_desc', label: 'Nome (Z-A)' },
    { value: 'mais_titulos', label: 'Mais Títulos' },
    { value: 'mais_recentes', label: 'Mais Recentes' },
  ];

  return (
    <div className="mb-6 space-y-3">
      {/* Linha Principal de Controles */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
        {/* Campo de Busca */}
        <div className="relative flex-1">
          <Search
            size={18}
            className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400 pointer-events-none"
          />
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Buscar time por nome ou capitão..."
            className="w-full h-11 rounded-xl border border-[#273244] bg-[#111722]/85 pl-10 pr-9 text-sm text-white placeholder-slate-400 focus:border-[#FF087F] focus:outline-none focus:ring-1 focus:ring-[#FF087F] transition-all"
          />
          {search && (
            <button
              onClick={() => onSearchChange('')}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
              aria-label="Limpar busca"
            >
              <X size={16} />
            </button>
          )}
        </div>

        {/* Desktop: Selects de Filtro e Ordenação */}
        <div className="hidden sm:flex items-center gap-3">
          {/* Status Filter */}
          <select
            value={statusFilter}
            onChange={(e) => onStatusFilterChange(e.target.value as StatusFilter)}
            className="h-11 rounded-xl border border-[#273244] bg-[#111722] px-3 text-xs font-semibold uppercase text-slate-300 focus:border-[#FF087F] focus:outline-none transition-all cursor-pointer"
          >
            {statusOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#111722] text-white">
                {opt.label}
              </option>
            ))}
          </select>

          {/* Order Filter */}
          <select
            value={orderFilter}
            onChange={(e) => onOrderFilterChange(e.target.value as OrderFilter)}
            className="h-11 rounded-xl border border-[#273244] bg-[#111722] px-3 text-xs font-semibold uppercase text-slate-300 focus:border-[#FF087F] focus:outline-none transition-all cursor-pointer"
          >
            {orderOptions.map((opt) => (
              <option key={opt.value} value={opt.value} className="bg-[#111722] text-white">
                {opt.label}
              </option>
            ))}
          </select>
        </div>

        {/* Mobile: Botão FILTRAR */}
        <div className="flex sm:hidden items-center justify-between gap-2">
          <button
            onClick={() => setMobileDrawerOpen(true)}
            className="flex-1 flex items-center justify-center gap-2 h-10 rounded-xl border border-[#273244] bg-[#111722] px-4 text-xs font-black uppercase tracking-wider text-white hover:border-[#FF087F]/50 transition-colors"
          >
            <SlidersHorizontal size={14} className="text-[#FF087F]" />
            <span>Filtrar e Ordenar</span>
          </button>
        </div>
      </div>

      {/* Legenda Visual de Copas e Ligas */}
      <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
        <div className="flex items-center gap-4">
          <div className="flex items-center gap-1.5">
            <Trophy size={14} className="text-[#FF087F]" />
            <span className="font-bold text-[#FF087F] uppercase tracking-wider text-[11px]">Copas</span>
          </div>
          <div className="flex items-center gap-1.5">
            <Shield size={14} className="text-[#A3FF12]" />
            <span className="font-bold text-[#A3FF12] uppercase tracking-wider text-[11px]">Ligas</span>
          </div>
        </div>
      </div>

      {/* Modal / Drawer de Filtros Mobile */}
      <Dialog open={isMobileDrawerOpen} onOpenChange={setMobileDrawerOpen}>
        <DialogContent className="bg-[#111722] border-[#273244] text-white max-w-sm rounded-2xl">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2 text-lg font-black uppercase text-white font-['Barlow_Condensed']">
              <SlidersHorizontal size={18} className="text-[#FF087F]" />
              Filtros e Ordenação
            </DialogTitle>
          </DialogHeader>

          <div className="space-y-5 py-3">
            {/* Seção Status */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Filtrar por Status
              </p>
              <div className="grid grid-cols-2 gap-2">
                {statusOptions.map((opt) => {
                  const isSelected = statusFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => onStatusFilterChange(opt.value)}
                      className={`flex items-center justify-between p-2.5 rounded-lg border text-xs font-bold transition-all ${
                        isSelected
                          ? 'border-[#FF087F] bg-[#FF087F]/15 text-white'
                          : 'border-[#273244] bg-[#080B12] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check size={14} className="text-[#FF087F]" />}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Seção Ordenação */}
            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-2">
                Ordenar por
              </p>
              <div className="grid grid-cols-2 gap-2">
                {orderOptions.map((opt) => {
                  const isSelected = orderFilter === opt.value;
                  return (
                    <button
                      key={opt.value}
                      onClick={() => onOrderFilterChange(opt.value)}
                      className={`flex items-center justify-between p-2.5 rounded-lg border text-xs font-bold transition-all ${
                        isSelected
                          ? 'border-[#A3FF12] bg-[#A3FF12]/15 text-white'
                          : 'border-[#273244] bg-[#080B12] text-slate-300 hover:border-slate-500'
                      }`}
                    >
                      <span>{opt.label}</span>
                      {isSelected && <Check size={14} className="text-[#A3FF12]" />}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>

          <DialogFooter>
            <Button
              onClick={() => setMobileDrawerOpen(false)}
              className="w-full h-11 bg-[#FF087F] hover:bg-[#d60064] text-white font-black uppercase tracking-wider"
            >
              Aplicar Filtros
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
