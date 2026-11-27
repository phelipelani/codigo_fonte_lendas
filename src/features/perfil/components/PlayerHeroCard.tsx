// Arquivo: src/features/perfil/components/PlayerHeroCard.tsx
// Card Esportivo de Lenda do Vestiário — Identidade Visual Oficial com Brasão Colecionável
import React from 'react';
import { motion } from 'framer-motion';
import { Crown, Sparkles, Palette, Share2, Shield, Flame, Trophy, Award, Zap } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';
import { getRarity } from './raritySystem';
import { getBrasaoById } from '../config/brasoesCatalog';

export interface VestiarioConfigData {
  jogador_id?: number;
  nome_exibicao: string | null;
  numero_camisa: number | null;
  brasao_id?: string | null;
  moldura: 'original' | 'neon_pink' | 'neon_green' | 'dark_elite' | 'gold' | 'classic' | string;
  fundo: 'quadra_noturna' | 'neon_rua' | 'dark_minimal' | 'textura_urbana' | string;
  foto_scale?: number;
  foto_offset_x?: number;
  foto_offset_y?: number;
  foto_fundo_removido?: boolean;
  foto_recortada_url?: string | null;
  atualizado_em?: string | null;
}

interface PlayerHeroCardProps {
  perfil: any;
  overall: number;
  pilares?: Record<string, number>;
  vestiarioConfig: VestiarioConfigData;
  onOpenCustomizer: () => void;
  onOpenShare: () => void;
}

