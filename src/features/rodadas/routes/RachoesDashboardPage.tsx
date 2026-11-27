// Arquivo: src/features/rodadas/routes/RachoesDashboardPage.tsx
import React, { useState, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Calendar,
  Users,
  Trophy,
  Swords,
  Plus,
  Search,
  Filter,
  CheckCircle,
  Clock,
  Play,
  SlidersHorizontal,
  ChevronRight,
  Loader2,
  RefreshCw,
  Sparkles,
  Zap,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useRachoes, useRachaoStats, useDeleteRachao, RachaoListItem } from '../api/useRachoes';
import { RachaoCreateModal } from '../components/RachaoCreateModal';
import { getTeamConfig } from '../config/teamColors';
import { formatDate } from '@/lib/utils';
import { cn } from '@/lib/utils';
import { toast } from 'sonner';

export const RachoesDashboardPage: React.FC = () => {
  const navigate = useNavigate();
  const { data: rachoes, isLoading, isError, refetch } = useRachoes();
  const { data: stats, isLoading: isLoadingStats } = useRachaoStats();
  const deleteRachaoMutation = useDeleteRachao();

  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [rachaoParaDeletar, setRachaoParaDeletar] = useState<RachaoListItem | null>(null);
  const [buscaData, setBuscaData] = useState('');
  const [filtroStatus, setFiltroStatus] = useState<'todos' | 'aberta' | 'em_andamento' | 'finalizada'>('todos');

  // Filtragem (apenas Rachões: sem vínculo com campeonatos)
  const rachoesFiltrados = useMemo(() => {
    if (!rachoes) return [];

    return rachoes.filter((r) => {
      // Isolamento estrito: Rachões não podem pertencer a campeonatos
      if (r.campeonato_id) {
        return false;
      }

      // Filtro de status
      if (filtroStatus !== 'todos') {
        if (r.status !== filtroStatus) return false;
      }

      // Filtro de data
      if (buscaData) {
        if (!r.data.includes(buscaData)) return false;
      }

      return true;
    });
  }, [rachoes, filtroStatus, buscaData]);

  return (
    <div className="p-4 md:p-6 lg:p-8 max-w-7xl mx-auto space-y-6">
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 pb-4 border-b border-[#273244]">
        <div>
          <div className="flex items-center gap-2 mb-1">
            <span className="h-2 w-2 rounded-full bg-[#A3FF12] animate-pulse" />
            <span className="text-[10px] font-sport font-black uppercase tracking-widest text-[#A3FF12]">
              Encontros Esportivos Oficiais
            </span>
          </div>
          <h1 className="text-3xl sm:text-4xl font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
            Rachões
          </h1>
          <p className="text-xs sm:text-sm text-[#9AA7B8] mt-0.5">
            Gerencie os encontros semanais com Overall oficial permanente, sorteio equilibrado e súmulas em tempo real
          </p>
        </div>

        <Button
          onClick={() => setIsCreateModalOpen(true)}
          size="lg"
          className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white font-sport font-black uppercase tracking-wider text-sm shadow-xl shadow-[#FF087F]/25 border border-[#FF087F]/30 h-12 px-6"
        >
          <Plus className="mr-2 h-5 w-5" /> NOVO RACHÃO
        </Button>
      </div>

      {/* 4 Indicadores Reais do Backend */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        {/* Total de Rachões */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-[#FF087F]/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Rachões Registrados
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#FF087F]/10 border border-[#FF087F]/20 flex items-center justify-center text-[#FF087F]">
              <Calendar size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#F4F6FA]">
            {isLoadingStats ? <Loader2 className="animate-spin h-6 w-6 text-[#FF087F]" /> : (stats?.total_rachoes ?? 0)}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">
            Total de eventos criados na plataforma
          </p>
        </div>

        {/* Total de Partidas Disputadas */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-[#A3FF12]/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Partidas Disputadas
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#A3FF12]/10 border border-[#A3FF12]/20 flex items-center justify-center text-[#A3FF12]">
              <Swords size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#A3FF12]">
            {isLoadingStats ? <Loader2 className="animate-spin h-6 w-6 text-[#A3FF12]" /> : (stats?.total_partidas ?? 0)}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">
            Confrontos internos finalizados em súmulas
          </p>
        </div>

        {/* Total de Gols Marcados */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-[#38BDF8]/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Gols Marcados
            </span>
            <div className="w-8 h-8 rounded-xl bg-[#38BDF8]/10 border border-[#38BDF8]/20 flex items-center justify-center text-[#38BDF8]">
              <Trophy size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-[#38BDF8]">
            {isLoadingStats ? <Loader2 className="animate-spin h-6 w-6 text-[#38BDF8]" /> : (stats?.total_gols ?? 0)}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">
            Gols contabilizados em todos os rachões
          </p>
        </div>

        {/* Total de Atletas Participantes */}
        <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 sm:p-5 shadow-lg relative overflow-hidden group hover:border-amber-500/40 transition-all">
          <div className="flex items-center justify-between text-[#9AA7B8] mb-2">
            <span className="text-[10px] sm:text-xs font-sport uppercase tracking-wider font-bold">
              Atletas Ativos
            </span>
            <div className="w-8 h-8 rounded-xl bg-amber-500/10 border border-amber-500/20 flex items-center justify-center text-amber-400">
              <Users size={16} />
            </div>
          </div>
          <div className="text-2xl sm:text-3xl font-sport font-black text-amber-400">
            {isLoadingStats ? <Loader2 className="animate-spin h-6 w-6 text-amber-400" /> : (stats?.total_jogadores ?? 0)}
          </div>
          <p className="text-[10px] text-[#9AA7B8] mt-1">
            Jogadores distintos com presenças registradas
          </p>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3 bg-[#111722] border border-[#273244] rounded-2xl p-3 shadow-md">
        {/* Abas de Status */}
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 sm:pb-0">
          {[
            { id: 'todos', label: 'Todos os Rachões' },
            { id: 'aberta', label: 'Agendados / Abertos' },
            { id: 'em_andamento', label: 'Em Andamento' },
            { id: 'finalizada', label: 'Finalizados' },
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setFiltroStatus(tab.id as any)}
              className={cn(
                'px-3.5 py-1.5 rounded-xl text-xs font-sport font-bold uppercase tracking-wider transition-all whitespace-nowrap',
                filtroStatus === tab.id
                  ? 'bg-[#FF087F] text-white shadow-md shadow-[#FF087F]/20'
                  : 'bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#1C2635]/80'
              )}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Busca por Data */}
        <div className="relative w-full sm:w-60">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-[#9AA7B8]" />
          <Input
            type="text"
            placeholder="Buscar por data (ex: 2026-10)..."
            value={buscaData}
            onChange={(e) => setBuscaData(e.target.value)}
            className="pl-8 bg-[#1C2635] border-[#273244] text-xs text-[#F4F6FA] h-9 rounded-xl focus:border-[#FF087F]"
          />
        </div>
      </div>

      {/* Lista de Rachões */}
      {isLoading ? (
        <div className="flex flex-col items-center justify-center p-16 gap-3">
          <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
          <span className="text-xs font-sport uppercase tracking-wider text-[#9AA7B8]">
            Carregando histórico de rachões...
          </span>
        </div>
      ) : rachoesFiltrados.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-[#273244] bg-[#111722]/60 p-12 text-center space-y-4">
          <Calendar className="mx-auto h-12 w-12 text-[#9AA7B8]/30" />
          <div>
            <h3 className="text-lg font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
              Nenhum rachão encontrado
            </h3>
            <p className="text-xs text-[#9AA7B8] mt-1 max-w-md mx-auto">
              {buscaData || filtroStatus !== 'todos'
                ? 'Nenhum evento corresponde aos filtros selecionados. Tente ajustar a busca.'
                : 'Você ainda não registrou nenhum rachão. Crie o primeiro agora informando apenas a data!'}
            </p>
          </div>
          <Button
            onClick={() => setIsCreateModalOpen(true)}
            className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-sport font-black uppercase text-xs"
          >
            <Plus className="mr-1.5 h-4 w-4" /> CRIAR PRIMEIRO RACHÃO
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {rachoesFiltrados.map((rachao) => {
            const isFinalizado = rachao.status === 'finalizada';
            const isEmAndamento = rachao.status === 'em_andamento';

            return (
              <motion.div
                key={rachao.id}
                layout
                className="rounded-2xl border border-[#273244] bg-[#111722] p-5 shadow-lg flex flex-col justify-between gap-4 group hover:border-[#FF087F]/40 transition-all overflow-hidden"
              >
                {/* Header do Card */}
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[10px] font-sport font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full border bg-[#1C2635] text-[#9AA7B8] border-[#273244]">
                      Rachão #{rachao.id}
                    </span>

                    {/* Status Badge & Delete */}
                    <div className="flex items-center gap-1.5">
                      {isFinalizado ? (
                        <span className="flex items-center gap-1 text-[10px] font-sport font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#22C55E]/10 border border-[#22C55E]/30 text-[#22C55E]">
                          <CheckCircle size={11} /> Finalizado
                        </span>
                      ) : isEmAndamento ? (
                        <span className="flex items-center gap-1 text-[10px] font-sport font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400">
                          <Play size={11} /> Em Andamento
                        </span>
                      ) : (
                        <span className="flex items-center gap-1 text-[10px] font-sport font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#38BDF8]/10 border border-[#38BDF8]/30 text-[#38BDF8]">
                          <Clock size={11} /> Agendado / Aberto
                        </span>
                      )}

                      {!rachao.campeonato_id && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setRachaoParaDeletar(rachao);
                          }}
                          className="p-1 rounded-lg text-[#9AA7B8]/40 hover:text-red-400 hover:bg-red-500/10 transition-colors"
                          title="Excluir este rachão"
                          aria-label={`Excluir Rachão #${rachao.id}`}
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  </div>

                  <h3 className="text-xl font-sport font-black uppercase tracking-wider text-[#F4F6FA] flex items-center gap-2">
                    <Calendar size={18} className="text-[#FF087F]" />
                    {formatDate(rachao.data)}
                  </h3>
                </div>

                {/* Métricas do Rachão */}
                <div className="grid grid-cols-3 gap-2 py-3 border-y border-[#273244]/80 text-center">
                  <div className="bg-[#1C2635]/60 rounded-xl p-2">
                    <span className="text-[9px] font-sport uppercase text-[#9AA7B8] block">Atletas</span>
                    <span className="text-base font-sport font-black text-[#F4F6FA]">
                      {rachao.total_participantes}
                    </span>
                  </div>

                  <div className="bg-[#1C2635]/60 rounded-xl p-2">
                    <span className="text-[9px] font-sport uppercase text-[#9AA7B8] block">Equipes</span>
                    <span className="text-base font-sport font-black text-[#A3FF12]">
                      {rachao.num_times || 4}
                    </span>
                  </div>

                  <div className="bg-[#1C2635]/60 rounded-xl p-2">
                    <span className="text-[9px] font-sport uppercase text-[#9AA7B8] block">Confrontos</span>
                    <span className="text-base font-sport font-black text-[#38BDF8]">
                      {rachao.total_partidas_finalizadas}/{rachao.total_partidas}
                    </span>
                  </div>
                </div>

                {/* Ações Operacionais */}
                <div className="flex items-center gap-1.5 pt-1">
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={rachao.status === 'finalizada'}
                    onClick={() => navigate(`/rachoes/${rachao.id}/config`)}
                    className={cn(
                      "bg-[#1C2635] border-[#273244] font-sport uppercase text-[11px] h-9 px-2.5 shrink-0",
                      rachao.status === 'finalizada'
                        ? "text-[#9AA7B8]/40 border-[#273244]/40 cursor-not-allowed opacity-50"
                        : "text-[#9AA7B8] hover:text-white"
                    )}
                    title={
                      rachao.status === 'finalizada'
                        ? "Configuração bloqueada (evento finalizado)"
                        : "Configurar equipes, vagas e cores"
                    }
                  >
                    <SlidersHorizontal size={13} className="mr-1 shrink-0" />
                    <span>Config</span>
                  </Button>

                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => navigate(`/rachoes/${rachao.id}/gerenciar`)}
                    className="flex-1 min-w-0 bg-[#1C2635] border-[#273244] text-[#F4F6FA] hover:text-white font-sport uppercase text-[11px] h-9 px-2"
                    title="Histórico do racha e composição das equipes"
                  >
                    <Users size={13} className="mr-1 shrink-0" />
                    <span className="truncate">Histórico do racha</span>
                  </Button>

                  <Button
                    size="sm"
                    onClick={() => {
                      if (rachao.status === 'finalizada') {
                        navigate(`/rachoes/${rachao.id}/relatorio`);
                      } else {
                        navigate(`/rachoes/${rachao.id}/partidas`);
                      }
                    }}
                    className={cn(
                      "font-sport font-black uppercase text-[11px] h-9 px-3 shrink-0 shadow-md",
                      rachao.status === 'finalizada'
                        ? "bg-gradient-to-r from-[#A3FF12] to-[#8BE600] text-[#080B12] hover:opacity-90 shadow-[#A3FF12]/20"
                        : "bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white hover:opacity-90 shadow-[#FF087F]/20"
                    )}
                    title={
                      rachao.status === 'finalizada'
                        ? "Acessar Relatório Final do Rachão"
                        : "Acessar súmula e registrar partidas"
                    }
                  >
                    <Play size={13} className="mr-1 shrink-0" />
                    <span>Súmula</span>
                  </Button>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}

      {/* Modal de Criação de Novo Rachão */}
      <RachaoCreateModal
        isOpen={isCreateModalOpen}
        onClose={() => setIsCreateModalOpen(false)}
      />

      {/* Modal de Confirmação de Exclusão de Rachão */}
      {rachaoParaDeletar && (
        <div className="fixed inset-0 z-[1200] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-fade-in">
          <div className="relative w-full max-w-md rounded-2xl border border-red-500/30 bg-[#111722] p-6 shadow-2xl space-y-4">
            <div className="flex items-center gap-3 pb-3 border-b border-[#273244]">
              <div className="w-10 h-10 rounded-xl bg-red-500/15 border border-red-500/30 flex items-center justify-center text-red-400 shrink-0">
                <Trash2 size={20} />
              </div>
              <div>
                <h3 className="text-base font-sport font-black uppercase tracking-wider text-[#F4F6FA]">
                  Excluir Rachão #{rachaoParaDeletar.id}
                </h3>
                <p className="text-xs text-[#9AA7B8]">
                  Data: {formatDate(rachaoParaDeletar.data)}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-red-500/20 bg-red-500/5 p-3.5 space-y-2">
              <p className="text-xs text-[#F4F6FA] font-medium leading-relaxed">
                Tem certeza que deseja excluir o <strong>Rachão #{rachaoParaDeletar.id}</strong>?
              </p>
              <p className="text-[11px] text-[#9AA7B8]">
                Esta ação apagará permanentemente os times sorteados, confirmações de presença e partidas deste evento.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#273244]">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setRachaoParaDeletar(null)}
                disabled={deleteRachaoMutation.isPending}
                className="bg-[#1C2635] border-[#273244] text-[#9AA7B8] hover:text-white font-sport uppercase text-xs h-10 px-4"
              >
                Cancelar
              </Button>

              <Button
                size="sm"
                onClick={async () => {
                  if (!rachaoParaDeletar) return;
                  const item = rachaoParaDeletar;
                  setRachaoParaDeletar(null);
                  try {
                    await deleteRachaoMutation.mutateAsync(item.id);
                  } catch (e: any) {
                    console.error('Erro ao deletar rachao:', e);
                  }
                }}
                disabled={deleteRachaoMutation.isPending}
                className="bg-red-600 hover:bg-red-700 text-white font-sport font-black uppercase text-xs h-10 px-5 shadow-lg shadow-red-600/30"
              >
                <Trash2 className="mr-1.5 h-3.5 w-3.5" /> Confirmar Exclusão
              </Button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
