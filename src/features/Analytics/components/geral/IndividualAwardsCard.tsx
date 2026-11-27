// Arquivo: src/features/Analytics/components/geral/IndividualAwardsCard.tsx
// Card de Premiações Individuais (MVP & Pé de Rato) no Módulo Desempenho
import React, { memo } from 'react';
import { Trophy, Star, Frown, Award } from 'lucide-react';
import { cn } from '@/lib/utils';

interface IndividualAwardsCardProps {
  premios: {
    mvps: any[];
    pe_de_rato: any[];
  };
  destaqueRodada?: any;
  peDeRatoRodada?: any;
}

export const IndividualAwardsCard = memo(
  ({ premios, destaqueRodada, peDeRatoRodada }: IndividualAwardsCardProps) => {
    const topMvps = premios?.mvps?.slice(0, 4) || [];
    const topPes = premios?.pe_de_rato?.slice(0, 4) || [];

    return (
      <div className="h-full rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg">
        {/* Cabeçalho */}
        <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
          <div className="flex items-center gap-2.5">
            <div className="p-1.5 rounded-lg bg-amber-500/10 border border-amber-500/20 text-[#FFD86A]">
              <Trophy size={16} />
            </div>
            <div>
              <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
                Premiações Individuais
              </h3>
              <p className="font-sans text-[11px] text-[#9AA7B8]">
                MVPs e Destaques de rodada
              </p>
            </div>
          </div>
          <span className="font-sport text-xs font-bold text-[#FFD86A] uppercase tracking-wider">
            Laureados
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 flex-1">
          {/* Coluna MVP */}
          <div className="flex flex-col justify-between p-3.5 rounded-xl border border-purple-500/20 bg-purple-500/5">
            <div>
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-purple-500/20">
                <div className="flex items-center gap-1.5 text-[#C084FC]">
                  <Star size={14} fill="currentColor" />
                  <span className="font-sport font-black text-xs uppercase tracking-wider text-white">
                    Líderes de MVP
                  </span>
                </div>
                <span className="font-sport text-[10px] text-[#C084FC] font-bold uppercase">
                  Melhor em Campo
                </span>
              </div>

              <div className="space-y-1.5">
                {topMvps.map((a: any, i: number) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-1 px-2 rounded-lg bg-[#080B12]/40"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          'font-sport text-xs font-black w-4 text-center',
                          i === 0 ? 'text-[#FFD86A]' : 'text-[#9AA7B8]'
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="font-sport text-xs font-bold text-white truncate max-w-[130px]">
                        {a.nome}
                      </span>
                    </div>
                    <span className="font-sport font-black text-xs text-[#C084FC]">
                      {a.mvps} {a.mvps === 1 ? 'MVP' : 'MVPs'}
                    </span>
                  </div>
                ))}
                {topMvps.length === 0 && (
                  <p className="font-sans text-xs text-[#9AA7B8] text-center py-4">
                    Nenhum MVP registrado
                  </p>
                )}
              </div>
            </div>

            {destaqueRodada && (
              <div className="mt-3 pt-2 border-t border-purple-500/20 flex items-center justify-between text-[11px]">
                <span className="font-sans text-[#9AA7B8]">Última Rodada:</span>
                <span className="font-sport font-bold text-white">
                  {destaqueRodada.nome || 'Apurando'}
                </span>
              </div>
            )}
          </div>

          {/* Coluna Pé de Rato */}
          <div className="flex flex-col justify-between p-3.5 rounded-xl border border-amber-600/20 bg-amber-600/5">
            <div>
              <div className="flex items-center justify-between mb-2 pb-1.5 border-b border-amber-600/20">
                <div className="flex items-center gap-1.5 text-amber-500">
                  <Frown size={14} />
                  <span className="font-sport font-black text-xs uppercase tracking-wider text-white">
                    Pé de Rato
                  </span>
                </div>
                <span className="font-sport text-[10px] text-amber-500 font-bold uppercase">
                  Pior em Campo
                </span>
              </div>

              <div className="space-y-1.5">
                {topPes.map((a: any, i: number) => (
                  <div
                    key={a.id}
                    className="flex items-center justify-between py-1 px-2 rounded-lg bg-[#080B12]/40"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        className={cn(
                          'font-sport text-xs font-black w-4 text-center',
                          i === 0 ? 'text-[#FFD86A]' : 'text-[#9AA7B8]'
                        )}
                      >
                        {i + 1}
                      </span>
                      <span className="font-sport text-xs font-bold text-white truncate max-w-[130px]">
                        {a.nome}
                      </span>
                    </div>
                    <span className="font-sport font-black text-xs text-amber-500">
                      {a.pe_de_rato} {a.pe_de_rato === 1 ? 'vez' : 'vezes'}
                    </span>
                  </div>
                ))}
                {topPes.length === 0 && (
                  <p className="font-sans text-xs text-[#9AA7B8] text-center py-4">
                    Nenhum registro
                  </p>
                )}
              </div>
            </div>

            {peDeRatoRodada && (
              <div className="mt-3 pt-2 border-t border-amber-600/20 flex items-center justify-between text-[11px]">
                <span className="font-sans text-[#9AA7B8]">Última Rodada:</span>
                <span className="font-sport font-bold text-white">
                  {peDeRatoRodada.nome || 'Apurando'}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }
);

export default IndividualAwardsCard;
