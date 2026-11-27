// Arquivo: src/features/ligas/components/LigaCard.tsx
import { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Calendar, 
  Trophy, 
  Edit, 
  Trash2, 
  ArrowRight, 
  CheckCircle, 
  Clock,
  XCircle,
  StopCircle,
  Zap,
  Target
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { Liga } from '@/@types';
import { Button } from '@/components/ui/Button';
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/AlertDialog';
import { useRodadasDaLiga } from '../api/useRodadasDaLiga';
import { cn, parseApiDate, formatDateShortMonth } from '@/lib/utils';

type LigaCardProps = {
  liga: Liga;
  onEdit: (id: number) => void;
  onDelete: (id: number) => void;
  onFinalizar?: (id: number) => void;
  index: number;
};

export const LigaCard = ({ liga, onEdit, onDelete, onFinalizar, index }: LigaCardProps) => {
  const [deleteDialogOpen, setDeleteDialogOpen] = useState(false);
  const [finalizarDialogOpen, setFinalizarDialogOpen] = useState(false);
  const { data: rodadas } = useRodadasDaLiga(liga.id);

  const formatarData = (dataString: string) => {
    const { dia, mes } = formatDateShortMonth(dataString);
    return `${dia} ${mes}`;
  };

  // Status da liga
  const hoje = new Date();
  hoje.setHours(0, 0, 0, 0);
  const dataInicio = parseApiDate(liga.data_inicio) || new Date(0);
  dataInicio.setHours(0, 0, 0, 0);
  const dataFim = parseApiDate(liga.data_fim) || new Date(0);
  dataFim.setHours(23, 59, 59, 999);

  const foiFinalizadaManualmente = !!liga.finalizada_em;
  const isAtiva = !foiFinalizadaManualmente && hoje >= dataInicio && hoje <= dataFim;
  const isEncerrada = foiFinalizadaManualmente || hoje > dataFim;
  const isPendente = !foiFinalizadaManualmente && hoje < dataInicio;

  const totalRodadas = rodadas?.length || 0;
  const rodadasFinalizadas = rodadas?.filter((r) => r.status === 'finalizada').length || 0;
  const progresso = totalRodadas > 0 ? (rodadasFinalizadas / totalRodadas) * 100 : 0;

  // Cores baseadas no status
  const statusConfig = isAtiva 
    ? {
        color: 'emerald',
        gradient: 'from-[#A3FF12] to-[#22C55E]',
        text: 'text-[#A3FF12]',
        bg: 'bg-[#A3FF12]',
        border: 'border-[#A3FF12]/30',
        label: 'Ativa',
        icon: <Zap size={11} className="fill-current text-[#A3FF12]" />
      }
    : isEncerrada
    ? {
        color: 'red',
        gradient: 'from-[#EF4444] to-[#B91C1C]',
        text: 'text-[#EF4444]',
        bg: 'bg-[#EF4444]',
        border: 'border-[#EF4444]/30',
        label: foiFinalizadaManualmente ? 'Finalizada' : 'Encerrada',
        icon: <XCircle size={11} className="text-[#EF4444]" />
      }
    : {
        color: 'amber',
        gradient: 'from-[#F59E0B] to-[#D97706]',
        text: 'text-[#F59E0B]',
        bg: 'bg-[#F59E0B]',
        border: 'border-[#F59E0B]/30',
        label: 'Pendente',
        icon: <Clock size={11} className="text-[#F59E0B]" />
      };

  return (
    <>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: index * 0.05 }}
        whileHover={{ y: -3 }}
        className="group"
      >
        <div className={cn(
          "relative overflow-hidden rounded-2xl border bg-[#111722] backdrop-blur-md transition-all duration-300 shadow-lg",
          "hover:border-[#FF087F]/40 hover:shadow-xl hover:shadow-[#FF087F]/10",
          statusConfig.border
        )}>
          {/* Linha brilhante no topo */}
          <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", statusConfig.gradient)} />

          {/* Header */}
          <div className="p-4 md:p-5">
            <div className="flex items-start justify-between gap-3 mb-4">
              {/* Ícone + Nome */}
              <div className="flex items-center gap-3 flex-1 min-w-0">
                <div className={cn(
                  "flex h-11 w-11 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br shadow-md",
                  statusConfig.gradient
                )}>
                  <Trophy className="h-5 w-5 text-[#080B12]" />
                </div>
                <div className="min-w-0 flex-1">
                  <Link to={`/ligas/${liga.id}/rodadas`} className="group/link block">
                    <h3 className="font-sport font-black uppercase tracking-wider text-white text-base md:text-lg truncate group-hover/link:text-[#FF087F] transition-colors">
                      {liga.nome}
                    </h3>
                  </Link>
                  {/* Badge de status */}
                  <div className={cn(
                    "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sport font-bold uppercase tracking-wider mt-1 border",
                    `${statusConfig.bg}/15 ${statusConfig.text} border-current/20`
                  )}>
                    {statusConfig.icon}
                    {statusConfig.label}
                  </div>
                </div>
              </div>

              {/* Progresso circular */}
              <div className="relative flex-shrink-0">
                <svg className="w-12 h-12 -rotate-90">
                  <circle cx="24" cy="24" r="20" fill="none" stroke="currentColor" strokeWidth="3.5" className="text-[#273244]" />
                  <circle 
                    cx="24" cy="24" r="20" fill="none" stroke="url(#progressGradientLiga)" strokeWidth="3.5"
                    strokeDasharray={`${progresso * 1.256} 125.6`}
                    strokeLinecap="round"
                    className="transition-all duration-1000"
                  />
                  <defs>
                    <linearGradient id="progressGradientLiga" x1="0%" y1="0%" x2="100%" y2="0%">
                      <stop offset="0%" stopColor="#FF087F" />
                      <stop offset="100%" stopColor="#A3FF12" />
                    </linearGradient>
                  </defs>
                </svg>
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="font-sport font-black text-xs text-[#F4F6FA]">{Math.round(progresso)}%</span>
                </div>
              </div>
            </div>

            {/* Stats em linha */}
            <div className="grid grid-cols-2 gap-2.5 mb-4">
              {/* Período */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
                <Calendar size={13} className="text-[#FF087F] flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider">Período</p>
                  <p className="text-xs font-bold text-white truncate">
                    {formatarData(liga.data_inicio)} - {formatarData(liga.data_fim)}
                  </p>
                </div>
              </div>

              {/* Rodadas */}
              <div className="flex items-center gap-2 p-2.5 rounded-xl bg-[#1C2635] border border-[#273244]">
                <Target size={13} className="text-[#A3FF12] flex-shrink-0" />
                <div className="min-w-0">
                  <p className="text-[9px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider">Rodadas</p>
                  <p className="text-xs font-bold text-white">
                    <span className="text-[#A3FF12]">{rodadasFinalizadas}</span>
                    <span className="text-[#9AA7B8]"> / {totalRodadas}</span>
                  </p>
                </div>
              </div>
            </div>

            {/* Barra de progresso */}
            {totalRodadas > 0 && (
              <div className="mb-4">
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#1C2635] border border-[#273244]">
                  <motion.div
                    initial={{ width: 0 }}
                    animate={{ width: `${progresso}%` }}
                    transition={{ delay: 0.3, duration: 0.8 }}
                    className="h-full rounded-full bg-gradient-to-r from-[#FF087F] to-[#A3FF12]"
                  />
                </div>
              </div>
            )}

            {/* Aviso se finalizada manualmente */}
            {foiFinalizadaManualmente && (
              <div className="mb-4 p-2 rounded-xl bg-red-500/10 border border-red-500/20">
                <p className="text-[10px] font-sport font-bold uppercase tracking-wider text-[#EF4444] flex items-center gap-1">
                  <StopCircle size={11} />
                  Finalizada em {formatarData(liga.finalizada_em!)}
                </p>
              </div>
            )}

            {/* Ações */}
            <div className="flex items-center gap-2 pt-2 border-t border-[#273244]/60">
              {/* Ver Rodadas - Principal */}
              <Button asChild size="sm" className="flex-1 h-9 bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase tracking-wider text-xs shadow-md shadow-[#FF087F]/20">
                <Link to={`/ligas/${liga.id}/rodadas`}>
                  Ver Rodadas
                  <ArrowRight className="ml-1.5 h-3.5 w-3.5" />
                </Link>
              </Button>

              {/* Finalizar (se ativa) */}
              {isAtiva && onFinalizar && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => setFinalizarDialogOpen(true)}
                  className="h-9 px-2.5 rounded-xl border border-[#273244] bg-[#1C2635] text-[#F59E0B] hover:text-[#F59E0B] hover:bg-[#F59E0B]/10"
                  title="Finalizar Liga"
                >
                  <StopCircle size={15} />
                </Button>
              )}

              {/* Editar */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(liga.id)}
                disabled={isEncerrada}
                className="h-9 px-2.5 rounded-xl border border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-[#FF087F] hover:bg-[#FF087F]/10 disabled:opacity-30"
                title="Editar"
              >
                <Edit size={15} />
              </Button>

              {/* Deletar */}
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setDeleteDialogOpen(true)}
                className="h-9 px-2.5 rounded-xl border border-[#273244] bg-[#1C2635] text-[#EF4444] hover:text-white hover:bg-[#EF4444]"
                title="Deletar"
              >
                <Trash2 size={15} />
              </Button>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Dialog Deletar */}
      <AlertDialog open={deleteDialogOpen} onOpenChange={setDeleteDialogOpen}>
        <AlertDialogContent className="bg-[#111722] border-[#273244]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white font-sport font-black uppercase tracking-wider">
              Deletar Liga?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#9AA7B8]">
              Isso deletará permanentemente <strong className="text-white">"{liga.nome}"</strong> e todas as rodadas e partidas associadas.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => { onDelete(liga.id); setDeleteDialogOpen(false); }} className="bg-[#EF4444] hover:bg-red-700 text-white font-sport font-black uppercase tracking-wider text-xs">
              Deletar Permanentemente
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>

      {/* Dialog Finalizar */}
      <AlertDialog open={finalizarDialogOpen} onOpenChange={setFinalizarDialogOpen}>
        <AlertDialogContent className="bg-[#111722] border-[#273244]">
          <AlertDialogHeader>
            <AlertDialogTitle className="text-white font-sport font-black uppercase tracking-wider">
              Finalizar Liga?
            </AlertDialogTitle>
            <AlertDialogDescription className="text-[#9AA7B8]">
              Ao finalizar <strong className="text-white">"{liga.nome}"</strong>, você não poderá mais criar/editar rodadas ou editar a liga. Esta ação não pode ser desfeita.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel className="border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs">
              Cancelar
            </AlertDialogCancel>
            <AlertDialogAction onClick={() => { if (onFinalizar) onFinalizar(liga.id); setFinalizarDialogOpen(false); }} className="bg-[#F59E0B] hover:bg-amber-600 text-[#080B12] font-sport font-black uppercase tracking-wider text-xs">
              Finalizar Liga
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  );
};
