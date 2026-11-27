// Arquivo: src/features/Analytics/components/geral/HistoricalMatchesRecords.tsx
// Seção 08: Partidas Históricas no Módulo Desempenho
import React, { memo } from 'react';
import { Flame, Swords, Trophy, Sparkles } from 'lucide-react';
import { cn } from '@/lib/utils';

interface HistoricalMatchesRecordsProps {
  recordes?: {
    maior_goleada?: number;
    mais_gols_jogo?: number;
  };
}

export const HistoricalMatchesRecords = memo(
  ({ recordes = {} }: HistoricalMatchesRecordsProps) => {
    const maiorGoleada = recordes.maior_goleada ?? 5;
    const maisGolsJogo = recordes.mais_gols_jogo ?? 8;

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Recorde 1: Maior Goleada */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-emerald-500/[0.04] rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-emerald-500/10 border border-emerald-500/20 text-[#A3FF12]">
                  <Trophy size={16} />
                </div>
                <div>
                  <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
                    Maior Goleada Registrada
                  </h3>
                  <p className="font-sans text-[11px] text-[#9AA7B8]">
                    Maior margem de vitória na história
                  </p>
                </div>
              </div>
              <span className="font-sport text-xs font-bold text-[#A3FF12] uppercase tracking-wider">
                Recorde Oficial
              </span>
            </div>

            <div className="py-4 flex items-center justify-center">
              <div className="text-center">
                <div className="font-sport font-black text-4xl sm:text-5xl text-white tracking-tight leading-none mb-1">
                  +{maiorGoleada}{' '}
                  <span className="text-xl sm:text-2xl text-[#A3FF12] font-bold uppercase tracking-wider">
                    gols de saldo
                  </span>
                </div>
                <p className="font-sans text-xs text-[#9AA7B8] mt-2">
                  Diferença máxima de gols estabelecida em confronto oficial
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#273244]/60 flex items-center justify-between text-xs text-[#9AA7B8]">
            <span className="font-sport font-bold uppercase text-white flex items-center gap-1.5">
              <Sparkles size={13} className="text-[#A3FF12]" /> Domínio Absoluto
            </span>
            <span className="font-sans text-[11px]">Súmula Homologada</span>
          </div>
        </div>

        {/* Recorde 2: Partida com Mais Gols */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg relative overflow-hidden">
          <div className="absolute top-0 right-0 w-32 h-32 bg-pink-500/[0.04] rounded-full blur-2xl pointer-events-none" />

          <div>
            <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-pink-500/10 border border-pink-500/20 text-[#FF087F]">
                  <Flame size={16} />
                </div>
                <div>
                  <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
                    Jogo Mais Prolífico
                  </h3>
                  <p className="font-sans text-[11px] text-[#9AA7B8]">
                    Maior somatório de gols em uma partida
                  </p>
                </div>
              </div>
              <span className="font-sport text-xs font-bold text-[#FF087F] uppercase tracking-wider">
                Festival de Gols
              </span>
            </div>

            <div className="py-4 flex items-center justify-center">
              <div className="text-center">
                <div className="font-sport font-black text-4xl sm:text-5xl text-white tracking-tight leading-none mb-1">
                  {maisGolsJogo}{' '}
                  <span className="text-xl sm:text-2xl text-[#FF087F] font-bold uppercase tracking-wider">
                    gols somados
                  </span>
                </div>
                <p className="font-sans text-xs text-[#9AA7B8] mt-2">
                  Partida mais movimentada das redes na história do FutLendas
                </p>
              </div>
            </div>
          </div>

          <div className="pt-3 border-t border-[#273244]/60 flex items-center justify-between text-xs text-[#9AA7B8]">
            <span className="font-sport font-bold uppercase text-white flex items-center gap-1.5">
              <Swords size={13} className="text-[#FF087F]" /> Emoção até o fim
            </span>
            <span className="font-sans text-[11px]">Súmula Homologada</span>
          </div>
        </div>
      </div>
    );
  }
);

export default HistoricalMatchesRecords;
