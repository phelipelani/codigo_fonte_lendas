import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { 
  Trophy, Crown, Zap, Flame, ArrowRight, User, Shield, Medal, Sparkles
} from 'lucide-react';
import { Link } from 'react-router-dom';

export interface RachaHighlightsData {
  artilheiro: {
    id: number;
    nome: string;
    foto_url: string | null;
    gols: number;
    jogos?: number;
  } | null;
  mvp: {
    id: number;
    nome: string;
    foto_url: string | null;
    total_mvps: number;
  } | null;
  garcom: {
    id: number;
    nome: string;
    foto_url: string | null;
    assistencias: number;
    jogos?: number;
  } | null;
}

export interface UltimoCampeonatoData {
  id: number;
  nome: string;
  formato: string;
  time_campeao: {
    id: number;
    nome: string;
    escudo: string | null;
  } | null;
  artilheiro: {
    id: number;
    nome: string;
    foto_url: string | null;
    gols: number;
  } | null;
  mvp: {
    id: number;
    nome: string;
    foto_url: string | null;
    total: string | number;
  } | null;
}

interface RachaHighlightsHeroProps {
  destaques?: RachaHighlightsData | null;
  ultimoCampeonato?: UltimoCampeonatoData | null;
}

export const RachaHighlightsHero: React.FC<RachaHighlightsHeroProps> = ({
  destaques,
  ultimoCampeonato,
}) => {
  const [artilheiroImgError, setArtilheiroImgError] = useState(false);
  const [mvpImgError, setMvpImgError] = useState(false);
  const [garcomImgError, setGarcomImgError] = useState(false);
  const [escudoError, setEscudoError] = useState(false);

  const artilheiro = destaques?.artilheiro;
  const mvp = destaques?.mvp;
  const garcom = destaques?.garcom;

  const temEstatisticas = Boolean(artilheiro || mvp || garcom);

  return (
    <motion.section
      initial={{ opacity: 0, y: 15 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.35 }}
      className="relative overflow-hidden rounded-2xl border border-brandBorder bg-gradient-to-br from-[#111722] via-[#1C2635] to-[#111722] p-5 sm:p-6 shadow-xl"
    >
      {/* Luz neon decorativa de fundo */}
      <div className="absolute -top-16 -right-10 w-96 h-48 bg-[#FF087F]/10 rounded-full blur-3xl pointer-events-none" />
      <div className="absolute -bottom-10 -left-10 w-72 h-36 bg-[#A3FF12]/10 rounded-full blur-3xl pointer-events-none" />

      {/* ── CABEÇALHO DO PAINEL DESTAQUES DO RACHA ──────────────────────────── */}
      <div className="relative z-10 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-5 border-b border-brandBorder/60">
        <div>
          <div className="flex items-center gap-2 mb-1.5">
            <span className="flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-[#FF087F]/15 border border-[#FF087F]/30 text-[10px] font-sport font-black uppercase tracking-wider text-[#FF087F]">
              <Flame size={12} className="text-[#FF087F] animate-pulse" />
              Destaques do Racha
            </span>
            <span className="text-[11px] text-brandMuted font-sans font-medium uppercase tracking-wider">
              Estatísticas Gerais
            </span>
          </div>
          <h2 className="font-sport text-2xl sm:text-3xl font-black uppercase tracking-wide text-textPrimary leading-tight">
            Lendas em Ação
          </h2>
          <p className="font-sans text-xs sm:text-sm text-brandMuted mt-0.5">
            Líderes históricos de gols, premiações de MVP e assistências do racha.
          </p>
        </div>

        <Link
          to="/analytics"
          className="self-start sm:self-auto flex items-center gap-1.5 rounded-xl border border-brandBorder bg-[#080B12]/80 px-3.5 py-2 text-xs font-sport font-bold uppercase tracking-wider text-textPrimary hover:border-[#A3FF12]/50 hover:text-[#A3FF12] transition-colors"
        >
          <span>Rankings Completos</span>
          <ArrowRight size={14} />
        </Link>
      </div>

      {/* ── 3 DESTAQUES GERAIS DO RACHA ───────────────────────────────────────── */}
      {!temEstatisticas ? (
        <div className="py-8 text-center text-brandMuted">
          <Sparkles size={28} className="mx-auto text-brandMuted mb-2 opacity-60" />
          <p className="text-xs sm:text-sm font-sans">
            Nenhuma estatística geral registrada até o momento no racha.
          </p>
        </div>
      ) : (
        <div className="relative z-10 grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
          {/* 1. ARTILHARIA GERAL */}
          <div className="group relative overflow-hidden rounded-xl border border-[#FF087F]/30 bg-[#080B12]/70 p-4 transition-all hover:border-[#FF087F]/60 hover:bg-[#080B12]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF087F]/15 border border-[#FF087F]/30 text-[#FF087F]">
                  <Trophy size={14} />
                </div>
                <span className="text-[10px] font-sport font-black uppercase tracking-wider text-[#FF087F]">
                  Artilheiro Geral
                </span>
              </div>
              <span className="text-[10px] font-sans text-brandMuted">Racha</span>
            </div>

            {artilheiro ? (
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  {artilheiro.foto_url && !artilheiroImgError ? (
                    <img
                      src={artilheiro.foto_url}
                      alt={artilheiro.nome}
                      onError={() => setArtilheiroImgError(true)}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-[#FF087F] bg-[#1C2635]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#1C2635] ring-2 ring-[#FF087F] flex items-center justify-center text-white font-sport font-black">
                      {artilheiro.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-sans font-bold text-sm text-textPrimary truncate">
                    {artilheiro.nome}
                  </p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-sport text-2xl font-black text-[#FF087F] tracking-tight">
                      {artilheiro.gols}
                    </span>
                    <span className="text-[11px] font-sport font-bold uppercase text-brandMuted">
                      Gols {artilheiro.jogos ? `(${artilheiro.jogos} j)` : ''}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-brandMuted italic py-2">Sem artilheiro registrado</p>
            )}

            <div className="mt-3 pt-2.5 border-t border-brandBorder/40">
              <Link
                to="/analytics?tab=artilharia"
                className="flex items-center justify-between text-[11px] font-sport font-bold uppercase text-brandMuted group-hover:text-[#FF087F] transition-colors"
              >
                <span>Ver Ranking de Artilharia</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          {/* 2. RANKING DE MVPS */}
          <div className="group relative overflow-hidden rounded-xl border border-[#F59E0B]/30 bg-[#080B12]/70 p-4 transition-all hover:border-[#F59E0B]/60 hover:bg-[#080B12]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#F59E0B]/15 border border-[#F59E0B]/30 text-[#F59E0B]">
                  <Crown size={14} />
                </div>
                <span className="text-[10px] font-sport font-black uppercase tracking-wider text-[#F59E0B]">
                  Líder de MVPs
                </span>
              </div>
              <span className="text-[10px] font-sans text-brandMuted">Racha</span>
            </div>

            {mvp ? (
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  {mvp.foto_url && !mvpImgError ? (
                    <img
                      src={mvp.foto_url}
                      alt={mvp.nome}
                      onError={() => setMvpImgError(true)}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-[#F59E0B] bg-[#1C2635]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#1C2635] ring-2 ring-[#F59E0B] flex items-center justify-center text-white font-sport font-black">
                      {mvp.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                  <div className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#F59E0B] flex items-center justify-center text-black">
                    <Crown size={10} fill="currentColor" />
                  </div>
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-sans font-bold text-sm text-textPrimary truncate">
                    {mvp.nome}
                  </p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-sport text-2xl font-black text-[#F59E0B] tracking-tight">
                      {mvp.total_mvps}
                    </span>
                    <span className="text-[11px] font-sport font-bold uppercase text-brandMuted">
                      Prêmios MVP
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-brandMuted italic py-2">Sem MVP registrado</p>
            )}

            <div className="mt-3 pt-2.5 border-t border-brandBorder/40">
              <Link
                to="/halldafama"
                className="flex items-center justify-between text-[11px] font-sport font-bold uppercase text-brandMuted group-hover:text-[#F59E0B] transition-colors"
              >
                <span>Ver Galeria de MVPs</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>

          {/* 3. GARÇONS (ASSISTÊNCIAS) */}
          <div className="group relative overflow-hidden rounded-xl border border-[#A3FF12]/30 bg-[#080B12]/70 p-4 transition-all hover:border-[#A3FF12]/60 hover:bg-[#080B12]">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#A3FF12]/15 border border-[#A3FF12]/30 text-[#A3FF12]">
                  <Zap size={14} />
                </div>
                <span className="text-[10px] font-sport font-black uppercase tracking-wider text-[#A3FF12]">
                  Garçom Geral
                </span>
              </div>
              <span className="text-[10px] font-sans text-brandMuted">Racha</span>
            </div>

            {garcom ? (
              <div className="flex items-center gap-3.5">
                <div className="relative shrink-0">
                  {garcom.foto_url && !garcomImgError ? (
                    <img
                      src={garcom.foto_url}
                      alt={garcom.nome}
                      onError={() => setGarcomImgError(true)}
                      className="w-12 h-12 rounded-full object-cover ring-2 ring-[#A3FF12] bg-[#1C2635]"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-full bg-[#1C2635] ring-2 ring-[#A3FF12] flex items-center justify-center text-white font-sport font-black">
                      {garcom.nome.slice(0, 2).toUpperCase()}
                    </div>
                  )}
                </div>

                <div className="min-w-0 flex-1">
                  <p className="font-sans font-bold text-sm text-textPrimary truncate">
                    {garcom.nome}
                  </p>
                  <div className="flex items-baseline gap-1.5 mt-0.5">
                    <span className="font-sport text-2xl font-black text-[#A3FF12] tracking-tight">
                      {garcom.assistencias}
                    </span>
                    <span className="text-[11px] font-sport font-bold uppercase text-brandMuted">
                      Assistências {garcom.jogos ? `(${garcom.jogos} j)` : ''}
                    </span>
                  </div>
                </div>
              </div>
            ) : (
              <p className="text-xs text-brandMuted italic py-2">Sem assistências registradas</p>
            )}

            <div className="mt-3 pt-2.5 border-t border-brandBorder/40">
              <Link
                to="/analytics?tab=garcons"
                className="flex items-center justify-between text-[11px] font-sport font-bold uppercase text-brandMuted group-hover:text-[#A3FF12] transition-colors"
              >
                <span>Ver Ranking de Garçons</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* ── FAIXA DE MEMÓRIA HISTÓRICA DO ÚLTIMO CAMPEONATO ─────────────────── */}
      {ultimoCampeonato && (
        <div className="relative z-10 mt-5 pt-4 border-t border-brandBorder/60">
          <div className="rounded-xl border border-brandBorder/80 bg-[#080B12]/85 p-3.5 sm:p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
            {/* Esquerda: Identificador e Nome do Campeonato */}
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#FF087F]/15 border border-[#FF087F]/30 text-[#FF087F] shrink-0">
                <Medal size={18} />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <span className="text-[10px] font-sport font-black uppercase tracking-wider text-[#FF087F]">
                    Último Campeonato
                  </span>
                  <span className="text-[10px] font-sans uppercase text-brandMuted">
                    {ultimoCampeonato.formato}
                  </span>
                </div>
                <h4 className="font-sport text-base sm:text-lg font-black uppercase text-white truncate">
                  {ultimoCampeonato.nome}
                </h4>
              </div>
            </div>

            {/* Centro / Direita: Campeão + Artilheiro + MVP */}
            <div className="flex flex-wrap items-center gap-3 sm:gap-6 text-xs">
              {/* Campeão */}
              {ultimoCampeonato.time_campeao && (
                <div className="flex items-center gap-2 bg-[#111722] px-2.5 py-1.5 rounded-lg border border-brandBorder">
                  {ultimoCampeonato.time_campeao.escudo && !escudoError ? (
                    <img
                      src={ultimoCampeonato.time_campeao.escudo}
                      alt={ultimoCampeonato.time_campeao.nome}
                      onError={() => setEscudoError(true)}
                      className="w-6 h-6 rounded-full object-contain shrink-0"
                    />
                  ) : (
                    <Shield size={16} className="text-[#A3FF12]" />
                  )}
                  <div>
                    <span className="text-[9px] font-sport uppercase text-brandMuted block">Campeão</span>
                    <span className="font-sport font-black uppercase text-white truncate max-w-[130px] block">
                      {ultimoCampeonato.time_campeao.nome}
                    </span>
                  </div>
                </div>
              )}

              {/* Artilheiro da Edição */}
              {ultimoCampeonato.artilheiro && (
                <div className="flex items-center gap-1.5">
                  <Trophy size={14} className="text-[#FF087F]" />
                  <div>
                    <span className="text-[9px] font-sport uppercase text-brandMuted block">Artilheiro</span>
                    <span className="font-sans font-bold text-white">
                      {ultimoCampeonato.artilheiro.nome} ({ultimoCampeonato.artilheiro.gols} gols)
                    </span>
                  </div>
                </div>
              )}

              {/* MVP da Edição */}
              {ultimoCampeonato.mvp && (
                <div className="flex items-center gap-1.5">
                  <Crown size={14} className="text-[#F59E0B]" />
                  <div>
                    <span className="text-[9px] font-sport uppercase text-brandMuted block">MVP</span>
                    <span className="font-sans font-bold text-white">
                      {ultimoCampeonato.mvp.nome}
                    </span>
                  </div>
                </div>
              )}

              {/* Link para o Campeonato */}
              <Link
                to={`/campeonatos/${ultimoCampeonato.id}`}
                className="ml-auto inline-flex items-center gap-1 text-[11px] font-sport font-bold uppercase text-[#A3FF12] hover:underline"
              >
                <span>Ver Edição</span>
                <ArrowRight size={12} />
              </Link>
            </div>
          </div>
        </div>
      )}
    </motion.section>
  );
};
