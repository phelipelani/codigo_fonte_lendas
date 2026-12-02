// Arquivo: src/components/shared/AnimatedTabs.tsx
// Tabs com animação de slide horizontal + indicator animado
import React, { useRef, useEffect, useCallback } from 'react';
import { motion } from 'framer-motion';
import { cn } from '@/lib/utils';

export interface TabItem {
  id: string;
  label: string;
  icon?: React.ReactNode;
}

interface AnimatedTabsProps {
  tabs: TabItem[];
  activeTab: string;
  onTabChange: (tabId: string) => void;
  children: React.ReactNode; // Conteúdo da tab ativa
  variant?: 'pills' | 'underline';
  accentColor?: 'cyan' | 'pink';
  className?: string;
}

const AnimatedTabs = React.memo(function AnimatedTabs({
  tabs,
  activeTab,
  onTabChange,
  children,
  variant = 'pills',
  accentColor = 'cyan',
  className,
}: AnimatedTabsProps) {
  const scrollRef = useRef<HTMLDivElement>(null);

  const handleTabClick = useCallback(
    (tabId: string) => {
      if (tabId !== activeTab) onTabChange(tabId);
    },
    [activeTab, onTabChange],
  );

  // Scroll a tab ativa para vista no mobile
  useEffect(() => {
    const container = scrollRef.current;
    if (!container) return;
    const activeEl = container.querySelector('[data-active="true"]') as HTMLElement;
    if (activeEl) {
      const containerRect = container.getBoundingClientRect();
      const elRect = activeEl.getBoundingClientRect();
      const scrollLeft =
        activeEl.offsetLeft - containerRect.width / 2 + elRect.width / 2;
      if (typeof container.scrollTo === 'function') container.scrollTo({ left: scrollLeft, behavior: 'smooth' });
    }
  }, [activeTab]);

  const isPills = variant === 'pills';

  return (
    <div className={className}>
      {/* Tab bar */}
      <div
        ref={scrollRef}
        className={cn(
          'flex overflow-x-auto ios-scroll scrollbar-hide gap-1.5 pb-1 mb-4',
          isPills ? '' : 'border-b border-white/[0.06]',
        )}
      >
        {tabs.map((tab) => {
          const isActive = tab.id === activeTab;
          return (
            <button
              key={tab.id}
              data-active={isActive}
              onClick={() => handleTabClick(tab.id)}
              className={cn(
                'relative flex items-center gap-2 px-4 py-2.5 min-h-[40px] text-xs font-black uppercase tracking-wider whitespace-nowrap transition-all duration-200',
                isPills && 'rounded-full border',
                isPills && isActive
                  ? (accentColor === 'pink'
                      ? 'bg-[#FF087F] text-white border-[#FF087F] shadow-[0_0_18px_rgba(255,8,127,0.4)] scale-[1.02]'
                      : 'bg-gradient-to-r from-cyan-600 to-teal-600 text-white border-cyan-500/50 shadow-lg shadow-cyan-500/20 scale-[1.02]')
                  : isPills
                    ? (accentColor === 'pink'
                        ? 'text-[#9AA7B8] border-[#273244] bg-[#111722]/90 hover:bg-[#1C2635] hover:text-white active:scale-95'
                        : 'text-white/40 border-white/[0.06] bg-white/[0.02] hover:bg-white/[0.05] hover:text-white/60 active:scale-95')
                    : '',
                !isPills && isActive && 'text-cyan-400',
                !isPills && !isActive && 'text-white/40 hover:text-white/60',
              )}
            >
              {tab.icon && (
                <span className={cn('flex-shrink-0', isActive ? '' : 'opacity-60')}>
                  {tab.icon}
                </span>
              )}
              {tab.label}

              {/* Underline indicator */}
              {!isPills && isActive && (
                <motion.div
                  layoutId="tab-underline"
                  className="absolute -bottom-[1px] left-2 right-2 h-[2px] rounded-full bg-gradient-to-r from-cyan-400 to-teal-400"
                  transition={{ type: 'spring', stiffness: 500, damping: 35 }}
                />
              )}
            </button>
          );
        })}
      </div>

      {/* Tab content sem AnimatePresence mode="wait" nem overflow-hidden (evita travar oculto no iOS WebKit) */}
      <div className="relative overflow-x-clip">
        <motion.div
          key={activeTab}
          initial={{ opacity: 0.9, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.16, ease: 'easeOut' }}
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
});

export default AnimatedTabs;
