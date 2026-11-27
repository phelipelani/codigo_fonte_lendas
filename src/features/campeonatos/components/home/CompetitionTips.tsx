import { memo } from 'react';
import { Lightbulb } from 'lucide-react';

export const CompetitionTips = memo(() => (
  <div className="p-5 rounded-2xl border border-[#273244] bg-[#111722] flex gap-4 items-start mb-16 shadow-lg">
     <div className="w-8 h-8 rounded-xl bg-yellow-500/10 border border-yellow-500/30 flex items-center justify-center flex-shrink-0 text-yellow-400">
        <Lightbulb size={16} />
     </div>
     <div>
        <h4 className="text-xs font-sport font-black text-yellow-400 uppercase tracking-wider mb-2">
          Dicas para Organizadores
        </h4>
        <ul className="space-y-1.5 text-xs text-[#9AA7B8] font-sans">
           <li className="flex items-center gap-2">
             <span className="w-1.5 h-1.5 rounded-full bg-[#A3FF12] flex-shrink-0" />
             Crie competições em formato Copa para torneios de fim de semana com mata-mata e premiação expressa.
           </li>
           <li className="flex items-center gap-2">
             <span className="w-1.5 h-1.5 rounded-full bg-[#FF087F] flex-shrink-0" />
             Utilize a tabela de Pontos Corridos para ligas de mensalistas com histórico acumulado e ranking do Cartolendas.
           </li>
        </ul>
     </div>
  </div>
));
