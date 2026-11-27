import { memo } from 'react';
import { motion } from 'framer-motion';
import { Trophy, Zap, CheckCircle, Clock } from 'lucide-react';

interface Props { total: number; ativos: number; finalizados: number; inscricoes: number; }
export const ChampionshipSummary = memo(({ total, ativos, finalizados, inscricoes }: Props) => (
  <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6 md:mb-8">
    {[
      { label: 'Total', val: total, icon: Trophy, color: 'text-[#FF087F]', border: 'border-[#FF087F]/30', sub: 'Todas as competições' },
      { label: 'Ativos', val: ativos, icon: Zap, color: 'text-[#A3FF12]', border: 'border-[#A3FF12]/30', sub: 'Em andamento' },
      { label: 'Finalizados', val: finalizados, icon: CheckCircle, color: 'text-[#F59E0B]', border: 'border-[#F59E0B]/30', sub: 'Concluídos' },
      { label: 'Inscrições', val: inscricoes, icon: Clock, color: 'text-[#38BDF8]', border: 'border-[#38BDF8]/30', sub: 'Aguardando início' }
    ].map((item, i) => (
      <motion.div
        key={i}
        initial={{ opacity: 0, y: 16 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: i * 0.05 }}
        className={`rounded-2xl border ${item.border} bg-[#111722] backdrop-blur-md p-4 flex flex-col items-center text-center md:items-start md:text-left shadow-lg`}
      >
        <div className="flex items-center gap-2 mb-2">
          <item.icon size={15} className={item.color} />
          <span className={`text-[11px] font-sport font-black uppercase tracking-wider ${item.color}`}>
            {item.label}
          </span>
        </div>
        <p className="text-3xl md:text-4xl font-sport font-black text-[#F4F6FA] tabular-nums">
          {item.val}
        </p>
        <p className="text-[10px] font-sans text-[#9AA7B8] mt-1 hidden md:block truncate">
          {item.sub}
        </p>
      </motion.div>
    ))}
  </div>
));
