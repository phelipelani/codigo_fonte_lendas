// Arquivo: src/features/perfil/components/ParceriasVestiarioCard.tsx
// Painel Oficial de Estatísticas de Parceria do Atleta — FutLendas
import React from 'react';
import { motion } from 'framer-motion';
import { Users, Flame, Trophy, Share2, ShieldAlert, Scale, Shield } from 'lucide-react';
import { getSafeImageUrl } from '../config/brasoesCatalog';

export interface ParceiroIndicatorData {
  id: number;
  nome: string;
  foto_url?: string | null;
  valor: number;
  empatados?: Array<{
    id: number;
    nome: string;
    foto_url?: string | null;
    partidas?: number;
  }> | null;
}

export interface ParceriasData {
  mais_gols?: ParceiroIndicatorData | null;
  mais_vitorias?: ParceiroIndicatorData | null;
  mais_assists?: ParceiroIndicatorData | null;
  mais_derrotas?: ParceiroIndicatorData | null;
  mais_empates?: ParceiroIndicatorData | null;
  mais_partidas?: ParceiroIndicatorData | null;
}

interface ParceriasVestiarioCardProps {
  parcerias?: ParceriasData | null;
}

interface IndicatorConfig {
  key: keyof ParceriasData;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  color: string;
  bgColor: string;
  borderColor: string;
  unit: string;
}

const INDICATORS: IndicatorConfig[] = [
  {
    key: 'mais_gols',
    label: 'Mais Gols Juntos',
    icon: Flame,
    color: '#FF087F',
    bgColor: 'bg-[#FF087F]/15',
    borderColor: 'border-[#FF087F]/40',
    unit: 'GOLS',
  },
  {
    key: 'mais_vitorias',
    label: 'Mais Vitórias Juntos',
    icon: Trophy,
    color: '#EAB308',
    bgColor: 'bg-yellow-400/15',
    borderColor: 'border-yellow-400/40',
    unit: 'VITÓRIAS',
  },
  {
    key: 'mais_assists',
    label: 'Assists Entre Si',
    icon: Share2,
    color: '#38BDF8',
    bgColor: 'bg-[#38BDF8]/15',
    borderColor: 'border-[#38BDF8]/40',
    unit: 'ASSISTS',
  },
  {
    key: 'mais_partidas',
    label: 'Mais Partidas Juntos',
    icon: Users,
    color: '#A3FF12',
    bgColor: 'bg-[#A3FF12]/15',
    borderColor: 'border-[#A3FF12]/40',
    unit: 'JOGOS',
  },
  {
    key: 'mais_empates',
    label: 'Mais Empates Juntos',
    icon: Scale,
    color: '#94A3B8',
    bgColor: 'bg-slate-400/15',
    borderColor: 'border-slate-400/40',
    unit: 'EMPATES',
  },
  {
    key: 'mais_derrotas',
    label: 'Mais Derrotas Juntos',
    icon: ShieldAlert,
    color: '#EF4444',
    bgColor: 'bg-red-500/15',
    borderColor: 'border-red-500/40',
    unit: 'DERROTAS',
  },
];

