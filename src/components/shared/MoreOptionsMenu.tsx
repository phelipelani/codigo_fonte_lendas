// Arquivo: src/components/shared/MoreOptionsMenu.tsx
// Menu expansível "Mais Opções" mobile estilo bottom sheet nativo
import React from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  X,
  ChevronRight,
  User,
  LogOut,
  Zap,
  Images,
  Shield,
  Layers,
  Sparkles,
} from 'lucide-react';
import { useAuth } from '@/hooks/useAuth';
import { useAppStore } from '@/store/useAppStore';
import { cn } from '@/lib/utils';

// Ícones personalizados
import icCartolendas from '@/assets/icones/cartolendas.webp';
import icPartidas from '@/assets/icones/partidas.webp';
import icHallDaFama from '@/assets/icones/halldafama.webp';
import icTimes from '@/assets/icones/times.webp';
import icJogadores from '@/assets/icones/jogadores.webp';
import icEstatisticas from '@/assets/icones/estatisticas.webp';
import icLigas from '@/assets/icones/ligas.webp';

interface ModuleItem {
  to?: string;
  action?: () => void;
  title: string;
  description: string;
  icon: React.ReactNode;
  badge?: string;
  badgeColor?: 'pink' | 'lime' | 'cyan';
  adminOnly?: boolean;
  destructive?: boolean;
}

