// Arquivo: src/features/Campeonatos/routes/CampeonatosPage.tsx
import { useMemo, useState } from 'react';
import { useAuth } from '@/hooks/useAuth';
import { useCampeonatos } from '@/api/campeonatoApi';
import { Loader2, AlertCircle, RefreshCw, Trophy } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { getApiDateTimestamp } from '@/lib/utils';

import {
  ChampionshipsHeader,
  ChampionshipSummary,
  CompetitionTypeChart,
  ChampionshipFilters,
  ChampionshipCard,
  CompetitionHistory,
  CompetitionFormatsInfo,
  CompetitionTips
} from '../components/home';

export function CampeonatosPage() {
  const { isAdmin } = useAuth();
  const { data: campeonatos, isLoading, isError, refetch } = useCampeonatos();

  const [busca, setBusca] = useState('');
  const [status, setStatus] = useState('todos');
  const [formato, setFormato] = useState('todos');
  const [ordem, setOrdem] = useState('recentes');
  const [page, setPage] = useState(1);
  const itemsPerPage = 8;

  const filtered = useMemo(() => {
    if (!campeonatos) return [];
    return campeonatos.filter(c => {
      if (busca && !c.nome.toLowerCase().includes(busca.toLowerCase())) return false;
      if (status === 'em_andamento' && (c.fase_atual === 'finalizada' || c.fase_atual === 'finalizado' || c.fase_atual === 'inscricao')) return false;
      if (status === 'finalizados' && (c.fase_atual !== 'finalizada' && c.fase_atual !== 'finalizado')) return false;
      if (formato !== 'todos' && c.formato !== formato) return false;
      return true;
    }).sort((a, b) => {
      if (ordem === 'nome') return a.nome.localeCompare(b.nome);
      const valA = getApiDateTimestamp(a.data);
      const valB = getApiDateTimestamp(b.data);
      if (ordem === 'antigos') return valA - valB;
      return valB - valA; // recentes
    });
  }, [campeonatos, busca, status, formato, ordem]);

  const visibleItems = filtered.slice(0, page * itemsPerPage);

  const { total, ativos, finalizados, inscricoes } = useMemo(() => {
    if (!campeonatos) return { total: 0, ativos: 0, finalizados: 0, inscricoes: 0 };
    const fin = campeonatos.filter(c => c.fase_atual === 'finalizada' || c.fase_atual === 'finalizado').length;
    return {
      total: campeonatos.length,
      ativos: campeonatos.length - fin,
      finalizados: fin,
      inscricoes: campeonatos.filter(c => c.fase_atual === 'inscricao').length
    };
  }, [campeonatos]);

  if (isLoading) {
    return (
      <div className="flex h-64 flex-col items-center justify-center gap-3">
        <Loader2 className="animate-spin text-[#FF087F]" size={36} />
        <span className="text-xs font-sport uppercase tracking-widest text-[#9AA7B8]">
          Carregando competições...
        </span>
      </div>
    );
  }

  if (isError) {
    return (
      <div className="p-8 max-w-lg mx-auto flex flex-col items-center text-center rounded-2xl border border-red-500/30 bg-[#111722] mt-12 shadow-xl">
        <AlertCircle size={42} className="text-[#EF4444] mb-3" />
        <h2 className="text-lg font-sport font-black uppercase tracking-wider text-white mb-1">
          Não foi possível carregar os campeonatos
        </h2>
        <p className="text-xs text-[#9AA7B8] mb-4">
          Falha na comunicação com o servidor de competições
        </p>
        <Button
          onClick={() => refetch()}
          variant="outline"
          className="border-[#273244] bg-[#1C2635] text-[#F4F6FA] hover:text-[#A3FF12] hover:border-[#A3FF12]/40 font-sport uppercase tracking-wider text-xs"
        >
          <RefreshCw size={14} className="mr-1.5" /> Tentar novamente
        </Button>
      </div>
    );
  }

  return (
    <div className="min-h-full pb-20">
      <div className="max-w-7xl mx-auto px-4 py-6">
        <ChampionshipsHeader isAdmin={isAdmin} />
        <ChampionshipSummary total={total} ativos={ativos} finalizados={finalizados} inscricoes={inscricoes} />
        <CompetitionTypeChart campeonatos={campeonatos || []} />
        
        <ChampionshipFilters 
          busca={busca} setBusca={(v) => {setBusca(v); setPage(1);}}
          status={status} setStatus={(v) => {setStatus(v); setPage(1);}}
          formato={formato} setFormato={(v) => {setFormato(v); setPage(1);}}
          ordem={ordem} setOrdem={(v) => {setOrdem(v); setPage(1);}}
        />

        {visibleItems.length === 0 ? (
          <div className="rounded-2xl border border-[#273244] bg-[#111722] p-10 flex flex-col items-center justify-center text-center mb-12 shadow-lg">
             <Trophy size={40} className="text-[#9AA7B8]/40 mb-3" />
             <h3 className="text-base font-sport font-black uppercase tracking-wider text-white">
               Nenhum campeonato encontrado
             </h3>
             <p className="text-xs font-sans text-[#9AA7B8] mt-1.5 max-w-sm">
               Tente ajustar os filtros ou crie um novo torneio para inaugurar a temporada oficial.
             </p>
          </div>
        ) : (
          <>
            <div className="grid md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4 md:gap-5 mb-8">
              {visibleItems.map((c, i) => (
                <ChampionshipCard key={c.id} campeonato={c} index={i} />
              ))}
            </div>
            {visibleItems.length < filtered.length && (
              <div className="flex justify-center mb-12">
                 <button
                   onClick={() => setPage(p => p + 1)}
                   className="px-6 py-2.5 rounded-xl bg-[#1C2635] text-[#A3FF12] font-sport font-black uppercase tracking-wider text-xs border border-[#273244] hover:border-[#A3FF12]/40 hover:bg-[#1C2635]/80 transition-all shadow-md"
                 >
                    Carregar Mais Campeonatos...
                 </button>
              </div>
            )}
          </>
        )}

        <CompetitionHistory campeonatos={campeonatos || []} />
        <CompetitionFormatsInfo />
        <CompetitionTips />
      </div>
    </div>
  );
}

export default CampeonatosPage;
