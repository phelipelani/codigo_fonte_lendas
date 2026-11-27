import { memo, useState } from 'react';
import { Search, Filter, X } from 'lucide-react';

interface Props {
  busca: string; setBusca: (v: string) => void;
  status: string; setStatus: (v: string) => void;
  formato: string; setFormato: (v: string) => void;
  ordem: string; setOrdem: (v: string) => void;
}

export const ChampionshipFilters = memo(({ busca, setBusca, status, setStatus, formato, setFormato, ordem, setOrdem }: Props) => {
  const [sheetOpen, setSheetOpen] = useState(false);

  const FiltrosConteudo = () => (
    <>
      <div className="space-y-4 md:space-y-0 md:flex md:gap-3 md:flex-1">
        <div className="flex-1">
          <label className="block text-[10px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider mb-1.5 ml-1">Status</label>
          <select
            value={status}
            onChange={e => setStatus(e.target.value)}
            className="w-full px-3 py-2 bg-[#1C2635] border border-[#273244] rounded-xl text-xs font-sport uppercase tracking-wider text-[#F4F6FA] focus:border-[#FF087F] focus:outline-none transition-colors"
          >
            <option value="todos">Todos os Status</option>
            <option value="em_andamento">Em andamento</option>
            <option value="finalizados">Finalizados</option>
          </select>
        </div>
        <div className="flex-1">
          <label className="block text-[10px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider mb-1.5 ml-1">Formato</label>
          <select
            value={formato}
            onChange={e => setFormato(e.target.value)}
            className="w-full px-3 py-2 bg-[#1C2635] border border-[#273244] rounded-xl text-xs font-sport uppercase tracking-wider text-[#F4F6FA] focus:border-[#FF087F] focus:outline-none transition-colors"
          >
            <option value="todos">Todos os Formatos</option>
            <option value="pontos_corridos">Pontos Corridos</option>
            <option value="copa">Copa</option>
            <option value="mata_mata">Mata-Mata</option>
          </select>
        </div>
        <div className="flex-1">
          <label className="block text-[10px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider mb-1.5 ml-1">Ordenar por</label>
          <select
            value={ordem}
            onChange={e => setOrdem(e.target.value)}
            className="w-full px-3 py-2 bg-[#1C2635] border border-[#273244] rounded-xl text-xs font-sport uppercase tracking-wider text-[#F4F6FA] focus:border-[#FF087F] focus:outline-none transition-colors"
          >
            <option value="recentes">Mais recente</option>
            <option value="antigos">Mais antigo</option>
            <option value="nome">Nome</option>
          </select>
        </div>
      </div>
      <div className="mt-4 md:mt-0 pt-3 md:pt-0 border-t border-[#273244] md:border-t-0 flex gap-2">
        <button
          onClick={() => {setStatus('todos'); setFormato('todos'); setOrdem('recentes'); setSheetOpen(false);}}
          className="flex-1 md:flex-none h-9 px-4 rounded-xl border border-[#273244] bg-[#111722] text-xs font-sport font-bold uppercase tracking-wider text-[#9AA7B8] hover:text-[#F4F6FA] hover:border-[#FF087F]/40 transition-colors"
        >
          Limpar
        </button>
        <button
          onClick={() => setSheetOpen(false)}
          className="md:hidden flex-[2] h-9 rounded-xl bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white text-xs font-sport font-black uppercase tracking-wider"
        >
          Aplicar
        </button>
      </div>
    </>
  );

  return (
    <div className="mb-6">
      <div className="flex flex-col md:flex-row md:items-end gap-3 mb-4">
        <h2 className="text-lg md:text-xl font-sport font-black text-[#F4F6FA] uppercase tracking-wider md:mr-4 hidden md:block">
          Lista de Torneios
        </h2>
        <div className="relative flex-1 md:max-w-sm flex gap-2">
          <div className="relative flex-1">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#9AA7B8]" />
            <input
              type="text"
              placeholder="Buscar campeonato..."
              value={busca}
              onChange={e => setBusca(e.target.value)}
              className="w-full pl-9 pr-4 py-2 bg-[#111722] border border-[#273244] rounded-xl text-xs font-sans text-white focus:border-[#FF087F] focus:outline-none placeholder:text-[#9AA7B8] transition-colors" 
            />
          </div>
          <button
            onClick={() => setSheetOpen(true)}
            className="md:hidden px-3 py-2 bg-[#111722] border border-[#273244] rounded-xl flex items-center justify-center text-[#9AA7B8] hover:text-white"
          >
            <Filter size={16} />
          </button>
        </div>
        <div className="hidden md:flex flex-1 items-end gap-4">
          <FiltrosConteudo />
        </div>
      </div>

      {/* Mobile Drawer/Modal */}
      {sheetOpen && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="bg-[#111722] border border-[#273244] rounded-2xl w-full max-w-md p-5 shadow-2xl">
            <div className="flex items-center justify-between pb-3 border-b border-[#273244] mb-4">
              <h3 className="font-sport font-black text-base uppercase tracking-wider text-[#F4F6FA]">Filtros de Busca</h3>
              <button onClick={() => setSheetOpen(false)} className="text-[#9AA7B8] hover:text-white">
                <X size={18} />
              </button>
            </div>
            <FiltrosConteudo />
          </div>
        </div>
      )}
    </div>
  );
});
