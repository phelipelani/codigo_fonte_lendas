import { memo, useMemo } from 'react';

interface Props { campeonatos: any[]; }
export const CompetitionTypeChart = memo(({ campeonatos }: Props) => {
  const stats = useMemo(() => {
    const s = { 'pontos_corridos': 0, 'copa': 0, 'mata_mata': 0, 'outros': 0 };
    campeonatos.forEach(c => {
      const f = String(c.formato ?? '').trim().toLowerCase().replace(/-/g, '_');
      if (f === 'pontos_corridos' || f === 'liga') s['pontos_corridos']++;
      else if (f.startsWith('copa')) s['copa']++;
      else if (f === 'mata_mata' || f === 'grupos') s['mata_mata']++;
      else s['outros']++;
    });
    return s;
  }, [campeonatos]);

  const data = [
    { label: 'Pontos Corridos', val: stats['pontos_corridos'], color: 'bg-[#FF087F]' },
    { label: 'Copas', val: stats['copa'], color: 'bg-[#A3FF12]' },
    { label: 'Mata-Mata', val: stats['mata_mata'], color: 'bg-[#F59E0B]' },
    { label: 'Outros', val: stats['outros'], color: 'bg-[#38BDF8]' }
  ];
  
  const total = campeonatos.length || 1;
  const p1 = (data[0].val/total)*100;
  const p2 = p1 + (data[1].val/total)*100;
  const p3 = p2 + (data[2].val/total)*100;

  return (
    <div className="rounded-2xl border border-[#273244] bg-[#111722] p-4 md:p-5 flex flex-col md:flex-row md:items-center gap-6 mb-8 shadow-lg">
      <div className="flex-1">
        <h3 className="text-[11px] font-sport font-black text-[#9AA7B8] uppercase tracking-wider mb-4 ml-1">
          Tipos de Competição Cadastrados
        </h3>
        <div className="flex items-center gap-6">
          <div
            className="relative w-16 h-16 md:w-20 md:h-20 rounded-full flex-shrink-0"
            style={{ 
              background: `conic-gradient(#FF087F 0% ${p1}%, #A3FF12 ${p1}% ${p2}%, #F59E0B ${p2}% ${p3}%, #38BDF8 ${p3}% 100%)`
            }}
          >
            <div className="absolute inset-2 md:inset-3 bg-[#111722] rounded-full"></div>
          </div>
          <div className="flex-1 grid grid-cols-2 gap-y-2.5 gap-x-4">
            {data.map((d, i) => (
              <div key={i} className="flex items-center justify-between text-xs">
                <div className="flex items-center gap-2 text-white/90 font-sport font-bold uppercase tracking-wider">
                  <div className={`w-2.5 h-2.5 rounded-full ${d.color}`} />
                  {d.label}
                </div>
                <span className="font-sport font-black text-[#F4F6FA] text-sm tabular-nums">{d.val}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
});
