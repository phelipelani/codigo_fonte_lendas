// Arquivo: src/features/perfil/components/VestiarioComplementarTabs.tsx
// Seções Complementares do Vestiário: Estatísticas da Carreira, Conquistas/Títulos e Dados da Conta
import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, Award, Edit3, Shield, Star, Trophy, Users, TrendingUp, Target, Flame } from 'lucide-react';
import { PlayerStatsRadar } from '@/features/jogadores/components/PlayerStatsRadar';
import { ConqBadge, StatBox } from './perfilShared';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';

interface VestiarioComplementarTabsProps {
  perfil: any;
  overall: number;
  pilares?: Record<string, number>;
  isOwner: boolean;
  onOpenEditProfile: () => void;
}

export const VestiarioComplementarTabs: React.FC<VestiarioComplementarTabsProps> = ({
  perfil,
  overall,
  isOwner,
  onOpenEditProfile,
}) => {
  const [activeTab, setActiveTab] = useState<'carreira' | 'conquistas' | 'dados'>('carreira');

  const stats = perfil?.stats || {};
  const totais = stats?.totais || { jogos: 0, gols: 0, assists: 0, clean_sheets: 0 };
  const desempenho = stats?.desempenho || { vitorias: 0, empates: 0, derrotas: 0 };
  const titulos = stats?.titulos || [];
  const premios = stats?.premios || [];
  const mvpsSemanais = stats?.mvpsSemanais || 0;
  const melhorDupla = stats?.melhorDupla;

  const isGoleiro = perfil?.posicao?.toLowerCase() === 'goleiro';
  const totalJogos = Math.max(totais.jogos || 0, 1);
  const mediaGols = (totais.gols / totalJogos).toFixed(2);
  const mediaAssists = (totais.assists / totalJogos).toFixed(2);
  const participacoesGol = (totais.gols || 0) + (totais.assists || 0);
  const taxaVitorias = Math.round(((desempenho.vitorias || 0) / totalJogos) * 100);
  const taxaCleanSheets = Math.round(((totais.clean_sheets || 0) / totalJogos) * 100);

  // Formatação correta para o PlayerStatsRadar receber totais e desempenho reais
  const radarData = {
    totais: {
      jogos: totais.jogos || 0,
      gols: totais.gols || 0,
      assists: totais.assists || 0,
      clean_sheets: totais.clean_sheets || 0,
    },
    desempenho: {
      vitorias: desempenho.vitorias || 0,
      empates: desempenho.empates || 0,
      derrotas: desempenho.derrotas || 0,
    },
  };

  const mvpsCampeonato = premios.filter((p: any) => p.tipo_premio === 'mvp' && p.origem === 'campeonato');
  const artilheirosPremios = premios.filter((p: any) => p.tipo_premio === 'artilheiro');
  const garconsPremios = premios.filter((p: any) => p.tipo_premio === 'garcom' || p.tipo_premio === 'assistencias');

  return (
    <div className="rounded-3xl bg-[#111722] border border-[#273244] p-5 sm:p-7 shadow-xl space-y-6">
      
      {/* ── BARRA DE ABAS ── */}
      <div className="flex flex-wrap items-center gap-2 border-b border-[#273244]/80 pb-4">
        
        <button
          onClick={() => setActiveTab('carreira')}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-xl font-sport uppercase text-xs tracking-wider transition-all duration-200",
            activeTab === 'carreira'
              ? "bg-[#FF087F] text-white shadow-md shadow-[#FF087F]/25 font-black"
              : "bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#253245]"
          )}
        >
          <Activity size={15} /> Estatísticas da Carreira
        </button>

        <button
          onClick={() => setActiveTab('conquistas')}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-xl font-sport uppercase text-xs tracking-wider transition-all duration-200",
            activeTab === 'conquistas'
              ? "bg-[#FF087F] text-white shadow-md shadow-[#FF087F]/25 font-black"
              : "bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#253245]"
          )}
        >
          <Trophy size={15} /> Conquistas & Títulos ({premios.length + titulos.length})
        </button>

        <button
          onClick={() => setActiveTab('dados')}
          className={cn(
            "flex items-center gap-2 px-5 py-2.5 rounded-xl font-sport uppercase text-xs tracking-wider transition-all duration-200",
            activeTab === 'dados'
              ? "bg-[#FF087F] text-white shadow-md shadow-[#FF087F]/25 font-black"
              : "bg-[#1C2635] text-[#9AA7B8] hover:text-white hover:bg-[#253245]"
          )}
        >
          <Edit3 size={15} /> Conta & Foto
        </button>
      </div>

      {/* ── CONTEÚDO DAS ABAS ── */}
      <div>
        <AnimatePresence mode="wait">
          
          {/* ── ABA 1: ESTATÍSTICAS DA CARREIRA (DESEMPENHO REAL SEM PILARES) ── */}
          {activeTab === 'carreira' && (
            <motion.div
              key="tab-carreira"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Banner de Eficiência Geral */}
              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 p-4 rounded-2xl bg-[#1C2635]/60 border border-white/5">
                <div className="flex items-center gap-3">
                  <div className="w-12 h-12 rounded-2xl bg-[#FF087F]/15 border border-[#FF087F]/40 flex items-center justify-center text-[#FF087F]">
                    <Target size={22} />
                  </div>
                  <div>
                    <h4 className="font-sport text-lg font-black uppercase text-white leading-none">
                      Desempenho Geral do Atleta
                    </h4>
                    <p className="text-xs text-[#9AA7B8] font-sans mt-0.5">
                      Estatísticas oficiais acumuladas em partidas de rachões e competições
                    </p>
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <div className="text-right">
                    <span className="text-[10px] font-sport uppercase text-[#9AA7B8] block">Overall Oficial</span>
                    <span className="font-sport font-black text-2xl text-white">{overall}</span>
                  </div>
                  <div className="h-8 w-px bg-[#273244]" />
                  <div className="text-right">
                    <span className="text-[10px] font-sport uppercase text-[#9AA7B8] block">Aproveitamento</span>
                    <span className="font-sport font-black text-2xl text-[#A3FF12]">{taxaVitorias}%</span>
                  </div>
                </div>
              </div>

              {/* Grid em 2 Colunas: Métricas de Partidas + Radar Gráfico */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                
                {/* Coluna 1 (7 cols): Métricas Detalhadas Reais */}
                <div className="lg:col-span-7 space-y-4">
                  
                  {/* Bloco A: Histórico de Resultados */}
                  <div className="p-4 rounded-2xl bg-[#080B12]/60 border border-white/5 space-y-3">
                    <span className="font-sport font-black uppercase text-xs tracking-wider text-slate-300 block">
                      Distribuição de Resultados ({totais.jogos || 0} Jogos)
                    </span>

                    {/* Barra Visual de Resultados */}
                    <div className="h-3 w-full rounded-full bg-[#1C2635] overflow-hidden flex">
                      <div
                        style={{ width: `${(desempenho.vitorias / totalJogos) * 100}%` }}
                        className="bg-[#22C55E] h-full"
                        title={`Vitórias: ${desempenho.vitorias}`}
                      />
                      <div
                        style={{ width: `${(desempenho.empates / totalJogos) * 100}%` }}
                        className="bg-slate-400 h-full"
                        title={`Empates: ${desempenho.empates}`}
                      />
                      <div
                        style={{ width: `${(desempenho.derrotas / totalJogos) * 100}%` }}
                        className="bg-red-500 h-full"
                        title={`Derrotas: ${desempenho.derrotas}`}
                      />
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center pt-1">
                      <div className="p-2 rounded-xl bg-[#1C2635]/40 border border-white/5">
                        <span className="text-[10px] font-sport font-bold uppercase text-[#22C55E] block">Vitórias</span>
                        <span className="font-sport font-black text-lg text-white">{desempenho.vitorias || 0}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-[#1C2635]/40 border border-white/5">
                        <span className="text-[10px] font-sport font-bold uppercase text-slate-400 block">Empates</span>
                        <span className="font-sport font-black text-lg text-white">{desempenho.empates || 0}</span>
                      </div>
                      <div className="p-2 rounded-xl bg-[#1C2635]/40 border border-white/5">
                        <span className="text-[10px] font-sport font-bold uppercase text-red-400 block">Derrotas</span>
                        <span className="font-sport font-black text-lg text-white">{desempenho.derrotas || 0}</span>
                      </div>
                    </div>
                  </div>

                  {/* Bloco B: Produção Ofensiva & Defensiva */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                    <div className="p-3.5 rounded-2xl bg-[#080B12]/60 border border-white/5 text-center">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Média de Gols</span>
                      <span className="font-sport font-black text-xl text-[#22C55E] block mt-1">{mediaGols}</span>
                      <span className="text-[10px] text-[#9AA7B8] font-sans">por partida</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#080B12]/60 border border-white/5 text-center">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Média Assists</span>
                      <span className="font-sport font-black text-xl text-[#FF087F] block mt-1">{mediaAssists}</span>
                      <span className="text-[10px] text-[#9AA7B8] font-sans">por partida</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#080B12]/60 border border-white/5 text-center">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Participações</span>
                      <span className="font-sport font-black text-xl text-[#38BDF8] block mt-1">{participacoesGol}</span>
                      <span className="text-[10px] text-[#9AA7B8] font-sans">gols + assists</span>
                    </div>

                    <div className="p-3.5 rounded-2xl bg-[#080B12]/60 border border-white/5 text-center">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">
                        {isGoleiro ? 'Clean Sheets' : 'Sem Sofrer'}
                      </span>
                      <span className="font-sport font-black text-xl text-emerald-400 block mt-1">{totais.clean_sheets || 0}</span>
                      <span className="text-[10px] text-[#9AA7B8] font-sans">{taxaCleanSheets}% dos jogos</span>
                    </div>
                  </div>

                </div>

                {/* Coluna 2 (5 cols): Gráfico Radar de Atributos Oficiais */}
                <div className="lg:col-span-5 flex flex-col items-center justify-center p-4 rounded-2xl bg-[#080B12]/60 border border-white/5">
                  <h5 className="font-sport font-black uppercase text-xs tracking-widest text-[#9AA7B8] mb-1">
                    Radar de Habilidades em Campo
                  </h5>
                  <p className="text-[11px] text-[#9AA7B8] font-sans text-center mb-3">
                    Calculado a partir de médias reais de artilharia, assistência e vitórias
                  </p>
                  
                  <div className="w-full max-w-[280px] sm:max-w-[320px] aspect-square flex items-center justify-center">
                    <PlayerStatsRadar stats={radarData} />
                  </div>
                </div>

              </div>
            </motion.div>
          )}

          {/* ── ABA 2: CONQUISTAS & TÍTULOS OFICIAIS ── */}
          {activeTab === 'conquistas' && (
            <motion.div
              key="tab-conquistas"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-6"
            >
              {/* Seção 1: Premiações Individuais dos Rachões */}
              <div className="space-y-3">
                <span className="font-sport font-black uppercase text-xs tracking-wider text-[#FF087F] block">
                  Reconhecimentos & Premiações Individuais (Rachões)
                </span>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <ConqBadge
                    icon="⭐"
                    label="Craque da Rodada"
                    qtd={mvpsSemanais}
                    cor="#FF087F"
                    desc="MVP eleito nos rachões semanais"
                  />
                  <ConqBadge
                    icon="👑"
                    label="MVP Torneios"
                    qtd={mvpsCampeonato.length}
                    cor="#EAB308"
                    desc="Melhor jogador de campeonatos"
                  />
                  <ConqBadge
                    icon="⚽"
                    label="Artilheiro"
                    qtd={artilheirosPremios.length}
                    cor="#38BDF8"
                    desc="Goleador do campeonato"
                  />
                  <ConqBadge
                    icon="👟"
                    label="Líder de Assistências"
                    qtd={garconsPremios.length}
                    cor="#A3FF12"
                    desc="Garçom das competições"
                  />
                </div>
              </div>

              {/* Seção 2: Títulos Oficiais de Campeonatos */}
              <div className="space-y-3 pt-2">
                <span className="font-sport font-black uppercase text-xs tracking-wider text-yellow-400 block">
                  Títulos Oficiais de Campeonatos
                </span>

                {titulos.length > 0 ? (
                  <div className="p-4 rounded-2xl bg-[#080B12]/60 border border-white/5 space-y-2">
                    <div className="flex flex-wrap gap-2.5">
                      {titulos.map((t: any, i: number) => (
                        <div
                          key={i}
                          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-yellow-400/10 border border-yellow-400/30 text-yellow-300 font-sport font-bold uppercase text-xs shadow-md"
                        >
                          <Trophy size={14} className="text-yellow-400" />
                          <span>{t.nome || 'Campeão'}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="p-6 rounded-2xl bg-[#080B12]/60 border border-white/5 text-center text-[#9AA7B8]">
                    <Trophy size={28} className="mx-auto text-yellow-400/30 mb-2" />
                    <p className="text-xs font-sans">Nenhum título oficial de campeonato registrado até o momento.</p>
                  </div>
                )}
              </div>
            </motion.div>
          )}

          {/* ── ABA 3: CONTA & FOTO DO ATLETA ── */}
          {activeTab === 'dados' && (
            <motion.div
              key="tab-dados"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.2 }}
              className="space-y-5"
            >
              <div className="p-5 rounded-2xl bg-[#080B12]/60 border border-white/5 flex flex-col sm:flex-row items-center justify-between gap-4">
                <div className="space-y-1 text-center sm:text-left">
                  <h4 className="font-sport font-black uppercase text-base text-white">
                    {perfil?.nome}
                  </h4>
                  <p className="text-xs text-[#9AA7B8] font-sans">
                    Foto do atleta, apelido no sistema e permissões de perfil
                  </p>
                </div>

                {isOwner && (
                  <Button
                    onClick={onOpenEditProfile}
                    className="bg-gradient-to-r from-[#FF087F] to-[#E0066F] text-white font-sport font-black uppercase text-xs px-5 h-10 rounded-xl shadow-lg shadow-[#FF087F]/20"
                  >
                    <Edit3 size={15} className="mr-1.5" /> Editar Foto e Nome
                  </Button>
                )}
              </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>

    </div>
  );
};
