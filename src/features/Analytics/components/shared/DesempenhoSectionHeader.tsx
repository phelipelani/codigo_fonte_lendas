// Arquivo: src/features/Analytics/components/shared/DesempenhoSectionHeader.tsx
// Cabeçalho padronizado para as 9 seções do módulo Desempenho
import React from 'react';
import { cn } from '@/lib/utils';

interface DesempenhoSectionHeaderProps {
  numero: string;
  titulo: string;
  subtitulo: string;
  icone?: React.ReactNode;
  acoes?: React.ReactNode;
  className?: string;
}

export const DesempenhoSectionHeader: React.FC<DesempenhoSectionHeaderProps> = ({
  numero,
  titulo,
  subtitulo,
  icone,
  acoes,
  className,
}) => {
  return (
    <div
      className={cn(
        'flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-[#273244]/80 mb-5 relative',
        className
      )}
    >
      <div className="flex items-center gap-3 min-w-0">
        {/* Badge do número da seção */}
        <div className="flex items-center justify-center w-8 h-8 rounded-lg bg-[#1C2635] border border-[#273244] text-[#A3FF12] font-sport font-black text-sm shrink-0 shadow-inner">
          {numero}
        </div>

        {/* Ícone opcional */}
        {icone && (
          <div className="p-1.5 rounded-lg bg-white/[0.04] border border-[#273244]/60 text-[#FF087F] shrink-0">
            {icone}
          </div>
        )}

        <div className="min-w-0">
          <h2 className="font-sport font-black text-base sm:text-xl text-white uppercase tracking-wider leading-tight truncate">
            {titulo}
          </h2>
          <p className="font-sans text-xs text-[#9AA7B8] tracking-normal leading-snug truncate">
            {subtitulo}
          </p>
        </div>
      </div>

      {/* Ações (ex.: botão de legenda, filtros, etc.) */}
      {acoes && <div className="shrink-0 self-start sm:self-auto">{acoes}</div>}
    </div>
  );
};
