// Arquivo: src/components/shared/Sidebar.tsx

import { NavLink, Link, useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  LogOut,
  ChevronLeft,
  User,
  Menu,
  X,
  Crown,
  ClipboardList,
  Images,
  Zap,
  Wallet,
} from 'lucide-react';
import logoLendas from '@/assets/Logo.webp';
import { useAuth } from '@/hooks/useAuth';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

// Ícones customizados
import icDashboard from '@/assets/icones/dashboard.webp';
import icLigas from '@/assets/icones/ligas.webp';
import icCampeonatos from '@/assets/icones/campeonatos.webp';
import icCartolendas from '@/assets/icones/cartolendas.webp';
import icPartidas from '@/assets/icones/partidas.webp';
import icHallDaFama from '@/assets/icones/halldafama.webp';
import icTimes from '@/assets/icones/times.webp';
import icJogadores from '@/assets/icones/jogadores.webp';
import icEstatisticas from '@/assets/icones/estatisticas.webp';

const NavIcon = ({ src, alt }: { src: string; alt: string }) => (
  <img src={src} alt={alt} className="w-[22px] h-[22px] object-contain" />
);

const textVariants = {
  visible: { opacity: 1, x: 0, transition: { delay: 0.1, duration: 0.2 } },
  hidden: { opacity: 0, x: -10, transition: { duration: 0.1 } },
};

const navLinks = [
  { to: '/', icon: <NavIcon src={icDashboard} alt="Dashboard" />, label: 'Dashboard' },
  { to: '/vestiario', icon: <User size={22} />, label: 'Vestiário' },
  { to: '/rachoes', icon: <NavIcon src={icLigas} alt="Rachões" />, label: 'Rachões' },
  { to: '/campeonatos', icon: <NavIcon src={icCampeonatos} alt="Campeonatos" />, label: 'Campeonatos' },
  { to: '/cartolendas', icon: <NavIcon src={icCartolendas} alt="Cartolendas" />, label: 'Cartolendas', highlight: true },
  { to: '/bets', icon: <Zap size={22} />, label: 'Lendas Bets', highlight: 'green' as const },
  { to: '/partidas', icon: <NavIcon src={icPartidas} alt="Partidas" />, label: 'Partidas' },
  { to: '/hall-da-fama', icon: <NavIcon src={icHallDaFama} alt="Hall da Fama" />, label: 'Hall da Fama' },
  { to: '/times', icon: <NavIcon src={icTimes} alt="Times" />, label: 'Times', adminOnly: true },
  { to: '/jogadores', icon: <NavIcon src={icJogadores} alt="Jogadores" />, label: 'Jogadores', adminOnly: true },
  { to: '/desempenho', icon: <NavIcon src={icEstatisticas} alt="Desempenho" />, label: 'Desempenho' },
  { to: '/racha', icon: <ClipboardList size={22} />, label: 'Racha' },
  { to: '/album', icon: <Images size={22} />, label: 'Álbum', highlight: 'pink' as const },
  { to: '/financeiro', icon: <Wallet size={22} />, label: 'Financeiro', adminOnly: true, highlight: 'green' as const },
];

const highlightStyles = {
  purple: 'text-violet-300 border border-violet-500/25 hover:bg-violet-500/10 hover:text-violet-200',
  gold:   'text-yellow-300 border border-yellow-500/25 hover:bg-yellow-500/10 hover:text-yellow-200',
  pink:   'text-pink-300 border border-pink-500/25 hover:bg-pink-500/10 hover:text-pink-200',
  green:  'text-green-300 border border-green-500/25 hover:bg-green-500/10 hover:text-green-200',
};

