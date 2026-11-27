// Arquivo: src/features/campeonatos/components/BracketView.tsx
// Visualização Oficial do Chaveamento Mata-Mata do FutLendas (Design System Oficial)

import React from 'react';
import { useQuery } from '@tanstack/react-query';
import { useNavigate } from 'react-router-dom';
import { motion } from 'framer-motion';
import api from '@/api';
import { 
  Trophy, Swords, GitBranch, Crown, Loader2, 
  AlertTriangle, Medal, Play, CheckCircle2
} from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { cn } from '@/lib/utils';

export interface PartidaBracket {
  id: number;
  timeA_id: number | null;
  timeA_nome: string | null;
  timeA_logo: string | null;
  timeB_id: number | null;
  timeB_nome: string | null;
  timeB_logo: string | null;
  placar_timeA: number | null;
  placar_timeB: number | null;
  placar_penaltis_timeA: number | null;
  placar_penaltis_timeB: number | null;
  status: string;
  fase_mata_mata: string;
  bracket: string;
  ordem_confronto: number;
}

export interface BracketData {
  campeonato: {
    id: number;
    nome: string;
    tem_repescagem: boolean;
    tem_terceiro_lugar: boolean;
  };
  bracket: {
    upper: Record<string, PartidaBracket[]>;
    lower: Record<string, PartidaBracket[]>;
    terceiro_lugar: PartidaBracket | null;
    grand_final: PartidaBracket | null;
  };
}

