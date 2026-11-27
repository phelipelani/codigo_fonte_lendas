// Arquivo: src/features/ligas/routes/LigasPage.tsx
import { useState, useMemo } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Loader2, AlertTriangle, Trophy, Zap, Clock, XCircle, Filter, RefreshCw } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useLigas } from '../api/useLigas';
import { useDeleteLiga } from '../api/useDeleteLiga';
import { useFinalizarLiga } from '../api/useFinalizarLiga';
import { LigaCreateModal } from '../components/LigaCreateModal';
import { LigaEditModal } from '../components/LigaEditModal';
import { LigaCard } from '../components/LigaCard';
import { cn, parseApiDate } from '@/lib/utils';
import icLigas from '@/assets/icones/ligas.webp';
import PageTitle from '@/components/shared/PageTitle';

export const LigasPage = () => {
  const { data: ligas, isLoading, isError, error, refetch } = useLigas();
  const deleteMutation = useDeleteLiga();
  const finalizarMutation = useFinalizarLiga();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingLigaId, setEditingLigaId] = useState<number | null>(null);
  const [filtroStatus, setFiltroStatus] = useState<'todas' | 'ativas' | 'encerradas' | 'pendentes'>('todas');

  // Calcular stats
  const stats = useMemo(() => {
    if (!ligas || !Array.isArray(ligas)) return { total: 0, ativas: 0, encerradas: 0, pendentes: 0 };

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return ligas.reduce((acc, liga) => {
      const dataInicio = parseApiDate(liga.data_inicio) || new Date(0);
      const dataFim = parseApiDate(liga.data_fim) || new Date(0);
      dataInicio.setHours(0, 0, 0, 0);
      dataFim.setHours(23, 59, 59, 999);

      const foiFinalizada = !!liga.finalizada_em;
      const isAtiva = !foiFinalizada && hoje >= dataInicio && hoje <= dataFim;
      const isEncerrada = foiFinalizada || hoje > dataFim;

      return {
        total: acc.total + 1,
        ativas: acc.ativas + (isAtiva ? 1 : 0),
        encerradas: acc.encerradas + (isEncerrada ? 1 : 0),
        pendentes: acc.pendentes + (!isAtiva && !isEncerrada ? 1 : 0),
      };
    }, { total: 0, ativas: 0, encerradas: 0, pendentes: 0 });
  }, [ligas]);

  // Filtrar ligas
  const ligasFiltradas = useMemo(() => {
    if (!ligas || filtroStatus === 'todas') return ligas || [];

    const hoje = new Date();
    hoje.setHours(0, 0, 0, 0);

    return ligas.filter(liga => {
      const dataInicio = parseApiDate(liga.data_inicio) || new Date(0);
      const dataFim = parseApiDate(liga.data_fim) || new Date(0);
      dataInicio.setHours(0, 0, 0, 0);
      dataFim.setHours(23, 59, 59, 999);

      const foiFinalizada = !!liga.finalizada_em;
      const isAtiva = !foiFinalizada && hoje >= dataInicio && hoje <= dataFim;
      const isEncerrada = foiFinalizada || hoje > dataFim;

      switch (filtroStatus) {
        case 'ativas': return isAtiva;
        case 'encerradas': return isEncerrada;
        case 'pendentes': return !isAtiva && !isEncerrada;
        default: return true;
      }
    });
  }, [ligas, filtroStatus]);

  const handleDelete = (id: number) => deleteMutation.mutate(id);
  const handleFinalizar = (id: number) => finalizarMutation.mutate(id);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <PageTitle
        icon={icLigas}
        title="Ligas"
        subtitle="Gerencie suas temporadas e competições"
      >
        <Button
          onClick={() => setIsCreateModalOpen(true)}
          className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase tracking-wider shadow-lg shadow-[#FF087F]/20 border border-[#FF087F]/30"
        >
          <Plus className="mr-2 h-5 w-5" />
          NOVA LIGA
        </Button>
      </PageTitle>

      {/* Stats Cards */}
      {ligas && ligas.length > 0 && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          {[
            { value: stats.total, label: 'Total', color: 'text-[#FF087F]', icon: Trophy, statusKey: 'todas' },
            { value: stats.ativas, label: 'Ativas', color: 'text-[#A3FF12]', icon: Zap, statusKey: 'ativas' },
            { value: stats.pendentes, label: 'Pendentes', color: 'text-[#F59E0B]', icon: Clock, statusKey: 'pendentes' },
            { value: stats.encerradas, label: 'Encerradas', color: 'text-[#EF4444]', icon: XCircle, statusKey: 'encerradas' },
          ].map((stat, i) => {
            const isSelected = filtroStatus === stat.statusKey;
            return (
              <motion.button
                key={stat.label}
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => setFiltroStatus(stat.statusKey as any)}
                className={cn(
                  "p-4 rounded-2xl border bg-[#111722] backdrop-blur-md text-left transition-all shadow-md",
                  isSelected
                    ? "border-[#FF087F] shadow-lg shadow-[#FF087F]/15 bg-[#1C2635]"
                    : "border-[#273244] hover:border-[#273244]/80 hover:bg-[#1C2635]/50"
                )}
              >
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[10px] font-sport font-bold uppercase tracking-widest text-[#9AA7B8]">
                    {stat.label}
                  </span>
                  <stat.icon size={15} className={stat.color} />
                </div>
                <div className={cn("text-3xl font-sport font-black tabular-nums", stat.color)}>
                  {stat.value}
                </div>
              </motion.button>
            );
          })}
        </div>
      )}

      {/* Filtro ativo indicator */}
      {filtroStatus !== 'todas' && ligas && ligas.length > 0 && (
        <motion.div
          initial={{ opacity: 0, height: 0 }}
          animate={{ opacity: 1, height: 'auto' }}
          className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1C2635] border border-[#273244] w-fit"
        >
          <span className="text-xs font-sans text-[#9AA7B8]">Filtrando por:</span>
          <span className="text-xs font-sport font-bold uppercase tracking-wider text-[#FF087F]">{filtroStatus}</span>
          <button 
            onClick={() => setFiltroStatus('todas')}
            className="text-xs font-sport uppercase text-[#9AA7B8] hover:text-white underline ml-2"
          >
            Limpar
          </button>
        </motion.div>
      )}

      {/* Loading */}
      {isLoading && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {[1, 2, 3].map((i) => (
            <div key={i} className="rounded-2xl border border-[#273244] bg-[#111722] p-5 animate-pulse space-y-4">
              <div className="flex gap-3">
                <div className="h-12 w-12 rounded-xl bg-[#1C2635]" />
                <div className="flex-1 space-y-2">
                  <div className="h-5 w-3/4 rounded-lg bg-[#1C2635]" />
                  <div className="h-4 w-1/2 rounded-lg bg-[#1C2635]" />
                </div>
              </div>
              <div className="h-8 rounded-lg bg-[#1C2635]" />
            </div>
          ))}
        </div>
      )}

      {/* Error */}
      {isError && (
        <div className="rounded-2xl border border-red-500/30 bg-[#111722] p-8 text-center max-w-lg mx-auto shadow-xl">
          <AlertTriangle className="mx-auto h-12 w-12 text-[#EF4444] mb-3" />
          <h3 className="text-base font-sport font-black uppercase tracking-wider text-white">
            Erro ao carregar ligas
          </h3>
          <p className="text-xs text-[#9AA7B8] mt-1 mb-4">
            {(error as any)?.message || 'Não foi possível carregar as ligas cadastradas.'}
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
      {!isLoading && !isError && ligasFiltradas.length === 0 && (
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-10 text-center shadow-lg">
          <Trophy className="mx-auto h-12 w-12 text-[#9AA7B8]/40 mb-3" />
          <h3 className="text-base font-sport font-black uppercase tracking-wider text-white">
            {filtroStatus === 'todas' ? 'Nenhuma liga encontrada' : `Nenhuma liga ${filtroStatus}`}
          </h3>
          <p className="text-xs text-[#9AA7B8] mt-1 mb-6 max-w-sm mx-auto">
            {filtroStatus === 'todas'
              ? 'Crie sua primeira liga para começar a organizar rodadas, pontuações e histórico dos atletas.'
              : 'Não há ligas cadastradas correspondentes ao filtro selecionado.'}
          </p>
          {filtroStatus === 'todas' ? (
            <Button
              onClick={() => setIsCreateModalOpen(true)}
              className="bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] font-sport font-black uppercase tracking-wider shadow-lg shadow-[#A3FF12]/20"
            >
              <Plus className="mr-2 h-4 w-4" /> CRIAR PRIMEIRA LIGA
            </Button>
          ) : (
            <Button
              onClick={() => setFiltroStatus('todas')}
              variant="outline"
              className="border-[#273244] bg-[#1C2635] text-[#F4F6FA] font-sport uppercase tracking-wider text-xs"
            >
              Ver todas as ligas
            </Button>
          )}
        </div>
      )}

      {/* Ligas Grid */}
      {!isLoading && !isError && ligasFiltradas.length > 0 && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          <AnimatePresence>
            {ligasFiltradas.map((liga, index) => (
              <LigaCard
                key={liga.id}
                liga={liga}
                index={index}
                onEdit={(id) => setEditingLigaId(id)}
                onDelete={handleDelete}
                onFinalizar={handleFinalizar}
              />
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Modais */}
      <LigaCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {editingLigaId && (
        <LigaEditModal
          ligaId={editingLigaId}
          isOpen={true}
          onClose={() => setEditingLigaId(null)}
        />
      )}
    </div>
  );
};

export default LigasPage;
