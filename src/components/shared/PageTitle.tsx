// Arquivo: src/components/shared/PageTitle.tsx
// Componente oficial para títulos de página com tipografia esportiva Barlow Condensed
import React from 'react';

interface PageTitleProps {
  icon?: string; // path para ícone webp
  title: string;
  subtitle?: string;
  badge?: string;
  children?: React.ReactNode; // ações à direita (botões, etc.)
}

const PageTitle = React.memo(function PageTitle({ icon, title, subtitle, badge, children }: PageTitleProps) {
  return (
    <header className="mb-6 sm:mb-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          {badge && (
            <div className="flex items-center gap-2 mb-1.5">
              <span className="h-1.5 w-1.5 rounded-full bg-[#FF087F] animate-pulse" />
              <span className="text-[10px] font-sport font-bold uppercase tracking-[0.2em] text-[#FF087F]">
                {badge}
              </span>
            </div>
          )}
          <h1 className="flex items-center gap-2.5 sm:gap-3.5">
            {icon && (
              <img
                src={icon}
                alt=""
                className="w-8 h-8 sm:w-10 sm:h-10 drop-shadow-md flex-shrink-0 object-contain"
              />
            )}
            <span className="font-sport text-3xl sm:text-4xl md:text-[42px] font-black uppercase tracking-wide text-[#F4F6FA] leading-none">
              {title}
            </span>
          </h1>
          {subtitle && (
            <p className="font-sans text-xs sm:text-sm text-brandMuted mt-1.5 max-w-2xl leading-relaxed">
              {subtitle}
            </p>
          )}
        </div>
        {children && <div className="flex items-center gap-2.5 flex-shrink-0 mt-2 sm:mt-0">{children}</div>}
      </div>
    </header>
  );
});

export default PageTitle;
