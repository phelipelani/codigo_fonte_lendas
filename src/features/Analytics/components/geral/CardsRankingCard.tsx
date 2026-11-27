// Arquivo: src/features/Analytics/components/geral/CardsRankingCard.tsx
// Card de Cartões e Disciplina no Módulo Desempenho
import React, { memo } from 'react';
import { Square } from 'lucide-react';
import { cn } from '@/lib/utils';

export const CardsRankingCard = memo(({ cartoes }: { cartoes: any[] }) => {
  const top5 = cartoes?.slice(0, 5) || [];

  return (
    <div className="h-full rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg">
      <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-yellow-500/10 border border-yellow-500/20 text-yellow-400">
            <Square size={16} fill="currentColor" />
          </div>
          <div>
            <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
              Disciplina
            </h3>
            <p className="font-sans text-[11px] text-[#9AA7B8]">
              Cartões advertidos
            </p>
          </div>
        </div>
        <span className="font-sport text-xs font-bold text-yellow-400 uppercase tracking-wider">
          Top 5
        </span>
      </div>

      <div className="flex-1 flex flex-col justify-between">
        <div className="grid grid-cols-[20px_1fr_25px_25px_35px] gap-1.5 pb-1.5 mb-1.5 border-b border-[#273244]/40 font-sport text-[10px] font-bold text-[#9AA7B8] uppercase">
          <div className="text-center">#</div>
          <div>Atleta</div>
          <div className="text-center">
            <Square size={9} fill="currentColor" className="text-yellow-400 mx-auto" />
          </div>
          <div className="text-center">
            <Square size={9} fill="currentColor" className="text-red-500 mx-auto" />
          </div>
          <div className="text-right">Total</div>
        </div>

        <div className="space-y-1.5">
          {top5.map((a: any, i: number) => (
            <div
              key={a.id}
              className="grid grid-cols-[20px_1fr_25px_25px_35px] gap-1.5 items-center py-1.5 px-2 rounded-xl bg-[#1C2635]/40 hover:bg-[#1C2635] border border-white/[0.02] transition-colors"
            >
              <span
                className={cn(
                  'font-sport text-xs font-black text-center',
                  i === 0
                    ? 'text-[#FFD86A]'
                    : i === 1
                    ? 'text-[#E2E7EC]'
                    : i === 2
                    ? 'text-[#D39A62]'
                    : 'text-[#9AA7B8]'
                )}
              >
                {i === 0 ? '👑' : i + 1}
              </span>
              <div className="flex items-center gap-2 min-w-0">
                <div className="w-6 h-6 rounded-full overflow-hidden bg-[#1C2635] border border-[#273244] shrink-0">
                  {a.foto_url ? (
                    <img
                      src={a.foto_url}
                      className="w-full h-full object-cover"
                      alt={a.nome}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center font-sport text-[10px] font-bold text-[#9AA7B8]">
                      {a.nome?.substring(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>
                <span
                  className={cn(
                    'font-sport text-xs font-bold truncate',
                    i === 0 ? 'text-white' : 'text-[#F4F6FA]'
                  )}
                >
                  {a.nome}
                </span>
              </div>
              <span className="font-sport font-bold text-xs text-yellow-400 text-center">
                {a.amarelos}
              </span>
              <span className="font-sport font-bold text-xs text-red-500 text-center">
                {a.vermelhos}
              </span>
              <span className="font-sport font-black text-sm text-white text-right">
                {a.total}
              </span>
            </div>
          ))}
        </div>

        {top5.length === 0 && (
          <p className="font-sans text-xs text-[#9AA7B8] text-center py-6">
            Nenhum dado registrado
          </p>
        )}
      </div>
    </div>
  );
});

export default CardsRankingCard;
