// Arquivo: src/components/shared/BottomNav.tsx
// Navegação inferior mobile nativa do FutLendas — 5 abas principais de referência
import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ClipboardList, Wallet, MoreHorizontal } from 'lucide-react';
import { cn } from '@/lib/utils';
import { useAppStore } from '@/store/useAppStore';

// Ícones oficiais
import icDashboard from '@/assets/icones/dashboard.webp';
import icCampeonatos from '@/assets/icones/campeonatos.webp';

const NavIcon = ({ src, alt, size = 20 }: { src: string; alt: string; size?: number }) => (
  <img src={src} alt={alt} style={{ width: size, height: size }} className="object-contain" />
);

interface NavTab {
  id: string;
  to?: string;
  label: string;
  icon: React.ReactNode;
  end?: boolean;
  isMore?: boolean;
}

const BottomNav = React.memo(function BottomNav() {
  const location = useLocation();
  const { isMoreMenuOpen, setMoreMenuOpen } = useAppStore();

  // Oculta a barra inferior nas telas de partidas ao vivo para liberar espaço total no celular
  const isLiveMatchRoute =
    /^\/(rachoes|campeonatos)\/[^/]+\/(rodadas\/[^/]+\/)?partidas(\/|$)/.test(location.pathname) ||
    /^\/ligas\/[^/]+\/rodadas\/[^/]+\/partidas(\/|$)/.test(location.pathname) ||
    /^\/campeonatos\/[^/]+\/partida\/[^/]+(\/|$)/.test(location.pathname);

  if (isLiveMatchRoute) {
    return null;
  }

  // Rotas fixas da barra
  const mainPaths = ['/', '/rachoes', '/campeonatos', '/financeiro'];
  const isOtherActive = !mainPaths.some((p) =>
    p === '/' ? location.pathname === '/' : location.pathname.startsWith(p),
  );

  const tabs: NavTab[] = [
    {
      id: 'inicio',
      to: '/',
      label: 'Início',
      end: true,
      icon: <NavIcon src={icDashboard} alt="Início" size={20} />,
    },
    {
      id: 'rachoes',
      to: '/rachoes',
      label: 'Rachões',
      icon: <ClipboardList size={20} className="text-current" />,
    },
    {
      id: 'campeonatos',
      to: '/campeonatos',
      label: 'Campeonatos',
      icon: <NavIcon src={icCampeonatos} alt="Campeonatos" size={20} />,
    },
    {
      id: 'financeiro',
      to: '/financeiro',
      label: 'Financeiro',
      icon: <Wallet size={20} className="text-current" />,
    },
    {
      id: 'mais',
      label: 'Mais',
      isMore: true,
      icon: <MoreHorizontal size={22} className="text-current" />,
    },
  ];

  return (
    <nav
      className={cn(
        'fixed bottom-0 left-0 right-0 z-[1060] lg:hidden',
        'border-t border-[#273244]',
        'bg-[#080B12]/95 backdrop-blur-xl',
        'safe-area-bottom',
      )}
    >
      <div className="flex items-stretch justify-around h-16 max-w-lg mx-auto px-1">
        {tabs.map((tab) => {
          if (tab.isMore) {
            const isActive = isMoreMenuOpen || isOtherActive;
            return (
              <button
                key={tab.id}
                onClick={() => setMoreMenuOpen(!isMoreMenuOpen)}
                aria-label="Abrir mais opções"
                className="relative flex flex-col items-center justify-center flex-1 min-w-0 py-1 group outline-none"
              >
                {/* Indicador ativo */}
                {isActive && (
                  <motion.div
                    layoutId="bottomnav-indicator"
                    className="absolute top-0 left-3 right-3 h-[2.5px] rounded-full bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#FF087F] shadow-[0_0_8px_rgba(255,8,127,0.7)]"
                    transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                  />
                )}

                {/* Glow de fundo */}
                {isActive && (
                  <motion.div
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="absolute inset-x-2 top-1 bottom-1 rounded-xl bg-[#FF087F]/[0.10]"
                  />
                )}

                {/* Ícone */}
                <motion.div
                  whileTap={{ scale: 0.85 }}
                  className={cn(
                    'relative z-10 flex items-center justify-center w-7 h-7 mb-0.5 transition-all duration-200',
                    isActive
                      ? 'text-[#FF087F] scale-110 drop-shadow-[0_0_8px_rgba(255,8,127,0.4)]'
                      : 'text-[#9AA7B8] opacity-70 group-active:scale-90',
                  )}
                >
                  {tab.icon}
                </motion.div>

                {/* Label */}
                <span
                  className={cn(
                    'relative z-10 text-[10px] font-sport uppercase tracking-wider transition-all duration-200 leading-none',
                    isActive
                      ? 'text-[#FF087F] font-black'
                      : 'text-[#9AA7B8] font-bold group-active:text-white',
                  )}
                >
                  {tab.label}
                </span>
              </button>
            );
          }

          const isActive = tab.end
            ? location.pathname === tab.to
            : location.pathname.startsWith(tab.to!);

          return (
            <NavLink
              key={tab.id}
              to={tab.to!}
              end={tab.end}
              onClick={() => isMoreMenuOpen && setMoreMenuOpen(false)}
              className="relative flex flex-col items-center justify-center flex-1 min-w-0 py-1 group"
            >
              {/* Indicador ativo */}
              {isActive && (
                <motion.div
                  layoutId="bottomnav-indicator"
                  className="absolute top-0 left-3 right-3 h-[2.5px] rounded-full bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#FF087F] shadow-[0_0_8px_rgba(255,8,127,0.7)]"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}

              {/* Glow de fundo */}
              {isActive && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.8 }}
                  animate={{ opacity: 1, scale: 1 }}
                  className="absolute inset-x-2 top-1 bottom-1 rounded-xl bg-[#FF087F]/[0.10]"
                />
              )}

              {/* Ícone */}
              <motion.div
                whileTap={{ scale: 0.85 }}
                className={cn(
                  'relative z-10 flex items-center justify-center w-7 h-7 mb-0.5 transition-all duration-200',
                  isActive
                    ? 'text-[#FF087F] scale-110 drop-shadow-[0_0_8px_rgba(255,8,127,0.4)]'
                    : 'text-[#9AA7B8] opacity-70 group-active:scale-90',
                )}
              >
                {tab.icon}
              </motion.div>

              {/* Label */}
              <span
                className={cn(
                  'relative z-10 text-[10px] font-sport uppercase tracking-wider transition-all duration-200 leading-none',
                  isActive
                    ? 'text-[#FF087F] font-black'
                    : 'text-[#9AA7B8] font-bold group-active:text-white',
                )}
              >
                {tab.label}
              </span>
            </NavLink>
          );
        })}
      </div>

      {/* Safe area para dispositivos com barra inferior */}
      <style>{`
        .safe-area-bottom {
          padding-bottom: env(safe-area-inset-bottom, 0px);
        }
      `}</style>
    </nav>
  );
});

export default BottomNav;
