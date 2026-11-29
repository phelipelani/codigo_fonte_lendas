import React from 'react';
import { cn } from '@/lib/utils';

export const TeamShield: React.FC<{
  nome?: string | null;
  logoUrl?: string | null;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  className?: string;
}> = ({ nome, logoUrl, size = 'md', className }) => {
  const sizeClasses = {
    xs: 'w-6 h-6 text-[10px]',
    sm: 'w-9 h-9 text-xs',
    md: 'w-14 h-14 sm:w-16 sm:h-16 text-base',
    lg: 'w-16 h-16 sm:w-20 sm:h-20 text-lg',
  }[size];

  return (
    <div
      className={cn(
        'rounded-full bg-[#101722] border border-[#273244] flex items-center justify-center overflow-hidden shrink-0 shadow-md',
        sizeClasses,
        className
      )}
    >
      {logoUrl ? (
        <img
          src={logoUrl}
          alt={nome || 'Equipe'}
          className="w-full h-full object-contain p-1"
        />
      ) : (
        <span className="font-sport font-black text-white uppercase tracking-tight">
          {(nome || 'EQ').substring(0, 2)}
        </span>
      )}
    </div>
  );
};

export const PlayerAvatar: React.FC<{
  nome: string;
  fotoUrl?: string | null;
  size?: 'sm' | 'md';
  highlighted?: boolean;
}> = ({ nome, fotoUrl, size = 'md', highlighted = false }) => {
  const sizeClass = size === 'sm' ? 'w-8 h-8 text-xs' : 'w-10 h-10 text-sm';

  return (
    <div
      className={cn(
        'rounded-full bg-[#101722] border flex items-center justify-center overflow-hidden shrink-0 font-sport font-black uppercase text-white',
        sizeClass,
        highlighted ? 'border-[#FF0B87] ring-2 ring-[#FF0B87]/40' : 'border-[#273244]'
      )}
    >
      {fotoUrl ? (
        <img src={fotoUrl} alt={nome} className="w-full h-full object-cover" />
      ) : (
        <span>{nome.substring(0, 2)}</span>
      )}
    </div>
  );
};