export const Sidebar = () => {
  const navigate = useNavigate();
  const { logout, user, isAdmin } = useAuth();
  
  const {
    isSidebarOpen,
    setSidebarOpen,
    isSidebarCollapsed,
    toggleSidebarCollapse
  } = useAppStore();

  const handleLogout = () => {
    logout();
    setSidebarOpen(false);
    navigate('/login');
  };

  return (
    <>
      {/* Backdrop escuro clicável no mobile */}
      {isSidebarOpen && (
        <div
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 z-[1045] bg-black/70 backdrop-blur-sm lg:hidden"
          aria-hidden="true"
        />
      )}

      {/* BOTÃO HAMBURGUER – MOBILE (oculto, agora usa BottomNav) */}
      {/* Mantemos apenas como fallback quando sidebar está aberta para fechar */}
      {isSidebarOpen && (
        <button
          onClick={() => setSidebarOpen(false)}
          aria-label="Fechar menu"
          className={cn(
            "fixed top-[calc(1rem+env(safe-area-inset-top,0px))] left-4 z-[1100] rounded-xl p-2.5 transition-all duration-200",
            "bg-[#080B12]/90 backdrop-blur-md shadow-xl border border-brandBorder",
            "hover:bg-[#111722] hover:border-brandPink/40 hover:shadow-2xl",
            "active:scale-95 lg:hidden"
          )}
        >
          <X size={22} className="text-[#F4F6FA]" />
        </button>
      )}

      {/* BOTÃO HAMBURGUER – DESKTOP */}
      {isSidebarCollapsed && (
        <button
          onClick={toggleSidebarCollapse}
          aria-label="Expandir menu lateral"
          className={cn(
            "hidden lg:block fixed top-4 left-4 z-[1100] rounded-xl p-2.5 transition-all duration-200",
            "bg-[#080B12]/90 backdrop-blur-md shadow-xl border border-brandBorder",
            "hover:bg-[#111722] hover:border-brandPink/40 hover:shadow-2xl",
            "active:scale-95"
          )}
        >
          <Menu size={22} className="text-[#F4F6FA]" />
        </button>
      )}

      {/* SIDEBAR */}
      <motion.nav
        className={cn(
          "fixed top-0 left-0 z-[1050] flex h-[100dvh] max-h-[100dvh] flex-col",
          "bg-[#080B12]/95 backdrop-blur-xl border-r border-[#273244]",
          "text-[#9AA7B8] shadow-2xl transition-all duration-300 ease-in-out",
          "overflow-hidden safe-area-top safe-area-bottom transform-gpu",
          isSidebarOpen ? "left-0 w-[280px]" : "-left-full w-[280px]",
          "lg:left-0 lg:shadow-none",
          isSidebarCollapsed ? "lg:w-[80px]" : "lg:w-[280px]"
        )}
      >
        {/* Linha brilhante no topo */}
        <div className="absolute top-0 left-0 right-0 h-px bg-gradient-to-r from-transparent via-[#FF087F]/50 to-transparent" />

        <div className="flex flex-col h-full overflow-y-auto overflow-x-hidden ios-scroll custom-scrollbar py-3 px-3">
          
          {/* HEADER */}
          <div className="flex-shrink-0 mb-3">
            <div className={cn("flex items-center gap-2", isSidebarCollapsed && "flex-col")}>
              <Link 
                to="/" 
                className={cn(
                  "group flex items-center gap-2.5 overflow-hidden rounded-xl p-2 transition-all duration-300",
                  "hover:bg-[#1C2635] border border-transparent hover:border-[#273244]",
                  isSidebarCollapsed ? "w-full justify-center" : "flex-1"
                )} 
                onClick={() => setSidebarOpen(false)}
              >
                <div className="relative flex-shrink-0">
                  <div className="absolute inset-0 rounded-full bg-[#FF087F]/20 opacity-0 blur-lg transition-opacity duration-300 group-hover:opacity-100" />
                  <img src={logoLendas} alt="FutLendas Logo" className="relative h-8 w-auto drop-shadow-xl transition-transform duration-300 group-hover:scale-105" />
                </div>
                <AnimatePresence>
                  {!isSidebarCollapsed && (
                    <motion.span 
                      variants={textVariants} 
                      initial="hidden" 
                      animate="visible" 
                      exit="hidden" 
                      className="font-sport text-lg font-black tracking-wider text-[#F4F6FA] uppercase truncate"
                    >
                      Fut<span className="text-[#FF087F]">Lendas</span>
                    </motion.span>
                  )}
                </AnimatePresence>
              </Link>

              {/* LINK DE VESTIÁRIO */}
              <AnimatePresence>
                {!isSidebarCollapsed && (
                  <motion.div initial={{ opacity: 0, scale: 0.8 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0, scale: 0.8 }} transition={{ duration: 0.2 }} className="flex-1">
                    <Link 
                      to="/vestiario" 
                      onClick={() => setSidebarOpen(false)} 
                      title="Meu Vestiário"
                      className="group relative flex w-full items-center gap-2 rounded-xl p-2 transition-all duration-200 hover:bg-[#1C2635] border border-transparent hover:border-[#273244]"
                    >
                      <div className="relative flex-shrink-0">
                        <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#273244] bg-[#111722] text-[#F4F6FA] shadow-sm transition-all duration-200 group-hover:border-[#FF087F]/40 group-hover:scale-105">
                          <User size={15} />
                        </div>
                        {user?.role === "admin" && (
                          <div className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#080B12] bg-gradient-to-br from-yellow-400 to-amber-600 shadow-sm">
                            <Crown size={8} className="text-white" fill="currentColor" />
                          </div>
                        )}
                      </div>
                      <div className="flex flex-col overflow-hidden min-w-0 flex-1">
                        <span className="truncate font-semibold text-[#F4F6FA] text-xs leading-tight font-sans">{user?.username}</span>
                        <span className="text-[10px] font-medium text-[#9AA7B8] flex items-center gap-0.5 truncate leading-tight font-sport tracking-wider uppercase">
                          {user?.role === "admin" ? <><Crown size={9} className="text-yellow-400 flex-shrink-0" />Admin</> : "Jogador"}
                        </span>
                      </div>
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>

              {isSidebarCollapsed && (
                <Link 
                  to="/perfil" 
                  onClick={() => setSidebarOpen(false)} 
                  className="group relative flex w-full items-center justify-center rounded-lg p-2 transition-all duration-200 hover:bg-[#1C2635] border border-transparent hover:border-[#273244]"
                >
                  <div className="relative">
                    <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-[#273244] bg-[#111722] text-[#F4F6FA] shadow-sm transition-all duration-200 group-hover:border-[#FF087F]/40 group-hover:scale-105">
                      <User size={15} />
                    </div>
                    {user?.role === "admin" && (
                      <div className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full border border-[#080B12] bg-gradient-to-br from-yellow-400 to-amber-600 shadow-sm">
                        <Crown size={8} className="text-white" fill="currentColor" />
                      </div>
                    )}
                  </div>
                </Link>
              )}
            </div>
          </div>

          <div className="mb-2 h-px bg-gradient-to-r from-transparent via-[#273244] to-transparent flex-shrink-0" />

          {/* LINKS */}
          <ul className="flex-1 list-none space-y-1 overflow-y-auto overflow-x-hidden pr-1 custom-scrollbar min-h-0">
            {navLinks.filter((link) => !link.adminOnly || isAdmin).map((link) => (
              <li key={link.to}>
                <NavLink 
                  to={link.to} 
                  end={link.to === "/"} 
                  title={link.label} 
                  onClick={() => setSidebarOpen(false)} 
                  className={({ isActive }) => cn(
                    "group relative flex items-center gap-3 overflow-hidden whitespace-nowrap rounded-xl p-2.5 text-xs font-bold transition-all duration-200",
                    isSidebarCollapsed && "justify-center",
                    isActive 
                      ? "bg-gradient-to-r from-[#FF087F] to-[#FF2692] text-white shadow-lg shadow-[#FF087F]/30" 
                      : link.highlight === 'green'
                        ? "text-[#A3FF12] hover:bg-[#A3FF12]/10 hover:text-white border border-[#A3FF12]/20"
                        : link.highlight === 'pink'
                          ? "text-[#FF087F] hover:bg-[#FF087F]/10 hover:text-white border border-[#FF087F]/20"
                          : "text-[#9AA7B8] hover:bg-[#1C2635] hover:text-[#F4F6FA]"
                  )}
                >
                  <span className={cn("relative z-10 flex-shrink-0 transition-transform duration-200 group-hover:scale-110", isSidebarCollapsed && "m-0")}>
                    {link.icon}
                  </span>
                  <AnimatePresence>
                    {!isSidebarCollapsed && (
                      <motion.span variants={textVariants} initial="hidden" animate="visible" exit="hidden" className="relative z-10 uppercase font-sport tracking-wider text-xs">
                        {link.label}
                      </motion.span>
                    )}
                  </AnimatePresence>
                </NavLink>
              </li>
            ))}
          </ul>

          <div className="my-2 h-px bg-gradient-to-r from-transparent via-[#273244] to-transparent flex-shrink-0" />

          {/* FOOTER */}
          <div className="flex-shrink-0 space-y-1.5">
            <Button 
              variant="ghost" 
              onClick={handleLogout} 
              className={cn(
                "group relative w-full justify-start gap-3 rounded-xl text-[#9AA7B8] transition-all duration-200 h-9 p-2 font-sport uppercase tracking-wider text-xs",
                "hover:bg-red-500/10 hover:text-red-400 border border-transparent hover:border-red-500/30 active:scale-95",
                isSidebarCollapsed && "justify-center"
              )}
            >
              <span className={cn("flex-shrink-0 transition-transform duration-200 group-hover:scale-110 group-hover:-rotate-12", isSidebarCollapsed && "m-0")}>
                <LogOut size={17} />
              </span>
              <AnimatePresence>
                {!isSidebarCollapsed && (
                  <motion.span variants={textVariants} initial="hidden" animate="visible" exit="hidden">
                    Sair
                  </motion.span>
                )}
              </AnimatePresence>
            </Button>
            
            {!isSidebarCollapsed && (
              <Button 
                variant="ghost" 
                size="sm" 
                onClick={toggleSidebarCollapse} 
                className="hidden lg:flex w-full justify-center gap-2 text-[#9AA7B8]/60 transition-all duration-200 hover:text-[#F4F6FA] hover:bg-[#1C2635] rounded-xl border border-transparent hover:border-[#273244] h-8 font-sport uppercase tracking-wider"
              >
                <ChevronLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-1" />
                <span className="text-[11px] font-bold">Recolher</span>
              </Button>
            )}
          </div>
        </div>
      </motion.nav>

      {/* Overlay Mobile */}
      <AnimatePresence>
        {isSidebarOpen && (
          <motion.div 
            key="mobile-overlay" 
            onClick={() => setSidebarOpen(false)} 
            initial={{ opacity: 0 }} 
            animate={{ opacity: 1 }} 
            exit={{ opacity: 0 }} 
            transition={{ duration: 0.2 }} 
            className="fixed inset-0 z-[1040] bg-black/75 backdrop-blur-sm lg:hidden" 
          />
        )}
      </AnimatePresence>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: rgba(39, 50, 68, 0.7); border-radius: 10px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: rgba(255, 8, 127, 0.5); }
      `}</style>
    </>
  );
};