export const ParceriasVestiarioCard: React.FC<ParceriasVestiarioCardProps> = ({ parcerias }) => {
  // Verifica se há ao menos uma parceria com registro válido (> 0)
  const hasAnyParceria = INDICATORS.some((ind) => {
    const item = parcerias?.[ind.key];
    return item && (item.valor || 0) > 0;
  });

  return (
    <motion.div
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className="rounded-3xl bg-[#111722] border border-[#273244] p-5 sm:p-6 shadow-xl flex flex-col justify-between relative overflow-hidden"
    >
      {/* Luz neon sutil de fundo */}
      <div className="pointer-events-none absolute -top-16 -right-16 w-52 h-52 rounded-full bg-[#38BDF8]/10 blur-3xl" />
      <div className="pointer-events-none absolute -bottom-16 -left-16 w-52 h-52 rounded-full bg-[#FF087F]/10 blur-3xl" />

      <div className="relative z-10 flex-1 flex flex-col">
        {/* Cabeçalho Oficial: PARCERIAS DO VESTIÁRIO */}
        <div className="flex items-center justify-between pb-3 border-b border-[#273244]/80 mb-3.5">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-[#38BDF8]/20 to-[#FF087F]/20 border border-white/10 flex items-center justify-center text-[#38BDF8]">
              <Users size={15} />
            </div>
            <div>
              <h3 className="font-sport text-lg sm:text-xl font-black uppercase tracking-wider text-[#F4F6FA] leading-none">
                PARCERIAS DO VESTIÁRIO
              </h3>
            </div>
          </div>

          <span className="font-sport font-black uppercase text-[10px] tracking-wider px-2 py-0.5 rounded-full bg-[#38BDF8]/15 border border-[#38BDF8]/40 text-[#38BDF8]">
            HISTÓRICO
          </span>
        </div>

        {/* Conteúdo: Lista / Grid Responsivo de 6 Indicadores */}
        {!hasAnyParceria ? (
          <div className="my-auto py-8 text-center text-[#9AA7B8] flex flex-col items-center justify-center">
            <div className="w-12 h-12 rounded-2xl bg-[#1C2635] border border-white/5 flex items-center justify-center mb-2.5 text-[#38BDF8]/40">
              <Users size={24} />
            </div>
            <p className="font-sport font-black uppercase text-sm text-white">
              Nenhuma Parceria Registrada Ainda
            </p>
            <p className="text-xs text-[#9AA7B8] font-sans mt-0.5 max-w-xs">
              Dispute rachões e campeonatos pelo mesmo time para consolidar suas conexões em campo.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 sm:gap-3 flex-1 items-stretch">
            {INDICATORS.map((ind) => {
              const item = parcerias?.[ind.key];
              const hasData = item && (item.valor || 0) > 0;
              const Icon = ind.icon;
              const safeFoto = item?.foto_url ? getSafeImageUrl(item.foto_url) : null;
              const empatadosList = item?.empatados || [];
              const hasEmpate = empatadosList.length > 1;

              return (
                <div
                  key={ind.key}
                  className="flex items-center justify-between gap-2.5 p-2.5 sm:p-3 rounded-2xl bg-[#1C2635]/50 border border-white/5 hover:border-white/15 hover:bg-[#1C2635]/80 transition-all group min-h-[58px]"
                >
                  {/* Ícone e Nome do Indicador */}
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div
                      className={`w-8 h-8 rounded-xl ${ind.bgColor} border ${ind.borderColor} flex items-center justify-center shrink-0 shadow-sm`}
                      style={{ color: ind.color }}
                    >
                      <Icon size={15} />
                    </div>

                    <div className="min-w-0">
                      <span className="font-sport font-black uppercase text-[10px] tracking-wider text-[#9AA7B8] block truncate">
                        {ind.label}
                      </span>

                      {/* Parceiro com foto e nome no centro */}
                      {hasData ? (
                        <div className="flex items-center gap-1.5 mt-0.5">
                          {/* Foto Real do Parceiro */}
                          <div className="w-5 h-5 rounded-full overflow-hidden shrink-0 border border-white/20 bg-[#0B0F19] flex items-center justify-center">
                            {safeFoto ? (
                              <img
                                src={safeFoto}
                                alt={item.nome}
                                className="w-full h-full object-cover"
                              />
                            ) : (
                              <span className="font-sport font-black text-[9px] text-[#A3FF12]">
                                {item.nome.charAt(0).toUpperCase()}
                              </span>
                            )}
                          </div>

                          {/* Nome Oficial do Parceiro */}
                          <span
                            className="font-sport font-bold text-xs text-white truncate max-w-[90px] sm:max-w-[105px]"
                            title={
                              hasEmpate
                                ? `Empatado: ${empatadosList.map((e) => e.nome).join(', ')}`
                                : item.nome
                            }
                          >
                            {item.nome}
                          </span>

                          {/* Indicador de Empate se houver */}
                          {hasEmpate && (
                            <span
                              title={`Empatados com ${item.valor}: ${empatadosList.map((e) => e.nome).join(', ')}`}
                              className="px-1 py-0.2 rounded bg-[#273244] text-[8px] font-sport font-bold text-[#38BDF8] shrink-0 cursor-help"
                            >
                              +{empatadosList.length - 1}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-[11px] text-[#9AA7B8]/70 italic font-sans block mt-0.5">
                          Sem registros
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Número da Estatística em Destaque à Direita */}
                  <div className="text-right shrink-0 pl-1">
                    {hasData ? (
                      <div>
                        <span
                          className="font-sport font-black text-lg sm:text-xl leading-none block"
                          style={{ color: ind.color }}
                        >
                          {item.valor}
                        </span>
                        <span className="text-[8px] font-sport font-bold uppercase tracking-wider text-[#9AA7B8] block">
                          {ind.unit}
                        </span>
                      </div>
                    ) : (
                      <span className="font-sport font-black text-sm text-[#9AA7B8]/50 block">
                        -
                      </span>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </motion.div>
  );
};