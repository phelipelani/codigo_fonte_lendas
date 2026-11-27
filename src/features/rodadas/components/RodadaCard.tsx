// Arquivo: src/features/rodadas/components/RodadaCard.tsx
import * as React from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Calendar, Edit, Trash2, CheckCircle, Clock, ChevronRight, Play, Eye } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Rodada } from '@/@types';
import { cn, formatDateLong, formatDateShortMonth } from '@/lib/utils';

type RodadaCardProps = {
  rodada: Rodada;
  ligaId: number;
  onEdit: (rodada: Rodada) => void;
  onDelete: (rodadaId: number) => void;
  index: number;
};

export const RodadaCard: React.FC<RodadaCardProps> = ({
  rodada,
  ligaId,
  onEdit,
  onDelete,
  index,
}) => {
  const isFinalizada = rodada.status === 'finalizada';

  const formatarData = (dataString: string) => {
    return formatDateLong(dataString);
  };

  const formatarDataCurta = (dataString: string) => {
    return formatDateShortMonth(dataString);
  };

  const handleDeleteClick = () => {
    if (window.confirm(`Deletar rodada de ${formatarData(rodada.data)}?\n\nEsta ação não pode ser desfeita.`)) {
      onDelete(rodada.id);
    }
  };

  const { dia, mes } = formatarDataCurta(rodada.data);

  const statusConfig = isFinalizada
    ? {
        gradient: 'from-[#22C55E] to-[#15803D]',
        text: 'text-[#22C55E]',
        bg: 'bg-[#22C55E]',
        border: 'border-[#22C55E]/30',
        label: 'Finalizada',
        icon: CheckCircle
      }
    : {
        gradient: 'from-[#FF087F] to-[#E0066F]',
        text: 'text-[#FF087F]',
        bg: 'bg-[#FF087F]',
        border: 'border-[#FF087F]/30',
        label: 'Em Aberto',
        icon: Clock
      };

  const StatusIcon = statusConfig.icon;

  return (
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
        {/* Linha no topo */}
        <div className={cn("absolute top-0 left-0 right-0 h-1 bg-gradient-to-r", statusConfig.gradient)} />

        <div className="p-4 md:p-5">
          {/* Header */}
          <div className="flex items-center gap-4 mb-4">
            {/* Data estilizada */}
            <div className={cn(
              "flex flex-col items-center justify-center w-16 h-16 rounded-2xl bg-gradient-to-br text-white shadow-md flex-shrink-0 font-sport",
              statusConfig.gradient
            )}>
              <span className="text-2xl font-black leading-none">{dia}</span>
              <span className="text-[10px] font-black uppercase tracking-wider opacity-90">{mes}</span>
            </div>

            {/* Info */}
            <div className="flex-1 min-w-0">
              <Link
                to={`/ligas/${ligaId}/rodadas/${rodada.id}/gerenciar`}
                className="group/link block"
              >
                <h3 className="font-sport font-black uppercase tracking-wider text-white text-base md:text-lg truncate group-hover/link:text-[#FF087F] transition-colors">
                  Rodada #{rodada.numero || rodada.id}
                </h3>
              </Link>
              
              <div className="flex items-center gap-2 mt-1">
                <span className={cn(
                  "inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-sport font-bold uppercase tracking-wider border",
                  `${statusConfig.bg}/15 ${statusConfig.text} border-current/20`
                )}>
                  <StatusIcon size={10} />
                  {statusConfig.label}
                </span>
                
                <span className="text-[11px] font-sans text-[#9AA7B8] truncate">
                  {formatarData(rodada.data)}
                </span>
              </div>
            </div>
          </div>

          {/* Ações */}
          <div className="flex items-center gap-2 pt-3 border-t border-[#273244]/60">
            {/* Ação Principal */}
            <Button
              asChild
              size="sm"
              className={cn(
                "flex-1 h-9 font-sport font-black uppercase tracking-wider text-xs shadow-md transition-all",
                isFinalizada
                  ? "bg-[#1C2635] border border-[#273244] text-[#F4F6FA] hover:text-[#A3FF12] hover:border-[#A3FF12]/40"
                  : "bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white hover:opacity-95 shadow-[#FF087F]/20"
              )}
            >
              <Link to={`/ligas/${ligaId}/rodadas/${rodada.id}/gerenciar`}>
                {isFinalizada ? (
                  <>
                    <Eye className="mr-1.5 h-3.5 w-3.5" />
                    Ver Resumo
                  </>
                ) : (
                  <>
                    <Play className="mr-1.5 h-3.5 w-3.5 fill-current" />
                    Gerenciar Súmula
                  </>
                )}
                <ChevronRight className="ml-auto h-4 w-4 opacity-60" />
              </Link>
            </Button>

            {/* Editar (apenas abertas) */}
            {!isFinalizada && (
              <Button
                variant="ghost"
                size="sm"
                onClick={() => onEdit(rodada)}
                className="h-9 px-2.5 rounded-xl border border-[#273244] bg-[#1C2635] text-[#9AA7B8] hover:text-[#FF087F] hover:bg-[#FF087F]/10"
                title="Editar"
              >
                <Edit size={14} />
              </Button>
            )}

            {/* Deletar */}
            <Button
              variant="ghost"
              size="sm"
              onClick={handleDeleteClick}
              className="h-9 px-2.5 rounded-xl border border-[#273244] bg-[#1C2635] text-[#EF4444] hover:text-white hover:bg-[#EF4444]"
              title="Deletar"
            >
              <Trash2 size={14} />
            </Button>
          </div>
        </div>
      </div>
    </motion.div>
  );
};
