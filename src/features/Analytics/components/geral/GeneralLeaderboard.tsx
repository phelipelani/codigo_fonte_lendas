// Arquivo: src/features/Analytics/components/geral/GeneralLeaderboard.tsx
// Tabela de Classificação Geral do Desempenho
import React, { useState, useMemo, memo } from 'react';
import { ChevronDown, ChevronUp, Crown, Shield } from 'lucide-react';
import { cn } from '@/lib/utils';
import { compareArtilheiros, compareGarcons, compareZagueiros } from '@/lib/rankingTiebreakers';
import { motion } from 'framer-motion';

type SortKey =
  | 'pontos'
  | 'gols'
  | 'assistencias'
  | 'clean_sheets'
  | 'vitorias'
  | 'empates'
  | 'derrotas'
  | 'titulos'
  | 'mvps'
  | 'jogos';
type SortDir = 'desc' | 'asc';

const COLS: { key: SortKey; label: string; abbr: string; color: string }[] = [
  { key: 'pontos', label: 'Pontos', abbr: 'PTS', color: '#FFD86A' },
  { key: 'jogos', label: 'Jogos', abbr: 'J', color: '#9AA7B8' },
  { key: 'vitorias', label: 'Vitórias', abbr: 'V', color: '#22C55E' },
  { key: 'empates', label: 'Empates', abbr: 'E', color: '#F59E0B' },
  { key: 'derrotas', label: 'Derrotas', abbr: 'D', color: '#EF4444' },
  { key: 'gols', label: 'Gols Marcados', abbr: 'GM', color: '#A3FF12' },
  { key: 'assistencias', label: 'Assistências', abbr: 'A', color: '#38BDF8' },
  { key: 'clean_sheets', label: 'Clean Sheets', abbr: 'CS', color: '#2DD4BF' },
  { key: 'titulos', label: 'Títulos Oficiais', abbr: '🏆', color: '#EAB308' },
  { key: 'mvps', label: 'MVPs da Rodada', abbr: 'MVP', color: '#C084FC' },
];