export const MoreOptionsMenu: React.FC = () => {
  const navigate = useNavigate();
  const { user, isAdmin, logout } = useAuth();
  const { isMoreMenuOpen, setMoreMenuOpen } = useAppStore();

  const handleClose = () => {
    setMoreMenuOpen(false);
  };

  const handleNavigate = (to?: string, action?: () => void) => {
    setMoreMenuOpen(false);
    if (action) {
      action();
    } else if (to) {
      navigate(to);
    }
  };

  const operationalModules: ModuleItem[] = [
    {
      to: '/cartolendas',
      title: 'Cartolendas',
      description: 'Fantasy game oficial, escalações e pontuação',
      icon: <img src={icCartolendas} alt="Cartolendas" className="w-5 h-5 object-contain" />,
      badge: 'Destaque',
      badgeColor: 'pink',
    },
    {
      to: '/bets',
      title: 'Lendas Bets',
      description: 'Palpites e apostas esportivas nos rachas',
      icon: <Zap size={20} className="text-[#A3FF12]" />,
      badge: 'Novo',
      badgeColor: 'lime',
    },
    {
      to: '/partidas',
      title: 'Partidas',
      description: 'Histórico completo de jogos, placares e súmulas',
      icon: <img src={icPartidas} alt="Partidas" className="w-5 h-5 object-contain" />,
    },
    {
      to: '/hall-da-fama',
      title: 'Hall da Fama',
      description: 'Recordistas, maiores artilheiros e lendas eternas',
      icon: <img src={icHallDaFama} alt="Hall da Fama" className="w-5 h-5 object-contain" />,
    },
    {
      to: '/desempenho',
      title: 'Desempenho',
      description: 'Estatísticas avançadas, gráficos e métricas de desempenho',
      icon: <img src={icEstatisticas} alt="Desempenho" className="w-5 h-5 object-contain" />,
    },
    {
      to: '/album',
      title: 'Álbum de Figurinhas',
      description: 'Colecionáveis digitais, pacotes e mural do racha',
      icon: <Images size={20} className="text-[#FF087F]" />,
      badge: 'Coleção',
      badgeColor: 'pink',
    },
    {
      to: '/times',
      title: 'Times',
      description: 'Gerenciamento de equipes, escudos e plantéis',
      icon: <img src={icTimes} alt="Times" className="w-5 h-5 object-contain" />,
      adminOnly: true,
    },
    {
      to: '/jogadores',
      title: 'Jogadores',
      description: 'Cadastro de atletas, posições e atributos técnicos',
      icon: <img src={icJogadores} alt="Jogadores" className="w-5 h-5 object-contain" />,
      adminOnly: true,
    },
    {
      to: '/rachoes',
      title: 'Rachões',
      description: 'Encontros semanais, montagem equilibrada e súmulas',
      icon: <img src={icLigas} alt="Rachões" className="w-5 h-5 object-contain" />,
    },
  ];

  const accountModules: ModuleItem[] = [
    {
      to: '/vestiario',
      title: 'Meu Vestiário',
      description: user?.nome ? `Conectado como ${user.nome}` : 'Identidade, Card de Lenda e conquistas',
      icon: <User size={20} className="text-[#38BDF8]" />,
    },
    {
      action: () => {
        logout();
        navigate('/login');
      },
      title: 'Sair da Conta',
      description: 'Encerrar sessão neste dispositivo',
      icon: <LogOut size={20} className="text-[#EF4444]" />,
      destructive: true,
    },
  ];

  return (
    <AnimatePresence>
      {isMoreMenuOpen && (
        <>
          {/* Backdrop Escuro */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={handleClose}
            className="fixed inset-0 z-[1070] bg-[#080B12]/80 backdrop-blur-md lg:hidden"
          />

          {/* Drawer Deslizante Inferior */}
          <motion.div
            initial={{ y: '100%' }}
            animate={{ y: 0 }}
            exit={{ y: '100%' }}
            transition={{ type: 'spring', damping: 28, stiffness: 320 }}
            className="fixed inset-x-0 bottom-0 z-[1080] max-h-[88dvh] rounded-t-3xl border-t border-[#273244] bg-[#080B12] shadow-2xl flex flex-col lg:hidden transform-gpu"
          >
            {/* Puxador Superior */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="h-1.5 w-12 rounded-full bg-[#273244]" />
            </div>

            {/* Cabeçalho do Drawer */}
            <div className="flex items-center justify-between px-5 py-3 border-b border-[#273244]/60">
              <div>
                <div className="flex items-center gap-2">
                  <span className="h-2 w-2 rounded-full bg-[#FF087F] animate-pulse" />
                  <h3 className="font-sport text-lg sm:text-xl font-black uppercase tracking-wider text-[#F4F6FA]">
                    Mais Opções
                  </h3>
                </div>
                <p className="font-sans text-[11px] text-[#9AA7B8] mt-0.5">
                  Navegue pelos módulos e gerencie sua conta
                </p>
              </div>

              <button
                onClick={handleClose}
                aria-label="Fechar menu de opções"
                className="flex h-9 w-9 items-center justify-center rounded-xl border border-[#273244] bg-[#111722] text-[#9AA7B8] hover:text-[#F4F6FA] hover:border-[#FF087F]/40 active:scale-95 transition-all"
              >
                <X size={18} />
              </button>
            </div>

            {/* Conteúdo com Rolagem Interna */}
            <div className="flex-1 overflow-y-auto ios-scroll px-4 py-4 space-y-5 safe-area-drawer">
              {/* Seção 1: Módulos Operacionais */}
              <div>
                <div className="flex items-center gap-2 mb-2.5 px-1">
                  <Layers size={14} className="text-[#FF087F]" />
                  <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#9AA7B8]">
                    Módulos do Sistema
                  </span>
                </div>

                <div className="space-y-2">
                  {operationalModules
                    .filter((item) => !item.adminOnly || isAdmin)
                    .map((item, idx) => (
                      <motion.button
                        key={item.title + idx}
                        whileTap={{ scale: 0.98 }}
                        onClick={() => handleNavigate(item.to, item.action)}
                        className={cn(
                          'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left',
                          'bg-[#111722]/90 border-[#273244] hover:bg-[#1C2635] hover:border-[#FF087F]/40',
                          'group',
                        )}
                      >
                        <div className="flex items-center gap-3.5 min-w-0">
                          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#1C2635] border border-[#273244] group-hover:scale-105 transition-transform">
                            {item.icon}
                          </div>
                          <div className="min-w-0">
                            <div className="flex items-center gap-2">
                              <span className="font-sport text-sm font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
                                {item.title}
                              </span>
                              {item.badge && (
                                <span
                                  className={cn(
                                    'text-[9px] font-sport font-black px-1.5 py-0.5 rounded uppercase tracking-wider',
                                    item.badgeColor === 'pink' &&
                                      'bg-[#FF087F]/15 text-[#FF087F] border border-[#FF087F]/30',
                                    item.badgeColor === 'lime' &&
                                      'bg-[#A3FF12]/15 text-[#A3FF12] border border-[#A3FF12]/30',
                                  )}
                                >
                                  {item.badge}
                                </span>
                              )}
                            </div>
                            <p className="font-sans text-[11px] text-[#9AA7B8] truncate mt-0.5">
                              {item.description}
                            </p>
                          </div>
                        </div>

                        <ChevronRight
                          size={16}
                          className="shrink-0 text-[#9AA7B8]/40 group-hover:text-[#FF087F] group-hover:translate-x-0.5 transition-all"
                        />
                      </motion.button>
                    ))}
                </div>
              </div>

              {/* Seção 2: Minha Conta */}
              <div>
                <div className="flex items-center gap-2 mb-2.5 px-1">
                  <Shield size={14} className="text-[#38BDF8]" />
                  <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#9AA7B8]">
                    Minha Conta
                  </span>
                </div>

                <div className="space-y-2">
                  {accountModules.map((item, idx) => (
                    <motion.button
                      key={item.title + idx}
                      whileTap={{ scale: 0.98 }}
                      onClick={() => handleNavigate(item.to, item.action)}
                      className={cn(
                        'w-full flex items-center justify-between p-3 rounded-2xl border transition-all text-left',
                        item.destructive
                          ? 'bg-[#EF4444]/10 border-[#EF4444]/30 hover:bg-[#EF4444]/20 hover:border-[#EF4444]/50'
                          : 'bg-[#111722]/90 border-[#273244] hover:bg-[#1C2635] hover:border-[#38BDF8]/40',
                        'group',
                      )}
                    >
                      <div className="flex items-center gap-3.5 min-w-0">
                        <div
                          className={cn(
                            'flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border group-hover:scale-105 transition-transform',
                            item.destructive
                              ? 'bg-[#EF4444]/15 border-[#EF4444]/30'
                              : 'bg-[#1C2635] border-[#273244]',
                          )}
                        >
                          {item.icon}
                        </div>
                        <div className="min-w-0">
                          <span
                            className={cn(
                              'font-sport text-sm font-bold uppercase tracking-wider truncate block',
                              item.destructive ? 'text-[#EF4444]' : 'text-[#F4F6FA]',
                            )}
                          >
                            {item.title}
                          </span>
                          <p className="font-sans text-[11px] text-[#9AA7B8] truncate mt-0.5">
                            {item.description}
                          </p>
                        </div>
                      </div>

                      <ChevronRight
                        size={16}
                        className={cn(
                          'shrink-0 transition-all group-hover:translate-x-0.5',
                          item.destructive
                            ? 'text-[#EF4444]/60 group-hover:text-[#EF4444]'
                            : 'text-[#9AA7B8]/40 group-hover:text-[#38BDF8]',
                        )}
                      />
                    </motion.button>
                  ))}
                </div>
              </div>
            </div>

            {/* Espaço seguro inferior */}
            <div className="pb-[calc(1rem+env(safe-area-inset-bottom,0px))]" />
          </motion.div>
        </>
      )}
    </AnimatePresence>
  );
};

export default MoreOptionsMenu;
