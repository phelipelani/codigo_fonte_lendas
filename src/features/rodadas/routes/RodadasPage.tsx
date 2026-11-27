// Arquivo: src/features/rodadas/routes/RodadasPage.tsx
import * as React from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { Loader2, AlertTriangle, Plus, Calendar, ChevronLeft, CheckCircle, Clock, RefreshCw } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import { Button } from '@/components/ui/Button';
import { Rodada } from '@/@types';
import { useLiga } from '@/features/ligas/api/useLigas';
import { useRodadas } from '../api/useRodadas';
import { useDeleteRodada } from '../api/useDeleteRodada';
import { RodadaCreateModal } from '../components/RodadaCreateModal';
import { RodadaEditModal } from '../components/RodadaEditModal';
import { RodadaCard } from '../components/RodadaCard';
import { cn } from '@/lib/utils';

export const RodadasPage = () => {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const ligaId = Number(id);

  const { data: liga, isLoading: isLoadingLiga } = useLiga(ligaId);
  const { data: rodadas, isLoading: isLoadingRodadas, isError, error, refetch } = useRodadas(ligaId);
  const deleteMutation = useDeleteRodada();

  const [isCreateModalOpen, setIsCreateModalOpen] = React.useState(false);
  const [editingRodada, setEditingRodada] = React.useState<Rodada | null>(null);

  React.useEffect(() => {
    return () => {
      setIsCreateModalOpen(false);
      setEditingRodada(null);
    };
  }, []);

  const handleDelete = (rodadaId: number) => {
    deleteMutation.mutate({ rodadaId, ligaId });
  };

  // Stats
  const stats = React.useMemo(() => {
    if (!rodadas) return { total: 0, finalizadas: 0, abertas: 0 };
    return {
      total: rodadas.length,
      finalizadas: rodadas.filter(r => r.status === 'finalizada').length,
      abertas: rodadas.filter(r => r.status !== 'finalizada').length,
    };
  }, [rodadas]);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div>
        <Button
          variant="ghost"
          size="sm"
          className="mb-3 bg-[#1C2635] border border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase tracking-wider text-xs"
          onClick={() => navigate('/ligas')}
        >
          <ChevronLeft className="mr-1.5 h-4 w-4" />
          Voltar para Ligas
        </Button>

        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
              {isLoadingLiga ? 'Carregando Liga...' : liga?.nome}
            </h1>
            <p className="text-[#9AA7B8] text-xs sm:text-sm mt-0.5">
              Gerencie e acompanhe as rodadas da liga oficial
            </p>
          </div>

          <Button 
            onClick={() => setIsCreateModalOpen(true)} 
            className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase tracking-wider shadow-lg shadow-[#FF087F]/20 border border-[#FF087F]/30"
          >
            <Plus className="mr-2 h-5 w-5" />
            NOVA RODADA
          </Button>
        </div>
      </div>

      {/* Stats Cards */}
      {rodadas && rodadas.length > 0 && (
        <div className="grid grid-cols-3 gap-3">
          {[
            { value: stats.total, label: 'Total', color: 'text-[#FF087F]', icon: Calendar, border: 'border-[#FF087F]/30' },
            { value: stats.abertas, label: 'Abertas', color: 'text-[#A3FF12]', icon: Clock, border: 'border-[#A3FF12]/30' },
            { value: stats.finalizadas, label: 'Finalizadas', color: 'text-[#22C55E]', icon: CheckCircle, border: 'border-[#22C55E]/30' },
          ].map((stat, i) => (
            <motion.div
              key={stat.label}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.05 }}
              className={cn("p-4 rounded-2xl border bg-[#111722] backdrop-blur-md shadow-md", stat.border)}
            >
              <div className="flex items-center justify-between mb-1">
                <span className="text-[10px] font-sport font-bold uppercase tracking-widest text-[#9AA7B8]">
                  {stat.label}
                </span>
                <stat.icon size={15} className={stat.color} />
              </div>
              <div className={cn("text-3xl font-sport font-black tabular-nums", stat.color)}>
                {stat.value}
              </div>
            </motion.div>
          ))}
        </div>
      )}

      {/* Loading */}
      {isLoadingRodadas && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-[#273244] bg-[#111722] p-5 animate-pulse space-y-4">
              <div className="flex gap-4">
                <div className="h-16 w-16 rounded-xl bg-[#1C2635]" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-3/4 rounded-lg bg-[#1C2635]" />
                  <div className="h-4 w-1/2 rounded-lg bg-[#1C2635]" />
                </div>
              </div>
              <div className="h-9 rounded-lg bg-[#1C2635]" />
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="rounded-2xl border border-red-500/30 bg-[#111722] p-8 text-center max-w-lg mx-auto shadow-xl">
          <AlertTriangle className="mx-auto h-12 w-12 text-[#EF4444] mb-3" />
          <h3 className="text-base font-sport font-black uppercase tracking-wider text-white">
            Erro ao carregar rodadas
          </h3>
          <p className="text-xs text-[#9AA7B8] mt-1 mb-4">
            {(error as any)?.message || 'Não foi possível buscar as rodadas desta liga.'}
          </p>
          <Button
            onClick={() => refetch()}
            variant="outline"
            className="border-[#273244] bg-[#1C2635] text-[#F4F6FA] hover:text-[#A3FF12] font-sport uppercase tracking-wider text-xs"
          >
            <RefreshCw size={14} className="mr-1.5" /> Tentar novamente
          </Button>
        </div>
      )}

      {/* Empty State */}
      {!isLoadingRodadas && !isError && rodadas?.length === 0 && (
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-10 text-center shadow-lg">
          <Calendar className="mx-auto h-12 w-12 text-[#9AA7B8]/40 mb-3" />
          <h3 className="text-base font-sport font-black uppercase tracking-wider text-white">
            Nenhuma rodada cadastrada
          </h3>
          <p className="text-xs text-[#9AA7B8] mt-1 mb-6 max-w-sm mx-auto">
            Crie a primeira rodada desta liga para iniciar os sorteios de times e o registro das partidas.
          </p>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] font-sport font-black uppercase tracking-wider shadow-lg shadow-[#A3FF12]/20"
          >
            <Plus className="mr-2 h-4 w-4" /> CRIAR PRIMEIRA RODADA
          </Button>
        </div>
      )}

      {/* Rodadas Grid */}
      {!isLoadingRodadas && !isError && rodadas && rodadas.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {rodadas.map((rodada, index) => (
              <RodadaCard
                key={rodada.id}
                rodada={rodada}
                ligaId={ligaId}
                index={index}
                onEdit={(r) => setEditingRodada(r)}
                onDelete={handleDelete}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modais */}
      <RodadaCreateModal
        ligaId={ligaId}
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {editingRodada && (
        <RodadaEditModal
          rodada={editingRodada}
          isOpen={true}
          onClose={() => setEditingRodada(null)}
        />
      )}
    </div>
  );
};

export default RodadasPage;
