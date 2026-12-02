// Arquivo: src/features/Analytics/components/shared/ScoringLegendModal.tsx
// Modal interativo expansível para a Legenda e Regras Oficiais de Pontuação
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  HelpCircle,
  X,
  Star,
  Medal,
  Flag,
  Flame,
  Target,
  Shield,
  Square,
  Trophy,
  Info,
  CheckCircle2,
} from 'lucide-react';
import { cn } from '@/lib/utils';

interface LegendRule {
  label: string;
  pts: string;
  icon: any;
  color: string;
  fill?: boolean;
  desc?: string;
}

const legendCategories: { category: string; icon: any; color: string; rules: LegendRule[] }[] = [
  {
    category: 'Resultados de Partida',
    icon: Trophy,
    color: 'text-amber-400',
    rules: [
      { label: 'Vitória', pts: '+3.0', icon: Star, color: 'text-emerald-400', desc: 'Vitória oficial pela equipe no tempo regular' },
      { label: 'Empate', pts: '+1.5', icon: Medal, color: 'text-amber-400', desc: 'Empate registrado na súmula' },
      { label: 'Derrota', pts: '-1.0', icon: Flag, color: 'text-rose-400', desc: 'Revés oficial registrado na partida' },
    ],
  },
  {
    category: 'Desempenho Ofensivo',
    icon: Flame,
    color: 'text-orange-400',
    rules: [
      { label: 'Gol Marcado', pts: '+1.5', icon: Flame, color: 'text-orange-400', desc: 'Gol oficial anotado na súmula' },
      { label: 'Assistência', pts: '+1.0', icon: Target, color: 'text-cyan-400', desc: 'Passe decisivo direto para gol' },
    ],
  },
  {
    category: 'Desempenho Defensivo',
    icon: Shield,
    color: 'text-emerald-400',
    rules: [
      { label: 'Clean Sheet (Zagueiro)', pts: '+1.0', icon: Shield, color: 'text-slate-300', desc: 'Partida finalizada sem sofrer gols atuando na defesa' },
      { label: 'Clean Sheet (Goleiro)', pts: '+1.0', icon: Shield, color: 'text-teal-300', desc: 'Partida finalizada sem sofrer gols como arqueiro' },
    ],
  },
  {
    category: 'Disciplina e Penalidades',
    icon: Square,
    color: 'text-yellow-400',
    rules: [
      { label: 'Cartão Amarelo', pts: '-0.5', icon: Square, color: 'text-yellow-400', fill: true, desc: 'Advertência disciplinar' },
      { label: 'Cartão Azul', pts: '-1.0', icon: Square, color: 'text-blue-500', fill: true, desc: 'Suspensão temporária de 2 min' },
      { label: 'Cartão Vermelho', pts: '-2.0', icon: Square, color: 'text-red-600', fill: true, desc: 'Expulsão direta ou duplo amarelo' },
    ],
  },
  {
    category: 'Títulos Oficiais',
    icon: Trophy,
    color: 'text-[#D4A72C]',
    rules: [
      { label: 'Título de Liga (Pontos Corridos)', pts: '+100', icon: Trophy, color: 'text-amber-400', desc: 'Conquista de campeonato de pontos corridos' },
      { label: 'Título de Copa (Mata-Mata)', pts: '+150', icon: Trophy, color: 'text-amber-400', desc: 'Conquista da grande final de copa' },
    ],
  },
];

export const ScoringLegendModal: React.FC = () => {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <>
      {/* Botão Acionador Compacto */}
      <button
        type="button"
        onClick={() => setIsOpen(true)}
        className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-[#1C2635] border border-[#273244] hover:border-[#FF087F]/50 text-white hover:text-[#FF087F] text-xs font-sport uppercase tracking-wider font-bold transition-all shadow-sm active:scale-95"
      >
        <HelpCircle size={15} className="text-[#A3FF12]" />
        <span>Como funciona a pontuação?</span>
      </button>

      {/* Modal / Dialog */}
      <AnimatePresence>
        {isOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 overflow-y-auto">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 bg-[#080B12]/85 backdrop-blur-md"
            />

            {/* Conteúdo */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 15 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 15 }}
              transition={{ duration: 0.2 }}
              className="relative w-full max-w-2xl rounded-2xl border border-[#273244] bg-[#111722] p-5 sm:p-7 shadow-2xl z-10 overflow-hidden my-auto"
            >
              {/* Header do Modal */}
              <div className="flex items-start justify-between pb-4 border-b border-[#273244] mb-5">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-[#1C2635] border border-[#273244] text-[#A3FF12]">
                    <HelpCircle size={22} />
                  </div>
                  <div>
                    <h3 className="font-sport font-black text-xl text-white uppercase tracking-wider">
                      Sistema Oficial de Pontuação
                    </h3>
                    <p className="font-sans text-xs text-[#9AA7B8]">
                      Regras e pesos atribuídos a cada ação em campo no FutLendas
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  aria-label="Fechar"
                  className="p-1.5 rounded-lg text-[#9AA7B8] hover:text-white hover:bg-white/5 transition-colors"
                >
                  <X size={20} />
                </button>
              </div>

              {/* Categorias e Regras */}
              <div className="space-y-4 max-h-[60dvh] overflow-y-auto ios-scroll pr-1">
                {legendCategories.map((cat, idx) => (
                  <div
                    key={idx}
                    className="p-3.5 rounded-xl border border-[#273244]/80 bg-[#1C2635]/60"
                  >
                    <div className="flex items-center gap-2 mb-2.5">
                      <cat.icon size={15} className={cat.color} />
                      <h4 className="font-sport font-black text-xs text-white uppercase tracking-wider">
                        {cat.category}
                      </h4>
                    </div>

                    <div className="space-y-2">
                      {cat.rules.map((rule, rIdx) => (
                        <div
                          key={rIdx}
                          className="flex items-center justify-between py-1 px-2 rounded-lg bg-[#080B12]/50 border border-white/[0.03]"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <rule.icon
                              size={14}
                              className={rule.color}
                              fill={rule.fill ? 'currentColor' : 'none'}
                            />
                            <div className="min-w-0">
                              <span className="font-sans text-xs font-semibold text-white truncate block">
                                {rule.label}
                              </span>
                              {rule.desc && (
                                <span className="font-sans text-[10px] text-[#9AA7B8] hidden sm:block">
                                  {rule.desc}
                                </span>
                              )}
                            </div>
                          </div>

                          <span className="font-sport font-black text-xs sm:text-sm text-[#A3FF12] shrink-0 ml-3">
                            {rule.pts} pts
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                ))}

                {/* Nota de transparência */}
                <div className="flex items-start gap-2.5 p-3 rounded-xl border border-[#273244]/60 bg-[#080B12]/40 text-xs text-[#9AA7B8]">
                  <Info size={16} className="text-[#38BDF8] shrink-0 mt-0.5" />
                  <p className="leading-relaxed">
                    <strong className="text-white">Nota de Apuração:</strong> Os pontos de performance refletem as ações das partidas. Títulos de competições oficiais concedem pontuação de prestígio bônus. Premiações individuais de rodada/rachão não contam como títulos oficiais de campeonato.
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="mt-5 pt-4 border-t border-[#273244] flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsOpen(false)}
                  className="px-5 py-2 rounded-xl bg-[#FF087F] hover:bg-[#FF087F]/90 text-white font-sport font-bold text-xs uppercase tracking-wider transition-all shadow-md active:scale-95"
                >
                  Entendi
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </>
  );
};
