import { memo } from 'react';
import { Scroll, Trophy, Users, CheckCircle, Flame } from 'lucide-react';

export const CompetitionHistory = memo(({ campeonatos }: { campeonatos: any[] }) => {
  const timesParticipantes = [...new Set(campeonatos.map(c => c.total_times_inscritos || 0))].reduce((a,b)=>a+b, 0); 
  return (
    <div className="mt-12 md:mt-16 mb-8">
      <div className="flex items-center gap-3 mb-6">
        <Scroll className="text-[#F59E0B]" size={24} />
        <h2 className="text-xl md:text-2xl font-sport font-black text-white uppercase tracking-wider">História do FutLendas</h2>
      </div>
      <div className="rounded-2xl border border-[#273244] bg-[#111722] p-6 md:p-8 shadow-xl">
        <p className="text-sm md:text-base text-[#9AA7B8] font-sans mb-8">
          Cada campeonato disputado é parte do legado e da construção da <strong className="text-white font-sport font-bold uppercase tracking-wider">História do FutLendas</strong>.
        </p>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-6">
          <div className="p-4 rounded-xl bg-[#1C2635] border border-[#273244]">
             <h4 className="flex items-center gap-2 text-[10px] font-sport font-bold uppercase text-[#9AA7B8] tracking-wider mb-2">
               <Trophy size={14} className="text-[#F59E0B]"/> Campeonatos
             </h4>
             <p className="text-3xl font-sport font-black text-white tabular-nums">{campeonatos.length}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#1C2635] border border-[#273244]">
             <h4 className="flex items-center gap-2 text-[10px] font-sport font-bold uppercase text-[#9AA7B8] tracking-wider mb-2">
               <Users size={14} className="text-[#38BDF8]"/> Participantes
             </h4>
             <p className="text-3xl font-sport font-black text-white tabular-nums">+{timesParticipantes}</p>
          </div>
          <div className="p-4 rounded-xl bg-[#1C2635] border border-[#273244]">
             <h4 className="flex items-center gap-2 text-[10px] font-sport font-bold uppercase text-[#9AA7B8] tracking-wider mb-2">
               <CheckCircle size={14} className="text-[#22C55E]"/> Partidas
             </h4>
             <p className="text-3xl font-sport font-black text-white tabular-nums">Oficiais</p>
          </div>
          <div className="p-4 rounded-xl bg-[#1C2635] border border-[#273244]">
             <h4 className="flex items-center gap-2 text-[10px] font-sport font-bold uppercase text-[#9AA7B8] tracking-wider mb-2">
               <Flame size={14} className="text-[#FF087F]"/> Gols
             </h4>
             <p className="text-3xl font-sport font-black text-[#FF087F] tabular-nums">Ao Vivo</p>
          </div>
        </div>
      </div>
    </div>
  );
});