export const GeneralLeaderboard = memo(
  ({
    data,
    comTitulos,
    posicao,
    ano,
  }: {
    data: any[];
    comTitulos: boolean;
    posicao: 'todos' | 'linha' | 'goleiro';
    ano?: number | null;
  }) => {
    const [sortKey, setSortKey] = useState<SortKey>('pontos');
    const [sortDir, setSortDir] = useState<SortDir>('desc');
    const [expanded, setExpanded] = useState(false);

    // Mapear dados para calcular a pontuação correta baseada no filtro e filtrar posição
    const mappedData = useMemo(() => {
      let filtered = data || [];
      if (posicao === 'linha') {
        filtered = filtered.filter((d) => !d.total_como_goleiro);
      } else if (posicao === 'goleiro') {
        filtered = filtered.filter((d) => d.total_como_goleiro > 0);
      }

      return filtered.map((item) => {
        const pts = comTitulos
          ? Number(item.pontos || 0)
          : Number(item.pts_performance || 0);
        return { ...item, pontosCalculados: pts };
      });
    }, [data, comTitulos, posicao]);

    const sorted = useMemo(() => {
      return [...mappedData].sort((a, b) => {
        if (sortDir === 'desc') {
          if (sortKey === 'gols') {
            return compareArtilheiros(
              { ...a, pontos: a.pontosCalculados },
              { ...b, pontos: b.pontosCalculados },
            );
          }
          if (sortKey === 'assistencias') {
            return compareGarcons(
              { ...a, pontos: a.pontosCalculados },
              { ...b, pontos: b.pontosCalculados },
            );
          }
          if (sortKey === 'clean_sheets') {
            return compareZagueiros(
              { ...a, pontos: a.pontosCalculados },
              { ...b, pontos: b.pontosCalculados },
            );
          }
        }
        const va =
          sortKey === 'pontos'
            ? Number(a.pontosCalculados)
            : Number(a[sortKey] ?? 0);
        const vb =
          sortKey === 'pontos'
            ? Number(b.pontosCalculados)
            : Number(b[sortKey] ?? 0);
        return sortDir === 'desc' ? vb - va : va - vb;
      });
    }, [mappedData, sortKey, sortDir]);

    const displayData = expanded ? sorted : sorted.slice(0, 10);

    const handleSort = (key: SortKey) => {
      if (key === sortKey) {
        setSortDir((d) => (d === 'desc' ? 'asc' : 'desc'));
      } else {
        setSortKey(key);
        setSortDir('desc');
      }
    };

    const col = COLS.find((c) => c.key === sortKey);

    return (
      <div className="relative overflow-hidden rounded-2xl border border-[#273244] bg-[#111722]/95 backdrop-blur-md shadow-xl">
        {/* Cabeçalho da Tabela com Status da Ordenação */}
        <div className="p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#273244]">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-amber-500/10 border border-amber-500/20 text-[#FFD86A] shrink-0">
              <Crown size={18} fill="currentColor" />
            </div>
            <div>
              <h3 className="font-sport font-black text-base text-white uppercase tracking-wider">
                Tabela de Atletas
              </h3>
              <p className="font-sans text-xs text-[#9AA7B8]">
                Ordenado por{' '}
                <span style={{ color: col?.color }} className="font-bold">
                  {col?.label}
                </span>{' '}
                ({comTitulos ? 'com títulos oficiais' : 'somente performance em campo'}) •{' '}
                {posicao === 'linha'
                  ? 'Linha'
                  : posicao === 'goleiro'
                  ? 'Goleiros'
                  : 'Todos'}
                {' • '}
                <span className={ano ? 'text-[#A3FF12] font-bold' : 'text-[#9AA7B8]'}>
                  {ano ? `Temporada ${ano}` : 'Todos os Anos'}
                </span>
              </p>
            </div>
          </div>

          <div className="text-right">
            <span className="font-sport text-xs font-bold text-[#9AA7B8] uppercase">
              {sorted.length} atletas listados
            </span>
          </div>
        </div>

        {/* Tabela Responsiva */}
        <div className="overflow-x-auto scrollbar-thin scrollbar-thumb-[#273244]">
          <table className="w-full text-sm min-w-[720px]">
            <thead className="bg-[#1C2635]/80 border-b border-[#273244]">
              <tr>
                <th className="px-4 py-3 text-left w-12 font-sport text-xs font-black text-[#9AA7B8] uppercase tracking-wider">
                  #
                </th>
                <th className="px-3 py-3 text-left font-sport text-xs font-black text-[#9AA7B8] uppercase tracking-wider">
                  Atleta
                </th>
                {COLS.map((c) => (
                  <th
                    key={c.key}
                    onClick={() => handleSort(c.key)}
                    className="px-2.5 py-3 text-center cursor-pointer hover:bg-white/5 transition-colors select-none"
                  >
                    <div className="flex flex-col items-center gap-0.5">
                      <span
                        className="font-sport text-xs font-black uppercase tracking-wider"
                        style={{
                          color: sortKey === c.key ? c.color : '#9AA7B8',
                        }}
                      >
                        {c.abbr}
                      </span>
                      <span
                        className="text-[8px] font-bold"
                        style={{
                          color: sortKey === c.key ? c.color : 'transparent',
                        }}
                      >
                        {sortDir === 'desc' ? '▼' : '▲'}
                      </span>
                    </div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[#273244]/60">
              {displayData.map((item: any, rowIdx: number) => {
                const realRank = sorted.findIndex((s) => s.id === item.id);
                const pts = item.pontosCalculados;
                const isTop3 = realRank < 3;

                return (
                  <tr
                    key={item.id}
                    className="hover:bg-white/[0.03] transition-colors group"
                  >
                    {/* Rank Badge */}
                    <td className="px-4 py-3">
                      <div
                        className={cn(
                          'w-6 h-6 rounded-lg flex items-center justify-center font-sport text-xs font-black',
                          realRank === 0
                            ? 'bg-[#FFD86A]/20 text-[#FFD86A] border border-[#FFD86A]/40'
                            : realRank === 1
                            ? 'bg-[#E2E7EC]/20 text-[#E2E7EC] border border-[#E2E7EC]/40'
                            : realRank === 2
                            ? 'bg-[#D39A62]/20 text-[#D39A62] border border-[#D39A62]/40'
                            : 'text-[#9AA7B8]'
                        )}
                      >
                        {realRank === 0 ? '👑' : realRank + 1}
                      </div>
                    </td>

                    {/* Atleta */}
                    <td className="px-3 py-3">
                      <div className="flex items-center gap-2.5">
                        <div className="relative shrink-0">
                          <div className="w-8 h-8 rounded-full overflow-hidden bg-[#1C2635] border border-[#273244]">
                            {item.foto_url ? (
                              <img
                                src={item.foto_url}
                                className="w-full h-full object-cover"
                                alt={item.nome}
                              />
                            ) : (
                              <div className="w-full h-full flex items-center justify-center font-sport text-xs font-bold text-[#9AA7B8]">
                                {item.nome?.substring(0, 2).toUpperCase()}
                              </div>
                            )}
                          </div>
                          {item.joga_recuado == 1 && (
                            <div
                              title="Zagueiro / Recuado"
                              className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-[#10B981] border border-[#111722] flex items-center justify-center"
                            >
                              <Shield
                                size={8}
                                className="text-white"
                                fill="currentColor"
                              />
                            </div>
                          )}
                        </div>
                        <span
                          className={cn(
                            'font-sport text-sm font-bold truncate max-w-[120px] sm:max-w-[160px]',
                            isTop3 ? 'text-white' : 'text-[#F4F6FA]'
                          )}
                        >
                          {item.nome}
                        </span>
                      </div>
                    </td>

                    {/* Métricas */}
                    {COLS.map((c) => {
                      const isActive = sortKey === c.key;
                      const val =
                        c.key === 'pontos'
                          ? pts
                          : Number(item[c.key] ?? 0);

                      if (c.key === 'pontos') {
                        return (
                          <td key={c.key} className="px-2.5 py-3 text-center">
                            <span
                              className={cn(
                                'font-sport font-black text-sm',
                                isTop3
                                  ? 'text-[#FFD86A]'
                                  : 'text-white'
                              )}
                            >
                              {val % 1 === 0 ? val : val.toFixed(1)}
                            </span>
                          </td>
                        );
                      }

                      return (
                        <td key={c.key} className="px-2.5 py-3 text-center">
                          <span
                            className={cn(
                              'font-sport text-xs font-bold',
                              val === 0
                                ? 'text-[#9AA7B8]/30'
                                : isActive
                                ? 'text-white font-black'
                                : 'text-[#9AA7B8]'
                            )}
                          >
                            {val === 0 ? '—' : val}
                          </span>
                        </td>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* Expansão */}
        {sorted.length > 10 && (
          <button
            type="button"
            onClick={() => setExpanded(!expanded)}
            className="w-full p-3 font-sport text-xs font-bold uppercase tracking-wider text-[#FF087F] hover:text-white bg-[#1C2635]/60 hover:bg-[#1C2635] transition-all flex items-center justify-center gap-2 border-t border-[#273244]"
          >
            {expanded ? (
              <>
                <ChevronUp size={15} /> Mostrar Menos Atletas
              </>
            ) : (
              <>
                <ChevronDown size={15} /> Ver Classificação Completa (
                {sorted.length} Atletas)
              </>
            )}
          </button>
        )}
      </div>
    );
  }
);

export default GeneralLeaderboard;
