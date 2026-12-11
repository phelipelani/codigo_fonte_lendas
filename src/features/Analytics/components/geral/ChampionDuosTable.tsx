// Arquivo: src/features/Analytics/components/geral/ChampionDuosTable.tsx
// Seção 07: Duplas Campeãs e Parcerias Históricas no Módulo Desempenho
import React, { memo, useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Users, Trophy, ChevronDown, ChevronRight, X, Flame } from 'lucide-react';
import { cn, isFormatoCopa } from '@/lib/utils';

export interface CompeticaoTag {
  id: number;
  formato: string;
  nome: string;
  tag: string;
}

export interface ChampionDuoItem {
  j1: {
    id: number;
    nome: string;
    foto_url?: string | null;
  };
  j2: {
    id: number;
    nome: string;
    foto_url?: string | null;
  };
  total_titulos: number;
  copas: number;
  ligas: number;
  competicoes: CompeticaoTag[];
}

interface ChampionDuosTableProps {
  duplas: ChampionDuoItem[];
  melhorDupla?: {
    garcom_nome?: string;
    garcom_foto?: string | null;
    artilheiro_nome?: string;
    artilheiro_foto?: string | null;
    gols_juntos?: number;
  };
}

export const ChampionDuosTable = memo(
  ({ duplas = [], melhorDupla }: ChampionDuosTableProps) => {
    const [filtro, setFiltro] = useState<'todas' | 'ligas' | 'copas'>('todas');
    const [modalOpen, setModalOpen] = useState(false);

    // Filtra e ordena
    const filteredDuos = useMemo(() => {
      let list = [...(duplas || [])];

      if (filtro === 'ligas') {
        list = list.filter((d) => d.ligas > 0);
        list.sort(
          (a, b) =>
            b.ligas - a.ligas ||
            b.copas - a.copas ||
            a.j1.nome.localeCompare(b.j1.nome)
        );
      } else if (filtro === 'copas') {
        list = list.filter((d) => d.copas > 0);
        list.sort(
          (a, b) =>
            b.copas - a.copas ||
            b.ligas - a.ligas ||
            a.j1.nome.localeCompare(b.j1.nome)
        );
      } else {
        list = list.filter((d) => d.total_titulos > 0);
        list.sort(
          (a, b) =>
            b.total_titulos - a.total_titulos ||
            b.copas - a.copas ||
            b.ligas - a.ligas ||
            a.j1.nome.localeCompare(b.j1.nome)
        );
      }

      return list;
    }, [duplas, filtro]);

    const top5 = filteredDuos.slice(0, 5);
    const hasData = top5.length > 0;

    return (
      <div className="space-y-4">
        {/* Card Destaque: Dupla com Mais Gols Construídos Juntos */}
        {melhorDupla && (
          <div className="rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 shadow-lg relative overflow-hidden">
            <div className="flex items-center gap-3">
              <div className="p-2 rounded-xl bg-pink-500/10 border border-pink-500/20 text-[#FF087F] shrink-0">
                <Flame size={20} />
              </div>
              <div>
                <span className="font-sport text-xs font-bold uppercase text-[#FF087F] tracking-wider block">
                  Maior Parceria em Gols
                </span>
                <h4 className="font-sport font-black text-lg text-white uppercase tracking-wider">
                  {melhorDupla.garcom_nome} & {melhorDupla.artilheiro_nome}
                </h4>
                <p className="font-sans text-xs text-[#9AA7B8]">
                  Dupla com maior número de gols construídos jogando juntos
                </p>
              </div>
            </div>

            <div className="flex items-center gap-3 self-end sm:self-auto shrink-0 bg-[#080B12]/60 px-4 py-2 rounded-xl border border-[#273244]">
              <div className="text-right">
                <span className="font-sport font-black text-2xl text-[#A3FF12] leading-none block">
                  {melhorDupla.gols_juntos}
                </span>
                <span className="font-sans text-[10px] text-[#9AA7B8] uppercase font-bold tracking-wider">
                  Gols Juntos
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Tabela de Duplas Campeãs */}
        <div className="w-full rounded-2xl border border-[#273244] bg-[#111722]/95 backdrop-blur-md p-4 sm:p-6 shadow-xl relative overflow-hidden">
          {/* Header com Filtro */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5 pb-3 border-b border-[#273244]/60 relative z-10">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-indigo-400 shrink-0">
                <Users size={20} />
              </div>
              <div>
                <h3 className="font-sport font-black text-base text-white uppercase tracking-wider">
                  Duplas que Mais Venceram Juntas
                </h3>
                <p className="font-sans text-xs text-[#9AA7B8]">
                  Títulos conquistados em ligas e copas atuando na mesma equipe
                </p>
              </div>
            </div>

            {/* Dropdown de Filtro */}
            <div className="relative shrink-0">
              <select
                value={filtro}
                onChange={(e) => setFiltro(e.target.value as any)}
                className="appearance-none bg-[#080B12] border border-[#273244] text-white text-xs font-sport uppercase tracking-wider font-bold rounded-xl px-3.5 py-1.5 pr-8 focus:outline-none focus:border-[#FF087F] cursor-pointer shadow-sm transition-all"
              >
                <option value="todas">Todas as competições</option>
                <option value="ligas">Apenas Ligas</option>
                <option value="copas">Apenas Copas</option>
              </select>
              <ChevronDown
                size={13}
                className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[#9AA7B8] pointer-events-none"
              />
            </div>
          </div>

          {/* Tabela de Duplas */}
          <div className="relative z-10 overflow-x-auto">
            {!hasData ? (
              <div className="flex flex-col items-center justify-center py-10 text-center">
                <Users size={36} className="text-[#9AA7B8]/20 mb-2" />
                <p className="font-sans text-xs text-[#9AA7B8]">
                  Nenhuma dupla encontrada para este filtro
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse min-w-[650px]">
                <thead>
                  <tr className="border-b border-[#273244]/60 font-sport text-xs font-black uppercase tracking-wider text-[#9AA7B8]">
                    <th className="py-2.5 px-3 w-12 text-center">#</th>
                    <th className="py-2.5 px-4">Dupla</th>
                    <th className="py-2.5 px-4 text-center">Total de Títulos</th>
                    <th className="py-2.5 px-4 text-center">Copas</th>
                    <th className="py-2.5 px-4 text-center">Ligas</th>
                    <th className="py-2.5 px-4">Competições</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#273244]/40 text-xs">
                  {top5.map((dupla, idx) => (
                    <tr
                      key={`${dupla.j1.id}-${dupla.j2.id}`}
                      className="hover:bg-white/[0.02] transition-colors group"
                    >
                      {/* Posição */}
                      <td className="py-3 px-3 text-center">
                        <span
                          className={cn(
                            'w-6 h-6 rounded-lg inline-flex items-center justify-center font-sport font-black text-xs shadow-sm',
                            idx === 0
                              ? 'bg-[#FFD86A]/20 text-[#FFD86A] border border-[#FFD86A]/40'
                              : idx === 1
                              ? 'bg-[#E2E7EC]/20 text-[#E2E7EC] border border-[#E2E7EC]/40'
                              : idx === 2
                              ? 'bg-[#D39A62]/20 text-[#D39A62] border border-[#D39A62]/40'
                              : 'text-[#9AA7B8]'
                          )}
                        >
                          {idx === 0 ? '👑' : idx + 1}
                        </span>
                      </td>

                      {/* Dupla */}
                      <td className="py-3 px-4">
                        <div className="flex items-center gap-2">
                          {/* Jogador 1 */}
                          <div className="flex items-center gap-1.5">
                            {dupla.j1.foto_url ? (
                              <img
                                src={dupla.j1.foto_url}
                                alt={dupla.j1.nome}
                                className="w-7 h-7 rounded-full object-cover border border-[#273244]"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center text-[10px] font-bold text-white font-sport">
                                {dupla.j1.nome.substring(0, 1)}
                              </div>
                            )}
                            <span className="font-sport font-bold text-sm text-white">
                              {dupla.j1.nome}
                            </span>
                          </div>

                          <span className="text-[#9AA7B8]/40 font-bold mx-1">
                            ×
                          </span>

                          {/* Jogador 2 */}
                          <div className="flex items-center gap-1.5">
                            {dupla.j2.foto_url ? (
                              <img
                                src={dupla.j2.foto_url}
                                alt={dupla.j2.nome}
                                className="w-7 h-7 rounded-full object-cover border border-[#273244]"
                              />
                            ) : (
                              <div className="w-7 h-7 rounded-full bg-[#1C2635] border border-[#273244] flex items-center justify-center text-[10px] font-bold text-white font-sport">
                                {dupla.j2.nome.substring(0, 1)}
                              </div>
                            )}
                            <span className="font-sport font-bold text-sm text-white">
                              {dupla.j2.nome}
                            </span>
                          </div>
                        </div>
                      </td>

                      {/* Total */}
                      <td className="py-3 px-4 text-center">
                        <span className="font-sport font-black text-sm text-[#FFD86A]">
                          {dupla.total_titulos}{' '}
                          <Trophy
                            size={12}
                            className="inline-block text-[#FFD86A] mb-0.5 ml-0.5"
                          />
                        </span>
                      </td>

                      {/* Copas */}
                      <td className="py-3 px-4 text-center">
                        <span className="font-sport font-bold text-xs text-purple-400">
                          {dupla.copas}
                        </span>
                      </td>

                      {/* Ligas */}
                      <td className="py-3 px-4 text-center">
                        <span className="font-sport font-bold text-xs text-cyan-400">
                          {dupla.ligas}
                        </span>
                      </td>

                      {/* Tags de Competições */}
                      <td className="py-3 px-4">
                        <div className="flex flex-wrap gap-1.5 max-w-[280px]">
                          {dupla.competicoes?.slice(0, 3).map((comp, cIdx) => (
                            <span
                              key={cIdx}
                              title={comp.nome}
                              className={cn(
                                'px-2 py-0.5 rounded-lg text-[10px] font-sport font-bold uppercase tracking-wider border',
                                isFormatoCopa(comp.formato)
                                  ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                  : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                              )}
                            >
                              {comp.tag}
                            </span>
                          ))}
                          {dupla.competicoes && dupla.competicoes.length > 3 && (
                            <span className="px-1.5 py-0.5 rounded-lg text-[10px] font-sport font-bold text-[#9AA7B8] bg-white/[0.04]">
                              +{dupla.competicoes.length - 3}
                            </span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          {/* Footer com link Ver Todas as Duplas */}
          {filteredDuos.length > 5 && (
            <div className="mt-4 pt-3 border-t border-[#273244]/60 flex justify-between items-center relative z-10">
              <span className="font-sans text-xs text-[#9AA7B8]">
                Mostrando top 5 de {filteredDuos.length} duplas vencedoras
              </span>
              <button
                type="button"
                onClick={() => setModalOpen(true)}
                className="font-sport font-bold text-xs uppercase tracking-wider text-[#FF087F] hover:text-white flex items-center gap-1 transition-colors"
              >
                Ver Todas as Duplas <ChevronRight size={14} />
              </button>
            </div>
          )}
        </div>

        {/* Modal Completo de Duplas */}
        <AnimatePresence>
          {modalOpen && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={() => setModalOpen(false)}
                className="fixed inset-0 bg-[#080B12]/85 backdrop-blur-md"
              />

              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="relative w-full max-w-4xl max-h-[85dvh] rounded-2xl border border-[#273244] bg-[#111722] p-5 sm:p-6 shadow-2xl z-10 flex flex-col"
              >
                <div className="flex items-center justify-between pb-3 border-b border-[#273244] mb-4">
                  <div className="flex items-center gap-2">
                    <Trophy size={18} className="text-[#FFD86A]" />
                    <h3 className="font-sport font-black text-lg text-white uppercase tracking-wider">
                      Todas as Duplas Campeãs ({filteredDuos.length})
                    </h3>
                  </div>
                  <button
                    onClick={() => setModalOpen(false)}
                    className="p-1 rounded-lg text-[#9AA7B8] hover:text-white hover:bg-white/5 transition-colors"
                  >
                    <X size={18} />
                  </button>
                </div>

                <div className="overflow-y-auto space-y-2 pr-1 flex-1">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-[#273244] font-sport text-xs font-black uppercase tracking-wider text-[#9AA7B8]">
                        <th className="py-2 px-2 text-center w-8">#</th>
                        <th className="py-2 px-3">Dupla</th>
                        <th className="py-2 px-3 text-center">Total</th>
                        <th className="py-2 px-3 text-center">Copas</th>
                        <th className="py-2 px-3 text-center">Ligas</th>
                        <th className="py-2 px-3">Competições</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-[#273244]/40 text-xs">
                      {filteredDuos.map((dupla, idx) => (
                        <tr
                          key={`${dupla.j1.id}-${dupla.j2.id}`}
                          className="hover:bg-white/[0.02]"
                        >
                          <td className="py-2.5 px-2 text-center font-sport font-bold text-[#9AA7B8]">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-3">
                            <span className="font-sport font-bold text-white">
                              {dupla.j1.nome}
                            </span>
                            <span className="text-[#9AA7B8]/40 mx-1.5 font-bold">
                              ×
                            </span>
                            <span className="font-sport font-bold text-white">
                              {dupla.j2.nome}
                            </span>
                          </td>
                          <td className="py-2.5 px-3 text-center font-sport font-black text-[#FFD86A]">
                            {dupla.total_titulos}
                          </td>
                          <td className="py-2.5 px-3 text-center text-purple-400 font-sport font-bold">
                            {dupla.copas}
                          </td>
                          <td className="py-2.5 px-3 text-center text-cyan-400 font-sport font-bold">
                            {dupla.ligas}
                          </td>
                          <td className="py-2.5 px-3">
                            <div className="flex flex-wrap gap-1">
                              {dupla.competicoes?.map((comp, cIdx) => (
                                <span
                                  key={cIdx}
                                  title={comp.nome}
                                  className={cn(
                                    'px-1.5 py-0.5 rounded text-[10px] font-sport font-bold border',
                                    isFormatoCopa(comp.formato)
                                      ? 'bg-amber-500/10 border-amber-500/30 text-amber-300'
                                      : 'bg-cyan-500/10 border-cyan-500/30 text-cyan-300'
                                  )}
                                >
                                  {comp.tag}
                                </span>
                              ))}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            </div>
          )}
        </AnimatePresence>
      </div>
    );
  }
);

export default ChampionDuosTable;
