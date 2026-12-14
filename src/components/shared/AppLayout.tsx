// Arquivo: src/components/shared/AppLayout.tsx
import { Outlet, useLocation } from 'react-router-dom';
import { Suspense } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Sidebar } from './Sidebar';
import BottomNav from './BottomNav';
import MobileHeader from './MobileHeader';
import { MoreOptionsMenu } from './MoreOptionsMenu';
import { AnimatedBackground } from '@/components/ui/AnimatedBackground';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';
import { isLiveMatchPath } from '@/lib/iosUtils';
import { Skeleton } from '@/components/ui/Skeleton';
import { ErrorBoundary } from './ErrorBoundary';
import { XpLevelUpModal } from '@/features/perfil/components/XpLevelUpModal';

const PageFallback = () => (
  <div className="space-y-4 animate-pulse">
    <div className="flex items-center gap-3">
      <Skeleton className="h-10 w-10 rounded-xl" />
      <Skeleton className="h-8 w-48 rounded-lg" />
    </div>
    <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
      {[1, 2, 3, 4].map((i) => (
        <Skeleton key={i} className="h-24 rounded-2xl" />
      ))}
    </div>
    <Skeleton className="h-48 w-full rounded-2xl" />
    <Skeleton className="h-32 w-full rounded-2xl" />
  </div>
);

export const AppLayout = () => {
  const location = useLocation();
  const { isSidebarCollapsed } = useAppStore();
  const isLiveMatch = isLiveMatchPath(location.pathname);

  return (
    <div className="relative flex h-dvh-screen w-full overflow-hidden">
      <AnimatedBackground showWaves showCircles showTriangles intensity="medium" />

      {/* Mobile Header — logo + notificações + perfil (oculto nas telas de partida ao vivo) */}
      <MobileHeader />

      {/* Sidebar — desktop permanente; mobile via gaveta/menu */}
      <Sidebar />

      {/*
        Mobile  : pt + safe-area-top + pb + safe-area-bottom (ou tela cheia sem header/bottom nav nas partidas ao vivo)
        Desktop : pl = largura da sidebar, sem pt/pb extra
      */}
      <div
        className={cn(
          'relative z-10 flex h-full flex-1 flex-col overflow-y-auto overflow-x-hidden ios-scroll',
          'transition-[padding] duration-300 ease-in-out',
          isLiveMatch
            ? 'pt-0 pb-0'
            : 'pt-[calc(3.5rem+env(safe-area-inset-top,0px))] pb-[calc(5.25rem+env(safe-area-inset-bottom,0px))] lg:pt-0 lg:pb-0',
          // Desktop: recua conforme sidebar
          isSidebarCollapsed ? 'lg:pl-[80px]' : 'lg:pl-[280px]',
        )}
      >
        <main className={cn(
          'flex-1',
          isLiveMatch
            ? 'p-0 lg:px-8 lg:py-8'
            : 'px-3 py-3 sm:px-4 sm:py-5 md:px-6 md:py-6 lg:px-8 lg:py-8',
        )}>
          <div className="mx-auto w-full max-w-[1600px]">
            <ErrorBoundary>
              <Suspense fallback={<PageFallback />}>
                <motion.div
                  key={location.pathname}
                  initial={{ opacity: 0, y: 8 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.18, ease: [0.25, 0.1, 0.25, 1] }}
                >
                  <Outlet />
                </motion.div>
              </Suspense>
            </ErrorBoundary>
          </div>
        </main>

        {/* Footer — visível no desktop */}
        <footer className="mt-auto border-t border-[#273244] bg-[#080B12]/80 backdrop-blur-md py-4 px-4 sm:px-6 lg:px-8 hidden lg:block">
          <div className="mx-auto w-full max-w-[1600px] flex items-center justify-between text-xs text-[#9AA7B8]">
            <p className="flex items-center gap-2 font-sport tracking-wider uppercase">
              <span className="font-bold text-[#FF087F]">FUTLENDAS</span>
              <span>•</span>
              <span>Rachas • Jogadores • Evolução</span>
            </p>
            <p className="flex items-center gap-1 font-sans text-[11px] text-[#9AA7B8]/70">
              Feito Por Lani <span className="text-[#FF087F] animate-pulse">❤️</span>
            </p>
          </div>
        </footer>
      </div>

      {/* Navegação Inferior Mobile */}
      <BottomNav />

      {/* Menu Gaveta Expansível "Mais Opções" */}
      <MoreOptionsMenu />

      {/* Modal global de exibição única para Bônus Retroativos de Carreira e Novos Level-Ups */}
      <XpLevelUpModal suppressed={isLiveMatch} />
    </div>
  );
};