export const PlayerHeroCard: React.FC<PlayerHeroCardProps> = ({
  perfil,
  overall,
  vestiarioConfig,
  onOpenCustomizer,
  onOpenShare,
}) => {
  const rarity = getRarity(overall);
  const brasao = getBrasaoById(vestiarioConfig.brasao_id);

  const displayName = (vestiarioConfig.nome_exibicao || perfil?.nome || 'Lenda').trim().toUpperCase();
  const jerseyNumber = vestiarioConfig.numero_camisa ?? perfil?.numero_camisa ?? 10;
  const isGoleiro = perfil?.posicao?.toLowerCase() === 'goleiro';
  const posicao = (perfil?.posicao || (perfil?.joga_recuado ? 'REC' : 'LINHA')).toUpperCase();
  
  // Resolução da foto (prioriza foto recortada com fundo removido se ativada)
  const isCutout = Boolean(vestiarioConfig?.foto_fundo_removido && vestiarioConfig?.foto_recortada_url);
  const activePhotoUrl = isCutout
    ? (vestiarioConfig?.foto_recortada_url || perfil?.foto_url || perfil?.avatar_url)
    : (perfil?.foto_url || perfil?.avatar_url);

  const photoScale = vestiarioConfig?.foto_scale ?? 1.0;
  const photoOffsetX = vestiarioConfig?.foto_offset_x ?? 0;
  const photoOffsetY = vestiarioConfig?.foto_offset_y ?? 0;
  const nivelJogador = Number(perfil?.nivel || 1);

  // Estatísticas oficiais reais coletadas
  const stats = perfil?.stats || {};
  const totais = stats?.totais || { jogos: 0, gols: 0, assists: 0, clean_sheets: 0 };
  const desempenho = stats?.desempenho || { vitorias: 0, empates: 0, derrotas: 0 };
  const totalJogos = Math.max(totais.jogos || 0, 1);
  const aproveitamento = Math.round(((desempenho.vitorias || 0) / totalJogos) * 100);

  // Estilos de Fundo Cosmético do Card
  const getFundoStyles = () => {
    switch (vestiarioConfig.fundo) {
      case 'neon_rua':
        return 'bg-gradient-to-br from-[#1C091D]/95 via-[#0D131F]/98 to-[#091510]';
      case 'dark_minimal':
        return 'bg-[#080B12]';
      case 'textura_urbana':
        return 'bg-gradient-to-b from-[#111722] via-[#0D121B] to-[#080B12]';
      case 'quadra_noturna':
      default:
        return 'bg-gradient-to-b from-[#111722]/95 via-[#0E1522]/98 to-[#080B12]';
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      transition={{ duration: 0.35 }}
      className="relative w-full rounded-3xl overflow-hidden group shadow-2xl"
    >
      {/* Moldura Externa Dupla Street Soccer com Brasão */}
      <div className="relative w-full rounded-3xl border-2 border-transparent bg-gradient-to-br from-[#FF087F] via-[#273244] to-[#A3FF12] p-[1.5px] shadow-[0_0_35px_rgba(255,8,127,0.25)]">
        <div className={cn("relative w-full rounded-[22px] p-5 sm:p-7 overflow-hidden", getFundoStyles())}>
          
          {/* Luzes neon de fundo e reflexos de quadra */}
          <div className="pointer-events-none absolute -top-24 -left-24 w-80 h-80 rounded-full bg-[#FF087F]/20 blur-3xl" />
          <div className="pointer-events-none absolute -bottom-24 -right-24 w-80 h-80 rounded-full bg-[#A3FF12]/15 blur-3xl" />
          <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-white/5 via-transparent to-black/70" />

          {/* Grid Principal do Card */}
          <div className="relative z-10 flex flex-col md:flex-row items-center md:items-stretch gap-6 sm:gap-8">
            
            {/* ── 1. FICHA COLECIONÁVEL COM O BRASÃO OFICIAL ── */}
            <div className="relative flex flex-col items-center justify-center shrink-0">
              
              {/* Moldura do Brasão Colecionável */}
              <div className="relative w-48 h-60 sm:w-56 sm:h-72 md:w-60 md:h-76 flex items-center justify-center">
                
                {/* Imagem do Brasão de Fundo */}
                <img
                  src={brasao.assetUrl}
                  alt={brasao.nome}
                  className="absolute inset-0 w-full h-full object-contain pointer-events-none drop-shadow-[0_10px_25px_rgba(0,0,0,0.8)] z-0"
                />

                {/* Foto Real do Atleta Sobreposta Diretamente ao Brasão (sem quadrado de fundo) */}
                <div className="absolute inset-0 rounded-2xl overflow-hidden z-10 flex items-center justify-center pointer-events-none">
                  {activePhotoUrl ? (
                    <div
                      className="w-full h-full flex items-center justify-center pointer-events-none"
                      style={{
                        transform: `translate(${photoOffsetX}%, ${photoOffsetY}%) scale(${photoScale})`,
                        transformOrigin: 'center center',
                      }}
                    >
                      <img
                        src={activePhotoUrl}
                        alt={perfil?.nome}
                        className="w-full h-full pointer-events-none transition-transform duration-300 object-contain drop-shadow-[0_12px_24px_rgba(0,0,0,0.85)]"
                      />
                    </div>
                  ) : (
                    <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-[#1C2635] to-[#111722] text-[#9AA7B8]">
                      <Shield size={36} className="text-[#FF087F]/50 mb-1" />
                      <span className="text-[10px] font-sport uppercase tracking-wider text-slate-400">Sem Foto</span>
                    </div>
                  )}
                </div>

                {/* Badge Oficial de Overall no Topo Esquerdo do Brasão */}
                <div className="absolute top-2 left-2 z-20 flex flex-col items-center justify-center min-w-[54px] sm:min-w-[60px] h-[54px] sm:h-[60px] rounded-2xl bg-[#080B12]/95 border-2 border-[#A3FF12] shadow-[0_0_15px_rgba(163,255,18,0.5)] px-1.5">
                  <span className="text-[9px] font-sport font-black uppercase tracking-wider text-[#A3FF12] leading-none">
                    OVR
                  </span>
                  <span className="font-sport text-2xl sm:text-3xl font-black text-white leading-none">
                    {overall}
                  </span>
                </div>

                {/* Badge de Nível no Topo Direito do Brasão */}
                <div className="absolute top-2 right-2 z-20 flex items-center gap-1 px-2.5 py-1 rounded-xl bg-[#080B12]/95 border border-[#FF087F]/50 shadow-md">
                  <Crown size={12} className="text-[#FF087F]" />
                  <span className="font-sport font-black text-[10px] text-white tracking-wider">
                    NV {nivelJogador}
                  </span>
                </div>

                {/* Nome e Número Sobrepostos na Base do Brasão */}
                <div className="absolute bottom-2 z-20 text-center px-3 py-1 rounded-lg bg-[#080B12]/90 border border-white/10 backdrop-blur-sm max-w-[85%] truncate">
                  <span className="font-sport font-black text-xs sm:text-sm text-white uppercase tracking-wider">
                    {displayName} <span className="text-[#FF087F]">#{jerseyNumber}</span>
                  </span>
                </div>

              </div>

              {/* Tag com Nome do Brasão Selecionado */}
              <div className="mt-2 flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#1C2635]/80 border border-white/5 text-[11px] font-sport font-bold text-[#9AA7B8] uppercase tracking-wider">
                <Sparkles size={12} className="text-yellow-400" />
                <span>{brasao.nome}</span>
              </div>

            </div>

            {/* ── 2. INFORMAÇÕES DA LENDA & ESTATÍSTICAS REAIS DE CARREIRA ── */}
            <div className="flex-1 flex flex-col justify-between text-center md:text-left">
              
              <div>
                {/* Cabeçalho da Identidade: Nome + Camisa */}
                <div className="flex flex-wrap items-baseline justify-center md:justify-start gap-3">
                  <h2 className="font-sport text-3xl sm:text-4xl md:text-5xl font-black uppercase tracking-wider text-white leading-none drop-shadow-md">
                    {displayName}
                  </h2>
                  <span className="font-sport text-3xl sm:text-4xl md:text-5xl font-black text-[#FF087F] drop-shadow-[0_0_15px_rgba(255,8,127,0.6)] leading-none">
                    #{jerseyNumber}
                  </span>
                </div>

                {/* Tags Oficiais: Posição + Nível do Jogador */}
                <div className="flex flex-wrap items-center justify-center md:justify-start gap-2 mt-2.5">
                  <span className="px-3 py-0.5 rounded-full bg-[#FF087F]/15 border border-[#FF087F]/40 text-[#FF087F] font-sport font-black uppercase text-xs tracking-wider">
                    {posicao}
                  </span>
                  
                  <span className="px-3 py-0.5 rounded-full bg-[#A3FF12]/15 border border-[#A3FF12]/40 text-[#A3FF12] font-sport font-black uppercase text-xs tracking-wider">
                    NÍVEL {nivelJogador}
                  </span>

                  {perfil?.nome && perfil.nome.toUpperCase() !== displayName && (
                    <span className="text-xs text-[#9AA7B8] font-sans">
                      ({perfil.nome})
                    </span>
                  )}
                </div>

                {/* Slogan de Inspiração Esportiva Oficial */}
                <div className="mt-3.5 space-y-1">
                  <p className="font-sport text-base sm:text-lg font-bold text-[#F4F6FA] tracking-wide">
                    A próxima lenda pode ser você.
                  </p>
                  <p className="text-xs sm:text-sm text-[#9AA7B8] font-sans">
                    Cada partida e cada vitória consolidam seu legado dentro de campo.
                  </p>
                </div>

                {/* ── 3. ESTATÍSTICAS REAIS COLETADAS (SUBSTITUINDO OS PILARES INTERNOS) ── */}
                <div className="mt-5 pt-4 border-t border-[#273244]/80">
                  <div className="flex items-center justify-between mb-2">
                    <span className="font-sport font-black uppercase text-xs tracking-wider text-[#9AA7B8]">
                      Estatísticas Oficiais em Campo
                    </span>
                    <span className="font-sport font-bold text-xs text-[#A3FF12]">
                      {aproveitamento}% de Vitórias
                    </span>
                  </div>

                  {/* Grid de Métricas Reais do Atleta */}
                  <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 text-center">
                    
                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Partidas</span>
                      <span className="font-sport font-black text-base sm:text-lg text-[#38BDF8]">{totais.jogos || 0}</span>
                    </div>

                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Gols</span>
                      <span className="font-sport font-black text-base sm:text-lg text-[#22C55E]">{totais.gols || 0}</span>
                    </div>

                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Assist.</span>
                      <span className="font-sport font-black text-base sm:text-lg text-[#FF087F]">{totais.assists || 0}</span>
                    </div>

                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Vitórias</span>
                      <span className="font-sport font-black text-base sm:text-lg text-yellow-400">{desempenho.vitorias || 0}</span>
                    </div>

                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">Empates</span>
                      <span className="font-sport font-black text-base sm:text-lg text-slate-300">{desempenho.empates || 0}</span>
                    </div>

                    <div className="bg-[#1C2635]/60 rounded-xl p-2.5 border border-white/5">
                      <span className="text-[10px] font-sport font-bold uppercase text-[#9AA7B8] block">
                        {isGoleiro ? 'Clean Sheets' : 'Sem Sofrer'}
                      </span>
                      <span className="font-sport font-black text-base sm:text-lg text-emerald-400">{totais.clean_sheets || 0}</span>
                    </div>

                  </div>
                </div>
              </div>

              {/* ── 4. BOTÕES DE AÇÃO: ESTÚDIO DO VESTIÁRIO E COMPARTILHAR ── */}
              <div className="flex flex-col sm:flex-row items-center gap-3 mt-6 pt-3">
                <Button
                  onClick={onOpenCustomizer}
                  variant="outline"
                  className="w-full sm:w-auto flex-1 bg-[#1C2635] hover:bg-[#253245] text-white border-[#273244] hover:border-[#FF087F]/60 font-sport uppercase text-xs tracking-wider h-11 rounded-xl shadow-md transition-all"
                >
                  <Palette size={16} className="mr-2 text-[#FF087F]" /> Estúdio do Vestiário
                </Button>

                <Button
                  onClick={onOpenShare}
                  className="w-full sm:w-auto flex-1 bg-gradient-to-r from-[#FF087F] via-[#FF2692] to-[#E0066F] hover:opacity-90 text-white font-sport font-black uppercase text-xs tracking-wider h-11 rounded-xl shadow-lg shadow-[#FF087F]/25 transition-all"
                >
                  <Share2 size={16} className="mr-2" /> Compartilhar meu card
                </Button>
              </div>

            </div>

          </div>

        </div>
      </div>
    </motion.div>
  );
};
