// Arquivo: src/features/Times/routes/TimesPage.tsx
import React, { useState, useMemo } from 'react';
import { AnimatePresence } from 'framer-motion';
import { 
  Plus, Shield, Calendar, Pencil, Trash2, Loader2, ArrowRight, AlertCircle 
} from 'lucide-react';
import { useAllTimes, useCreateTime, useUpdateTime, useDeleteTime } from '@/api/timeApi';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { 
  Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter 
} from '@/components/ui/Dialog';
import { 
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, 
  AlertDialogDescription, AlertDialogFooter, AlertDialogHeader, AlertDialogTitle 
} from '@/components/ui/AlertDialog';
import { toast } from 'sonner';
import { TimeDetailsModal } from '../components/TimeDetailsModal';
import { TeamCard } from '../components/TeamCard';
import { TimesStatsCards } from '../components/TimesStatsCards';
import { TimesFiltersBar, StatusFilter, OrderFilter } from '../components/TimesFiltersBar';
import { useAuth } from '@/hooks/useAuth';
import { JogadorPhotoUpload } from '@/features/jogadores/components/JogadorPhotoUpload_S3';
import { Time } from '@/@types';
import { parseApiDate, getApiDateTimestamp } from '@/lib/utils';

export function TimesPage() {
  const { isAdmin } = useAuth();
  const { data: times, isLoading, isError, error, refetch } = useAllTimes();
  const createMutation = useCreateTime();
  const updateMutation = useUpdateTime();
  const deleteMutation = useDeleteTime();
  
  // Estados de formulário e modais
  const [isFormOpen, setFormOpen] = useState(false);
  const [editingTime, setEditingTime] = useState<Time | null>(null);
  const [formName, setFormName] = useState('');
  const [formLogo, setFormLogo] = useState('');
  const [formData, setFormData] = useState('');
  const [managingTime, setManagingTime] = useState<Time | null>(null);
  const [timeToDelete, setTimeToDelete] = useState<Time | null>(null);

  // Estados de busca, filtros e ordenação
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('todos');
  const [orderFilter, setOrderFilter] = useState<OrderFilter>('nome_asc');

  // Handlers de formulário
  const openCreate = () => {
    setEditingTime(null);
    setFormName('');
    setFormLogo('');
    setFormData(new Date().toISOString().split('T')[0]);
    setFormOpen(true);
  };

  const openEdit = (time: Time, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingTime(time);
    setFormName(time.nome);
    setFormLogo(time.logo_url || '');
    const parsedDate = parseApiDate(time.criadoEm);
    const dataValida = parsedDate ? parsedDate.toISOString().split('T')[0] : '';
    setFormData(dataValida);
    setFormOpen(true);
  };

  const handleSave = () => {
    if (!formName.trim()) {
      toast.error('Informe o nome do time.');
      return;
    }

    if (editingTime) {
      updateMutation.mutate({
        id: editingTime.id,
        nome: formName.trim(),
        logo_url: formLogo,
        criadoEm: formData
      }, {
        onSuccess: () => {
          toast.success('Time atualizado com sucesso!');
          setFormOpen(false);
        },
        onError: () => toast.error('Erro ao atualizar time.')
      });
    } else {
      createMutation.mutate({ 
        nome: formName.trim(), 
        logo_url: formLogo 
      }, {
        onSuccess: () => {
          toast.success('Time criado com sucesso!');
          setFormOpen(false);
        },
        onError: () => toast.error('Erro ao criar time.')
      });
    }
  };

  const handleDelete = (time: Time, e: React.MouseEvent) => {
    e.stopPropagation();
    setTimeToDelete(time);
  };

  const confirmDelete = () => {
    if (!timeToDelete) return;
    deleteMutation.mutate(timeToDelete.id, {
      onSuccess: () => {
        toast.success('Time removido com sucesso.');
        setTimeToDelete(null);
      },
      onError: () => toast.error('Erro ao remover time.')
    });
  };

  // Estatísticas calculadas a partir de dados reais da API
  const totalTimes = times?.length || 0;
  const timesComCapitao = times?.filter(t => Boolean(t.nome_capitao)).length || 0;
  const timesAtivos = totalTimes; // Todos os times retornados no endpoint estão ativos

  // Filtragem e ordenação dos times
  const filteredAndSortedTimes = useMemo(() => {
    if (!times) return [];

    let result = [...times];

    // Busca textual por nome ou capitão
    if (search.trim()) {
      const q = search.toLowerCase().trim();
      result = result.filter(t => 
        t.nome.toLowerCase().includes(q) || 
        (t.nome_capitao && t.nome_capitao.toLowerCase().includes(q))
      );
    }

    // Filtro por status
    if (statusFilter === 'com_capitao') {
      result = result.filter(t => Boolean(t.nome_capitao));
    } else if (statusFilter === 'sem_capitao') {
      result = result.filter(t => !t.nome_capitao);
    } else if (statusFilter === 'com_titulos') {
      result = result.filter(t => (t.titulos ?? 0) > 0 || (t.copas ?? 0) > 0 || (t.ligas ?? 0) > 0);
    }

    // Ordenação
    result.sort((a, b) => {
      if (orderFilter === 'nome_asc') {
        return a.nome.localeCompare(b.nome);
      }
      if (orderFilter === 'nome_desc') {
        return b.nome.localeCompare(a.nome);
      }
      if (orderFilter === 'mais_titulos') {
        const titA = a.titulos ?? ((a.copas ?? 0) + (a.ligas ?? 0));
        const titB = b.titulos ?? ((b.copas ?? 0) + (b.ligas ?? 0));
        return titB - titA;
      }
      if (orderFilter === 'mais_recentes') {
        const dateA = getApiDateTimestamp(a.criadoEm);
        const dateB = getApiDateTimestamp(b.criadoEm);
        return dateB - dateA;
      }
      return 0;
    });

    return result;
  }, [times, search, statusFilter, orderFilter]);

  return (
    <div className="min-h-full pb-28 sm:pb-12 text-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-6 sm:py-8">
        
        {/* Cabeçalho Oficial Redesenhado */}
        <header className="mb-6 sm:mb-8">
          {/* Breadcrumb */}
          <div className="flex items-center gap-2 text-xs font-semibold tracking-wider uppercase text-slate-400 mb-2">
            <span>FUTLENDAS</span>
            <span className="text-slate-600">/</span>
            <span className="text-[#A3FF12]">TIMES</span>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <h1 className="font-['Barlow_Condensed'] text-3xl sm:text-4xl font-black uppercase tracking-tight text-white drop-shadow-md">
                TIMES
              </h1>
              <p className="text-sm text-slate-400 mt-0.5">
                Gerencie os elencos, capitães e histórico de conquistas dos times.
              </p>
            </div>

            {/* Botão Novo Time (Admin) */}
            {isAdmin && (
              <Button
                onClick={openCreate}
                className="h-11 px-5 bg-[#A3FF12] hover:bg-[#8ee600] text-black font-black uppercase tracking-wider rounded-xl shadow-[0_0_20px_rgba(163,255,18,0.3)] transition-all hover:scale-[1.02] active:scale-[0.98] flex items-center justify-center gap-2 self-start sm:self-auto"
              >
                <Plus size={20} strokeWidth={3} />
                <span>Novo Time</span>
              </Button>
            )}
          </div>
        </header>

        {/* Cards de Indicadores (Total, Com Capitão, Ativos) */}
        <TimesStatsCards
          total={totalTimes}
          comCapitao={timesComCapitao}
          ativos={timesAtivos}
        />

        {/* Barra de Filtros e Busca */}
        <TimesFiltersBar
          search={search}
          onSearchChange={setSearch}
          statusFilter={statusFilter}
          onStatusFilterChange={setStatusFilter}
          orderFilter={orderFilter}
          onOrderFilterChange={setOrderFilter}
        />

        {/* Estado de Falha na API */}
        {isError && (
          <div className="rounded-xl border border-red-500/30 bg-red-500/10 p-6 text-center mb-8">
            <AlertCircle size={32} className="mx-auto text-red-400 mb-2" />
            <h3 className="font-bold text-lg text-white mb-1">Falha ao carregar times</h3>
            <p className="text-sm text-slate-300 mb-4 max-w-md mx-auto">
              {error?.message || 'Não foi possível conectar ao servidor para buscar os dados dos times.'}
            </p>
            <Button
              onClick={() => refetch()}
              className="bg-red-500 hover:bg-red-600 text-white font-bold"
            >
              Tentar Novamente
            </Button>
          </div>
        )}

        {/* Grid de Times (3 colunas em Desktop, 1 coluna em Mobile) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
          {/* Skeleton de Carregamento */}
          {isLoading && (
            <>
              {[1, 2, 3, 4, 5, 6].map((i) => (
                <div 
                  key={i} 
                  className="h-64 rounded-xl border border-[#273244] bg-[#111722]/80 animate-pulse flex flex-col justify-between p-5"
                >
                  <div className="flex gap-4">
                    <div className="w-16 h-16 rounded-xl bg-slate-800" />
                    <div className="flex-1 space-y-2">
                      <div className="h-5 bg-slate-800 rounded w-3/4" />
                      <div className="h-3 bg-slate-800 rounded w-1/2" />
                    </div>
                  </div>
                  <div className="h-12 bg-slate-800 rounded-lg" />
                  <div className="h-10 bg-slate-800 rounded-lg" />
                </div>
              ))}
            </>
          )}

          {/* Cards de Times Reais */}
          <AnimatePresence mode="popLayout">
            {filteredAndSortedTimes.map((time, index) => (
              <TeamCard
                key={time.id}
                time={time}
                isAdmin={Boolean(isAdmin)}
                onManage={(t) => setManagingTime(t)}
                onEdit={openEdit}
                onDelete={handleDelete}
                index={index}
              />
            ))}
          </AnimatePresence>
        </div>

        {/* Estado Vazio: Nenhum time encontrado */}
        {!isLoading && !isError && filteredAndSortedTimes.length === 0 && (
          <div className="col-span-full flex flex-col items-center justify-center py-16 px-4 rounded-xl border border-[#273244] bg-[#111722]/60 mt-4">
            <div className="w-16 h-16 rounded-2xl bg-[#080B12] border border-[#273244] flex items-center justify-center mb-4 text-[#A3FF12]">
              <Shield size={32} />
            </div>
            <h3 className="font-['Barlow_Condensed'] text-2xl font-black uppercase text-white mb-1">
              {search.trim() ? 'Nenhum time encontrado' : 'Nenhum time cadastrado'}
            </h3>
            <p className="text-sm text-slate-400 text-center mb-6 max-w-sm">
              {search.trim()
                ? `Não encontramos nenhum resultado para "${search}". Verifique a ortografia ou limpe os filtros.`
                : 'Cadastre o primeiro time do FutLendas para começar a organizar elencos e capitães.'}
            </p>
            {search.trim() ? (
              <Button 
                onClick={() => { setSearch(''); setStatusFilter('todos'); }}
                className="bg-[#1C2635] hover:bg-[#273244] text-white border border-[#273244] font-bold"
              >
                Limpar Busca e Filtros
              </Button>
            ) : isAdmin ? (
              <Button 
                onClick={openCreate} 
                className="bg-[#A3FF12] hover:bg-[#8ee600] text-black font-black uppercase tracking-wider shadow-[0_0_20px_rgba(163,255,18,0.3)]"
              >
                <Plus size={18} className="mr-1.5" /> 
                Cadastrar Primeiro Time
              </Button>
            ) : null}
          </div>
        )}

        {/* === MODAL: CRIAR / EDITAR TIME === */}
        <Dialog open={isFormOpen} onOpenChange={setFormOpen}>
          <DialogContent className="bg-[#111722] border-[#273244] text-white p-0 overflow-hidden max-w-md">
            {/* Linha gradiente no topo do modal */}
            <div className="h-1 bg-gradient-to-r from-[#FF087F] via-[#F59E0B] to-[#A3FF12]" />

            <div className="p-6">
              <DialogHeader className="mb-4">
                <DialogTitle className="flex items-center gap-3 text-xl font-black font-['Barlow_Condensed'] uppercase tracking-tight text-white">
                  <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#080B12] border border-[#273244] text-[#A3FF12]">
                    {editingTime ? <Pencil size={18} /> : <Plus size={20} />}
                  </div>
                  <span>{editingTime ? 'Editar Time' : 'Novo Time'}</span>
                </DialogTitle>
              </DialogHeader>

              {/* Formulário */}
              <div className="space-y-5">
                {/* Upload de Logo */}
                <div className="flex flex-col items-center gap-2">
                  <div className="w-28 h-28">
                    <JogadorPhotoUpload 
                      currentPhotoUrl={formLogo} 
                      onPhotoChange={setFormLogo}
                      playerName={formName || 'Time'} 
                    />
                  </div>
                  <p className="text-xs text-slate-400 text-center">
                    Clique para carregar o escudo oficial do time
                  </p>
                </div>

                {/* Nome do Time */}
                <div>
                  <label className="text-xs text-slate-400 uppercase font-bold mb-1.5 flex items-center gap-2">
                    <Shield size={13} className="text-[#A3FF12]" />
                    Nome do Time
                  </label>
                  <Input 
                    placeholder="Ex: São Paulando, Apend City..." 
                    value={formName}
                    onChange={(e) => setFormName(e.target.value)}
                    className="h-11 bg-[#080B12] border-[#273244] text-white placeholder-slate-500 focus:border-[#FF087F] focus:ring-1 focus:ring-[#FF087F]"
                  />
                </div>

                {/* Data de Fundação */}
                <div>
                  <label className="text-xs text-slate-400 uppercase font-bold mb-1.5 flex items-center gap-2">
                    <Calendar size={13} className="text-[#A3FF12]" />
                    Data de Fundação
                  </label>
                  <Input 
                    type="date"
                    value={formData}
                    onChange={(e) => setFormData(e.target.value)}
                    className="h-11 bg-[#080B12] border-[#273244] text-white focus:border-[#FF087F] focus:ring-1 focus:ring-[#FF087F] [&::-webkit-calendar-picker-indicator]:invert"
                  />
                </div>
              </div>

              {/* Rodapé do Modal */}
              <DialogFooter className="mt-6 gap-2 sm:gap-0">
                <Button 
                  variant="ghost" 
                  onClick={() => setFormOpen(false)}
                  className="h-11 text-slate-400 hover:text-white hover:bg-[#1C2635]"
                >
                  Cancelar
                </Button>
                <Button 
                  onClick={handleSave}
                  disabled={!formName.trim() || createMutation.isPending || updateMutation.isPending}
                  className="h-11 px-6 bg-[#A3FF12] hover:bg-[#8ee600] text-black font-black uppercase tracking-wider shadow-[0_0_20px_rgba(163,255,18,0.3)]"
                >
                  {createMutation.isPending || updateMutation.isPending ? (
                    <>
                      <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                      Salvando...
                    </>
                  ) : (
                    <>
                      Salvar Time
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </>
                  )}
                </Button>
              </DialogFooter>
            </div>
          </DialogContent>
        </Dialog>

        {/* === MODAL: CONFIRMAÇÃO DE EXCLUSÃO === */}
        <AlertDialog open={!!timeToDelete} onOpenChange={() => setTimeToDelete(null)}>
          <AlertDialogContent className="bg-[#111722] border-[#273244] text-white">
            <AlertDialogHeader>
              <AlertDialogTitle className="flex items-center gap-3 text-xl font-black font-['Barlow_Condensed'] uppercase tracking-tight text-white">
                <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-red-500/20 text-red-500 border border-red-500/30">
                  <Trash2 size={18} />
                </div>
                <span>Excluir Time?</span>
              </AlertDialogTitle>
              <AlertDialogDescription className="text-slate-400 mt-2">
                Tem certeza que deseja excluir o time{' '}
                <strong className="text-white">{timeToDelete?.nome}</strong>?
                <br /><br />
                <span className="text-red-400 font-bold">Atenção:</span> Esta ação desvinculará os jogadores deste time.
              </AlertDialogDescription>
            </AlertDialogHeader>
            <AlertDialogFooter className="gap-2">
              <AlertDialogCancel className="h-11 bg-transparent border-[#273244] text-slate-300 hover:text-white hover:bg-[#1C2635]">
                Cancelar
              </AlertDialogCancel>
              <AlertDialogAction 
                onClick={confirmDelete}
                className="h-11 px-6 bg-red-600 hover:bg-red-700 text-white font-black uppercase tracking-wider"
              >
                {deleteMutation.isPending ? (
                  <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Excluindo...
                  </>
                ) : (
                  'Confirmar Exclusão'
                )}
              </AlertDialogAction>
            </AlertDialogFooter>
          </AlertDialogContent>
        </AlertDialog>

        {/* Modal de Detalhes (Gestão de Elenco) */}
        {managingTime && (
          <TimeDetailsModal 
            time={managingTime} 
            isOpen={Boolean(managingTime)} 
            onClose={() => setManagingTime(null)} 
          />
        )}
      </div>
    </div>
  );
}
export default TimesPage;