// Card de Partida no Bracket
const PartidaCard = ({
  partida,
  campeonatoId,
  isGrandFinal = false,
}: {
  partida: PartidaBracket;
  campeonatoId: number;
  isGrandFinal?: boolean;
}) => {
  const navigate = useNavigate();
  const isFinalizada = partida.status === 'finalizada';
  const isProntaParaJogar = !!partida.timeA_id && !!partida.timeB_id;
  const temPenaltis = partida.placar_penaltis_timeA !== null && partida.placar_penaltis_timeB !== null;

  const getVencedor = () => {
    if (!isFinalizada) return null;
    if (partida.placar_timeA !== null && partida.placar_timeB !== null) {
      if (partida.placar_timeA > partida.placar_timeB) return 'A';
      if (partida.placar_timeB > partida.placar_timeA) return 'B';
    }
    if (temPenaltis) {
      if (partida.placar_penaltis_timeA! > partida.placar_penaltis_timeB!) return 'A';
      if (partida.placar_penaltis_timeB! > partida.placar_penaltis_timeA!) return 'B';
    }
    return null;
  };

  const vencedor = getVencedor();

  const handleActionClick = (e: React.MouseEvent) => {
    e.stopPropagation();
    if (isProntaParaJogar) {
      navigate(`/campeonatos/${campeonatoId}/partida/${partida.id}`);
    }
  };

  const getFaseLabel = (fase: string) => {
    switch (fase) {
      case 'quartas': return 'Quartas de Final';
      case 'semifinal': return 'Semifinal';
      case 'final': return 'Grande Final';
      case 'grand_final': return 'Grand Final';
      case 'terceiro_lugar': return 'Disputa de 3º Lugar';
      case 'upper_r1': return 'Upper - Round 1';
      case 'lower_r1': return 'Lower R1 - Jogo da Vida';
      case 'lower_r2': return 'Lower R2 - Repescagem';
      default: return fase.toUpperCase();
    }
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={cn(
        'rounded-2xl border transition-all overflow-hidden shadow-lg',
        isGrandFinal
          ? 'border-amber-500/40 bg-gradient-to-br from-[#1C2635] via-[#111722] to-amber-950/20'
          : 'border-[#273244] bg-[#111722]/90 hover:border-[#FF087F]/40'
      )}
    >
      {/* Header do Card */}
      <div
        className={cn(
          'px-3.5 py-2 text-xs font-sport font-black uppercase tracking-wider flex items-center justify-between border-b',
          isGrandFinal
            ? 'bg-amber-500/15 border-amber-500/30 text-amber-400'
            : 'bg-[#1C2635] border-[#273244] text-[#9AA7B8]'
        )}
      >
        <span className="flex items-center gap-1.5 truncate">
          {isGrandFinal && <Trophy size={13} className="text-amber-400" />}
          {getFaseLabel(partida.fase_mata_mata)}
        </span>
        <span
          className={cn(
            'text-[10px] px-2 py-0.5 rounded-full font-bold',
            isFinalizada
              ? 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
              : isProntaParaJogar
              ? 'bg-[#A3FF12]/15 text-[#A3FF12] border border-[#A3FF12]/30'
              : 'bg-[#1C2635] text-[#9AA7B8]/60'
          )}
        >
          {isFinalizada ? 'Encerrada' : isProntaParaJogar ? 'Disponível' : 'Aguardando'}
        </span>
      </div>

      {/* Conteúdo: Times e Placar */}
      <div className="p-3 space-y-2">
        {/* TIME A */}
        <div
          className={cn(
            'flex items-center justify-between p-2 rounded-xl transition-colors',
            isFinalizada && vencedor === 'A'
              ? 'bg-emerald-500/10 border border-emerald-500/30'
              : 'bg-[#1C2635]/50 border border-transparent'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
              {partida.timeA_logo ? (
                <img src={partida.timeA_logo} alt={partida.timeA_nome || 'Time A'} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-xs text-[#A3FF12]">
                  {partida.timeA_nome ? partida.timeA_nome.substring(0, 2).toUpperCase() : '??'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <span
                className={cn(
                  'font-sport font-black uppercase text-xs sm:text-sm truncate',
                  !partida.timeA_nome
                    ? 'text-[#9AA7B8]/50 italic'
                    : isFinalizada && vencedor === 'A'
                    ? 'text-emerald-400'
                    : 'text-white'
                )}
              >
                {partida.timeA_nome || 'A definir'}
              </span>
              {isFinalizada && vencedor === 'A' && (
                <Crown size={12} className="text-amber-400 shrink-0 fill-amber-400" />
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 font-mono font-black text-base sm:text-lg">
            <span
              className={cn(
                isFinalizada ? (vencedor === 'A' ? 'text-emerald-400' : 'text-white') : 'text-[#9AA7B8]/40'
              )}
            >
              {partida.placar_timeA !== null ? partida.placar_timeA : '-'}
            </span>
            {temPenaltis && (
              <span className="text-[10px] text-amber-400 font-bold">({partida.placar_penaltis_timeA})</span>
            )}
          </div>
        </div>

        {/* TIME B */}
        <div
          className={cn(
            'flex items-center justify-between p-2 rounded-xl transition-colors',
            isFinalizada && vencedor === 'B'
              ? 'bg-emerald-500/10 border border-emerald-500/30'
              : 'bg-[#1C2635]/50 border border-transparent'
          )}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-full bg-[#111722] border border-[#273244] flex items-center justify-center shrink-0 overflow-hidden p-0.5">
              {partida.timeB_logo ? (
                <img src={partida.timeB_logo} alt={partida.timeB_nome || 'Time B'} className="w-full h-full object-contain" />
              ) : (
                <span className="font-sport font-black text-xs text-[#A3FF12]">
                  {partida.timeB_nome ? partida.timeB_nome.substring(0, 2).toUpperCase() : '??'}
                </span>
              )}
            </div>
            <div className="flex items-center gap-1.5 truncate">
              <span
                className={cn(
                  'font-sport font-black uppercase text-xs sm:text-sm truncate',
                  !partida.timeB_nome
                    ? 'text-[#9AA7B8]/50 italic'
                    : isFinalizada && vencedor === 'B'
                    ? 'text-emerald-400'
                    : 'text-white'
                )}
              >
                {partida.timeB_nome || 'A definir'}
              </span>
              {isFinalizada && vencedor === 'B' && (
                <Crown size={12} className="text-amber-400 shrink-0 fill-amber-400" />
              )}
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0 font-mono font-black text-base sm:text-lg">
            <span
              className={cn(
                isFinalizada ? (vencedor === 'B' ? 'text-emerald-400' : 'text-white') : 'text-[#9AA7B8]/40'
              )}
            >
              {partida.placar_timeB !== null ? partida.placar_timeB : '-'}
            </span>
            {temPenaltis && (
              <span className="text-[10px] text-amber-400 font-bold">({partida.placar_penaltis_timeB})</span>
            )}
          </div>
        </div>

        {/* Botão de Ação */}
        {isProntaParaJogar && (
          <div className="pt-1">
            <Button
              type="button"
              onClick={handleActionClick}
              className={cn(
                'w-full h-9 rounded-xl font-sport font-black uppercase text-xs tracking-wider transition-all flex items-center justify-center gap-1.5 shadow-md',
                isFinalizada
                  ? 'bg-[#1C2635] hover:bg-[#273244] text-[#9AA7B8] border border-[#273244]'
                  : 'bg-gradient-to-r from-[#FF087F] to-[#E0066F] hover:opacity-95 text-white shadow-[#FF087F]/20'
              )}
            >
              {isFinalizada ? (
                <>
                  <CheckCircle2 size={13} className="text-emerald-400" /> Ver Súmula Oficial
                </>
              ) : (
                <>
                  <Play size={13} className="fill-current" /> Jogar Partida
                </>
              )}
            </Button>
          </div>
        )}
      </div>
    </motion.div>
  );
};

// Componente Principal do Bracket
export function BracketView({ campeonatoId }: { campeonatoId: number }) {
  const { data, isLoading, error } = useQuery<BracketData>({
    queryKey: ['campeonato', campeonatoId, 'bracket-view'],
    queryFn: async () => {
      const res = await api.get(`/campeonatos/${campeonatoId}/mata-mata/bracket`);
      return res.data;
    },
    enabled: !!campeonatoId,
  });

  if (isLoading) {
    return (
      <div className="flex flex-col items-center justify-center p-16 gap-3">
        <Loader2 className="h-8 w-8 animate-spin text-[#FF087F]" />
        <span className="text-xs font-sport uppercase text-[#9AA7B8]">
          Carregando chaveamento do mata-mata...
        </span>
      </div>
    );
  }

  if (error || !data || !data.bracket) {
    return (
      <div className="flex flex-col items-center justify-center p-12 rounded-3xl border border-dashed border-red-500/20 bg-red-500/5 text-center">
        <AlertTriangle className="h-10 w-10 mb-3 text-red-400/60" />
        <h4 className="font-sport font-black uppercase text-base text-white">Chaveamento não encontrado</h4>
        <p className="text-xs text-[#9AA7B8] mt-1">Conclua a fase de grupos para gerar as chaves do mata-mata.</p>
      </div>
    );
  }

  const { bracket, campeonato } = data;
  const hasUpperBracket = bracket.upper && Object.keys(bracket.upper).length > 0;
  const hasLowerBracket = bracket.lower && Object.keys(bracket.lower).length > 0;

  if (!hasUpperBracket && !hasLowerBracket && !bracket.grand_final && !bracket.terceiro_lugar) {
    return (
      <div className="flex flex-col items-center justify-center p-12 rounded-3xl border border-dashed border-[#273244] bg-[#111722]/40 text-center">
        <Swords className="h-12 w-12 mb-3 text-[#A3FF12]/40" />
        <h4 className="font-sport font-black uppercase text-base text-white">Mata-Mata Ainda Não Iniciado</h4>
        <p className="text-xs text-[#9AA7B8] mt-1">Finalize a fase de grupos para gerar automaticamente os confrontos decisivos.</p>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Cabeçalho do Chaveamento */}
      <div className="flex items-center justify-between pb-3 border-b border-[#273244]">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-[#FF087F] to-[#E0066F] flex items-center justify-center shadow-lg shadow-[#FF087F]/20 text-white">
            <GitBranch size={20} />
          </div>
          <div>
            <h2 className="text-lg font-sport font-black uppercase tracking-wider text-white">
              Chaveamento Mata-Mata
            </h2>
            <p className="text-xs text-[#9AA7B8]">
              {campeonato.tem_repescagem ? 'Mata-Mata com Repescagem (Double Elimination)' : 'Eliminatória Simples (Mata-Mata)'}
            </p>
          </div>
        </div>
      </div>

      {/* CHAVE PRINCIPAL (UPPER BRACKET) */}
      {hasUpperBracket && (
        <div className="space-y-6">
          {/* Quartas de Final */}
          {bracket.upper.quartas && bracket.upper.quartas.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-sport font-black uppercase tracking-wider text-[#A3FF12]">
                  Quartas de Final
                </span>
                <div className="h-px flex-1 bg-[#273244]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-3">
                {bracket.upper.quartas.map((partida) => (
                  <PartidaCard key={partida.id} partida={partida} campeonatoId={campeonatoId} />
                ))}
              </div>
            </div>
          )}

          {/* Semifinais */}
          {bracket.upper.semifinal && bracket.upper.semifinal.length > 0 && (
            <div className="space-y-3">
              <div className="flex items-center gap-2">
                <span className="text-xs font-sport font-black uppercase tracking-wider text-[#A3FF12]">
                  Semifinais
                </span>
                <div className="h-px flex-1 bg-[#273244]" />
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {bracket.upper.semifinal.map((partida) => (
                  <PartidaCard key={partida.id} partida={partida} campeonatoId={campeonatoId} />
                ))}
              </div>
            </div>
          )}

          {/* Final sem repescagem */}
          {bracket.upper.final && bracket.upper.final.length > 0 && (
            <div className="space-y-3 pt-2">
              <div className="flex items-center gap-2">
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
                <span className="text-xs font-sport font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 px-2">
                  <Trophy size={14} /> Grande Final
                </span>
                <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
              </div>
              <div className="max-w-md mx-auto">
                {bracket.upper.final.map((partida) => (
                  <PartidaCard key={partida.id} partida={partida} campeonatoId={campeonatoId} isGrandFinal />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* LOWER BRACKET (SE HOUVER REPESCAGEM) */}
      {hasLowerBracket && (
        <div className="space-y-6 pt-4 border-t border-[#273244]">
          <div className="flex items-center gap-2">
            <span className="text-xs font-sport font-black uppercase tracking-wider text-amber-400">
              Chave de Repescagem (Lower Bracket)
            </span>
            <div className="h-px flex-1 bg-[#273244]" />
          </div>

          {bracket.lower.lower_r1 && bracket.lower.lower_r1.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-red-400 font-sport font-bold uppercase">Lower R1 — Jogo da Vida</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {bracket.lower.lower_r1.map((partida) => (
                  <PartidaCard key={partida.id} partida={partida} campeonatoId={campeonatoId} />
                ))}
              </div>
            </div>
          )}

          {bracket.lower.lower_r2 && bracket.lower.lower_r2.length > 0 && (
            <div className="space-y-2">
              <p className="text-xs text-amber-400 font-sport font-bold uppercase">Lower R2 — Repescagem</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 max-w-2xl mx-auto">
                {bracket.lower.lower_r2.map((partida) => (
                  <PartidaCard key={partida.id} partida={partida} campeonatoId={campeonatoId} />
                ))}
              </div>
            </div>
          )}
        </div>
      )}

      {/* GRAND FINAL */}
      {bracket.grand_final && (
        <div className="space-y-3 pt-4 border-t border-[#273244]">
          <div className="flex items-center gap-2">
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
            <span className="text-xs font-sport font-black uppercase tracking-wider text-amber-400 flex items-center gap-1.5 px-2">
              <Trophy size={16} /> Grand Final
            </span>
            <div className="h-px flex-1 bg-gradient-to-r from-transparent via-amber-500/40 to-transparent" />
          </div>
          <div className="max-w-md mx-auto">
            <PartidaCard partida={bracket.grand_final} campeonatoId={campeonatoId} isGrandFinal />
          </div>
        </div>
      )}

      {/* DISPUTA DE 3º LUGAR */}
      {bracket.terceiro_lugar && (
        <div className="space-y-3 pt-2">
          <div className="flex items-center gap-2">
            <span className="text-xs font-sport font-black uppercase tracking-wider text-amber-600 flex items-center gap-1.5">
              <Medal size={14} /> Disputa de 3º Lugar
            </span>
            <div className="h-px flex-1 bg-[#273244]" />
          </div>
          <div className="max-w-md mx-auto">
            <PartidaCard partida={bracket.terceiro_lugar} campeonatoId={campeonatoId} />
          </div>
        </div>
      )}
    </div>
  );
}
