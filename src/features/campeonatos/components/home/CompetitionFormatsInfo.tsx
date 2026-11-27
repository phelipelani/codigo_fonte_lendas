import { memo } from 'react';
import { Trophy, Shield } from 'lucide-react';

export const CompetitionFormatsInfo = memo(() => (
  <div className="mb-8">
    <h3 className="text-sm font-sport font-black text-white uppercase tracking-wider mb-4 border-b border-[#273244]/60 pb-2">
      Sobre os Formatos Oficiais
    </h3>
    <div className="grid md:grid-cols-2 gap-4">
       <div className="p-4 rounded-2xl bg-[#111722] border border-[#273244] shadow-md">
          <h4 className="flex items-center gap-2 text-sm font-sport font-black text-white uppercase tracking-wider mb-2">
            <Trophy size={16} className="text-[#FF087F]"/> Pontos Corridos (Liga)
          </h4>
          <p className="text-xs text-[#9AA7B8] font-sans">
            Todos jogam contra todos em rodadas contínuas. O campeão e o G4 são definidos pela maior pontuação e saldo de gols.
          </p>
       </div>
       <div className="p-4 rounded-2xl bg-[#111722] border border-[#273244] shadow-md">
          <h4 className="flex items-center gap-2 text-sm font-sport font-black text-white uppercase tracking-wider mb-2">
            <Shield size={16} className="text-[#A3FF12]"/> Copa & Mata-Mata
          </h4>
          <p className="text-xs text-[#9AA7B8] font-sans">
            Fase de grupos classificatória seguida por confrontos eliminatórios diretos até a grande final com taça oficial.
          </p>
       </div>
    </div>
  </div>
));
