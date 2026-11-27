// Arquivo: src/features/Analytics/components/geral/EfficiencyAndRecordsCard.tsx
// Seção 06: Eficiência e Recordes no Módulo Desempenho
import React, { memo } from 'react';
import { Zap, ShieldCheck, Award, Flame } from 'lucide-react';
import { cn } from '@/lib/utils';

interface EfficiencyAndRecordsCardProps {
  mediaGols?: any[];
  zagueiros?: any[];
  goleiros?: any[];
}

export const EfficiencyAndRecordsCard = memo(
  ({ mediaGols = [], zagueiros = [], goleiros = [] }: EfficiencyAndRecordsCardProps) => {
    const topMediaGols = mediaGols?.slice(0, 5) || [];

    // Melhores aproveitamentos de Clean Sheets (mínimo 5 jogos)
    const topMuralhas = [...zagueiros, ...goleiros]
      .filter((j) => (j.jogos || 0) >= 5)
      .map((j) => ({
        ...j,
        aprovCS: Math.round(((j.clean_sheets || 0) / (j.jogos || 1)) * 100),
      }))
      .sort((a, b) => b.aprovCS - a.aprovCS || b.clean_sheets - a.clean_sheets)
      .slice(0, 5);

    return (
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 sm:gap-6">
        {/* Painel 1: Média de Gols por Partida */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg">
          <div>
            <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-orange-500/10 border border-orange-500/20 text-[#FF087F]">
                  <Flame size={16} />
                </div>
                <div>
                  <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
                    Melhor Média de Gols
                  </h3>
                  <p className="font-sans text-[11px] text-[#9AA7B8]">
                    Tentos convertidos por partida disputada
                  </p>
                </div>
              </div>
              <span className="font-sport text-xs font-bold text-[#FF087F] uppercase tracking-wider">
                Gols / Jogo
              </span>
            </div>

            <div className="grid grid-cols-[20px_1fr_45px_50px] gap-2 pb-1.5 mb-1.5 border-b border-[#273244]/40 font-sport text-[10px] font-bold text-[#9AA7B8] uppercase">
              <div className="text-center">#</div>
              <div>Atleta</div>
              <div className="text-right">Gols</div>
              <div className="text-right">Média</div>
            </div>

            <div className="space-y-1.5">
              {topMediaGols.map((a: any, i: number) => (
                <div
                  key={a.id}
                  className="grid grid-cols-[20px_1fr_45px_50px] gap-2 items-center py-1.5 px-2 rounded-xl bg-[#1C2635]/40 hover:bg-[#1C2635] border border-white/[0.02] transition-colors"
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
                  <span className="font-sport font-bold text-xs text-[#9AA7B8] text-right">
                    {a.gols}
                  </span>
                  <span className="font-sport font-black text-sm text-[#FF087F] text-right">
                    {a.media}
                  </span>
                </div>
              ))}
              {topMediaGols.length === 0 && (
                <p className="font-sans text-xs text-[#9AA7B8] text-center py-6">
                  Nenhum dado registrado
                </p>
              )}
            </div>
          </div>

          <p className="font-sans text-[10px] text-[#9AA7B8] mt-3 pt-2 border-t border-[#273244]/40">
            * Considera histórico de atletas com participações ativas nas competições.
          </p>
        </div>

        {/* Painel 2: Eficiência Defensiva (Muralhas) */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722]/90 backdrop-blur-md p-4 sm:p-5 flex flex-col justify-between shadow-lg">
          <div>
            <div className="flex items-start justify-between mb-3 pb-3 border-b border-[#273244]/60">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-lg bg-teal-500/10 border border-teal-500/20 text-[#2DD4BF]">
                  <ShieldCheck size={16} />
                </div>
                <div>
                  <h3 className="font-sport font-black text-sm text-white uppercase tracking-wider">
                    Muralhas Defensivas
                  </h3>
                  <p className="font-sans text-[11px] text-[#9AA7B8]">
                    Maior taxa de partidas sem sofrer gols
                  </p>
                </div>
              </div>
              <span className="font-sport text-xs font-bold text-[#2DD4BF] uppercase tracking-wider">
                Taxa de CS
              </span>
            </div>

            <div className="grid grid-cols-[20px_1fr_45px_50px] gap-2 pb-1.5 mb-1.5 border-b border-[#273244]/40 font-sport text-[10px] font-bold text-[#9AA7B8] uppercase">
              <div className="text-center">#</div>
              <div>Guardião</div>
              <div className="text-right">Jogos</div>
              <div className="text-right">% CS</div>
            </div>

            <div className="space-y-1.5">
              {topMuralhas.map((a: any, i: number) => (
                <div
                  key={a.id || i}
                  className="grid grid-cols-[20px_1fr_45px_50px] gap-2 items-center py-1.5 px-2 rounded-xl bg-[#1C2635]/40 hover:bg-[#1C2635] border border-white/[0.02] transition-colors"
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
                  <span className="font-sport font-bold text-xs text-[#9AA7B8] text-right">
                    {a.jogos}
                  </span>
                  <span className="font-sport font-black text-sm text-[#2DD4BF] text-right">
                    {a.aprovCS}%
                  </span>
                </div>
              ))}
              {topMuralhas.length === 0 && (
                <p className="font-sans text-xs text-[#9AA7B8] text-center py-6">
                  Nenhum registro com critério mínimo
                </p>
              )}
            </div>
          </div>

          <p className="font-sans text-[10px] text-[#9AA7B8] mt-3 pt-2 border-t border-[#273244]/40">
            * Exige amostragem mínima de 5 partidas registradas na defesa ou gol.
          </p>
        </div>
      </div>
    );
  }
);

export default EfficiencyAndRecordsCard;
