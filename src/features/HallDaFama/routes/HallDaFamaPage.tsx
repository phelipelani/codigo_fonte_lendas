// Arquivo: src/features/HallDaFama/routes/HallDaFamaPage.tsx
// Harmonização Visual do Hall da Fama — Alinhamento ao Design System Oficial sem perder a identidade de Panteão
import React, { useState, useRef, memo, useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import { motion, useScroll, useTransform, AnimatePresence } from 'framer-motion';
import { Link } from 'react-router-dom';
import api from '@/api';
import {
  Trophy, Star, Crown, Shield, Flame, TrendingUp,
  Target, Goal, Users, Zap, Award, Activity, Swords, Heart,
  Medal, Sparkles, Hand, ChevronRight, ArrowDown
} from 'lucide-react';
import { cn } from '@/lib/utils';
import icHallDaFama from '@/assets/icones/halldafama.webp';

// ─── PALETA PANTEÃO HARMONIZADA AO DESIGN SYSTEM OFICIAL ──────
// Dourado Panteão: #C89B3C / #E5B842 / #FFD700
// Rosa FutLendas:  #FF087F
// Verde-Limão:     #A3FF12
// Preto Profundo:  #080B12 (brandBlack)
// Grafite Azulado: #111722 (surface)
// Superfície Elev: #1C2635 (surfaceElevated)
// Bordas:          #273244 (brandBorder)
// Texto Principal: #F4F6FA (brandText)
// Texto Muted:     #9AA7B8 (brandMuted)
// ──────────────────────────────────────────────────────────────

// Partículas douradas flutuantes suaves
const GoldParticles = memo(() => {
  const pts = useMemo(() => Array.from({ length: 24 }, (_, i) => ({
    id: i,
    x: 4 + (i * 4.3) % 92,
    y: 8 + (i * 7.1) % 84,
    size: 1.5 + (i % 3),
    dur: 8 + (i % 5) * 2,
    delay: (i * 0.7) % 7,
  })), []);

  return (
    <div className="fixed inset-0 pointer-events-none overflow-hidden select-none z-0">
      {pts.map((p) => (
        <motion.div
          key={p.id}
          className="absolute rounded-full"
          style={{
            left: `${p.x}%`,
            top: `${p.y}%`,
            width: p.size,
            height: p.size,
            background: '#C89B3C',
            boxShadow: '0 0 6px rgba(200, 155, 60, 0.6)',
          }}
          animate={{ y: [0, -50, 0], opacity: [0, 0.6, 0] }}
          transition={{ duration: p.dur, delay: p.delay, repeat: Infinity, ease: 'easeInOut' }}
        />
      ))}
    </div>
  );
});

// Divisor temático entre seções
const GoldDivider = memo(() => (
  <div className="flex items-center gap-4 my-12 sm:my-16">
    <div className="flex-1 h-px bg-gradient-to-r from-transparent via-[#273244] to-[#C89B3C]/40" />
    <div className="flex items-center gap-2 text-[#C89B3C]">
      <div className="w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />
      <Crown size={14} className="text-[#E5B842] drop-shadow-[0_0_8px_rgba(229,184,66,0.4)]" fill="currentColor" />
      <div className="w-1.5 h-1.5 rotate-45 bg-[#C89B3C]/60" />
    </div>
    <div className="flex-1 h-px bg-gradient-to-r from-[#C89B3C]/40 via-[#273244] to-transparent" />
  </div>
));

// Label de capítulo harmonizado com Barlow Condensed e Design System
interface ChapterLabelProps {
  num: string;
  title: string;
  subtitle?: string;
  badge?: string;
}

const ChapterLabel = memo(({ num, title, subtitle, badge }: ChapterLabelProps) => (
  <motion.div
    initial={{ opacity: 0, x: -30 }}
    whileInView={{ opacity: 1, x: 0 }}
    viewport={{ once: true, margin: '-40px' }}
    transition={{ duration: 0.5, ease: 'easeOut' }}
    className="flex items-start gap-4 sm:gap-5 mb-6 sm:mb-8"
  >
    {/* Número grande decorativo */}
    <div className="flex-shrink-0 flex flex-col items-center pt-0.5">
      <span className="text-[9px] font-sport font-black tracking-[0.3em] uppercase text-[#C89B3C]/75">Capítulo</span>
      <span
        className="font-sport text-5xl sm:text-6xl font-black leading-none select-none"
        style={{
          color: 'transparent',
          WebkitTextStroke: '1px rgba(200, 155, 60, 0.35)',
          fontVariantNumeric: 'tabular-nums',
        }}
      >
        {num}
      </span>
    </div>

    {/* Linha vertical */}
    <div className="w-0.5 self-stretch my-1 rounded-full bg-gradient-to-b from-[#C89B3C] via-[#C89B3C]/40 to-transparent" />

    {/* Textos */}
    <div className="flex-1 min-w-0 pt-0.5">
      <div className="flex flex-wrap items-center gap-2.5">
        <h2
          className="font-sport text-2xl sm:text-3xl md:text-4xl font-black uppercase leading-tight tracking-wide"
          style={{
            background: 'linear-gradient(180deg, #FFFFFF 15%, #F0E6D3 55%, #C89B3C 100%)',
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
          }}
        >
          {title}
        </h2>
        {badge && (
          <span className="text-[9px] sm:text-[10px] font-sport font-black uppercase tracking-wider px-2.5 py-0.5 rounded-full bg-[#1C2635] text-[#E5B842] border border-[#C89B3C]/30 shadow-sm">
            {badge}
          </span>
        )}
      </div>
      {subtitle && (
        <p className="font-sans text-xs sm:text-sm mt-1 font-medium text-[#9AA7B8] leading-relaxed">
          {subtitle}
        </p>
      )}
    </div>

    {/* Linha horizontal decorativa no desktop */}
    <div className="hidden lg:block flex-1 self-center h-px ml-4 bg-gradient-to-r from-[#C89B3C]/25 to-transparent" />
  </motion.div>
));

// Avatar harmonizado ao Design System
const Av = memo(({ foto, nome, size = 'md', ring = false, ringColor = '#C89B3C', className = '' }: any) => {
  const s: Record<string, string> = {
    xs: 'w-6 h-6 text-[8px]',
    sm: 'w-8 h-8 sm:w-9 sm:h-9 text-[10px]',
    md: 'w-11 h-11 sm:w-12 sm:h-12 text-xs sm:text-sm',
    lg: 'w-14 h-14 sm:w-16 sm:h-16 text-sm sm:text-base',
    xl: 'w-16 h-16 sm:w-20 sm:h-20 text-base sm:text-lg',
    hero: 'w-24 h-24 sm:w-32 sm:h-32 md:w-36 md:h-36 text-xl sm:text-2xl',
  };

  return (
    <div
      className={cn(
        'rounded-full overflow-hidden flex-shrink-0 flex items-center justify-center bg-[#080B12] border border-[#273244] shadow-inner transition-transform duration-200',
        s[size],
        className
      )}
      style={{
        outline: ring ? `2px solid ${ringColor}` : 'none',
        outlineOffset: ring ? '2px' : '0',
        boxShadow: ring ? `0 0 16px ${ringColor}35` : 'none',
      }}
    >
      {foto ? (
        <img src={foto} className="w-full h-full object-cover" alt={nome} />
      ) : (
        <span className="font-sport font-black tracking-wider text-[#E5B842]">
          {(nome || '??').substring(0, 2).toUpperCase()}
        </span>
      )}
    </div>
  );
});

// ─── GOAT HERO — PANTEÃO DAS LENDAS ───────────────────────────
const GoatHero = memo(({ goat }: any) => {
  const heroRef = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: heroRef, offset: ['start start', 'end start'] });
  const bgY = useTransform(scrollYProgress, [0, 1], ['0%', '30%']);
  const fgOpacity = useTransform(scrollYProgress, [0, 0.8], [1, 0]);

  if (!goat) return null;

  return (
    <div ref={heroRef} className="relative pt-6 sm:pt-8 md:pt-12 pb-12 sm:pb-16 lg:pb-20 overflow-hidden">
      {/* Fundo atmosférico */}
      <motion.div style={{ y: bgY }} className="absolute inset-0 pointer-events-none">
        {/* Base escura do FutLendas */}
        <div className="absolute inset-0 bg-[#080B12]" />
        {/* Gradiente sutil do panteão */}
        <div
          className="absolute inset-0 opacity-40"
          style={{
            background: 'radial-gradient(ellipse 80% 60% at 50% 25%, rgba(200, 155, 60, 0.16) 0%, rgba(17, 23, 34, 0.8) 60%, #080B12 100%)',
          }}
        />
        {/* Textura de linhas diagonais esportivas */}
        <div
          className="absolute inset-0 opacity-[0.035]"
          style={{
            backgroundImage: 'repeating-linear-gradient(135deg, #C89B3C 0px, #C89B3C 1px, transparent 1px, transparent 36px)',
          }}
        />
        {/* Foto do GOAT em destaque recortado */}
        {goat.foto_url && (
          <div className="absolute inset-0 flex justify-end lg:pr-10 xl:pr-16 pointer-events-none">
            <div className="relative w-full max-w-md lg:max-w-xl h-full flex items-end justify-center lg:justify-end">
              <img
                src={goat.foto_url}
                className="max-h-[70%] sm:max-h-[80%] lg:max-h-[92%] object-contain object-bottom select-none drop-shadow-[0_0_60px_rgba(200,155,60,0.22)] opacity-85 sm:opacity-90"
                alt={goat.nome}
              />
              {/* Fade inferior gradual */}
              <div
                className="absolute bottom-0 left-0 right-0 h-40"
                style={{ background: 'linear-gradient(0deg, #080B12 10%, transparent 100%)' }}
              />
            </div>
          </div>
        )}
        {/* Fades de borda */}
        <div className="absolute inset-0 bg-gradient-to-r from-[#080B12] via-transparent to-[#080B12] lg:via-[#080B12]/20" />
        <div className="absolute bottom-0 left-0 right-0 h-32 bg-gradient-to-t from-[#080B12] to-transparent" />
      </motion.div>

      {/* Conteúdo do hero */}
      <motion.div style={{ opacity: fgOpacity }} className="relative z-10 w-full container-main px-4 sm:px-6">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 items-center">

          {/* Lado esquerdo: título e card G.O.A.T. */}
          <div className="lg:col-span-7 xl:col-span-8">
            {/* Label topo */}
            <motion.div
              initial={{ opacity: 0, y: -16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.2 }}
              className="flex items-center gap-2.5 sm:gap-3 mb-4 sm:mb-5"
            >
              <div className="h-px w-10 sm:w-14 bg-gradient-to-r from-transparent to-[#C89B3C]" />
              <span className="text-[10px] sm:text-[11px] font-sport font-black tracking-[0.35em] uppercase text-[#E5B842]">
                Panteão das Lendas · FutLendas
              </span>
              <div className="h-px w-6 bg-[#C89B3C]/40 hidden sm:block" />
            </motion.div>

            {/* Título principal em Barlow Condensed (font-sport) */}
            <motion.div
              initial={{ opacity: 0, y: 24 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.3, duration: 0.7 }}
              className="flex items-center gap-3 sm:gap-5 mb-3 sm:mb-4"
            >
              <img
                src={icHallDaFama}
                alt=""
                className="w-12 h-12 sm:w-16 sm:h-16 md:w-20 md:h-20 drop-shadow-[0_0_24px_rgba(200,155,60,0.35)] shrink-0 object-contain"
              />
              <h1
                className="font-sport font-black uppercase leading-[0.88] tracking-tight text-4xl sm:text-6xl md:text-7xl lg:text-8xl select-none"
                style={{
                  background: 'linear-gradient(175deg, #FFFFFF 0%, #F5E8D0 28%, #D4A338 68%, #8E6814 100%)',
                  WebkitBackgroundClip: 'text',
                  WebkitTextFillColor: 'transparent',
                }}
              >
                Hall da Fama
              </h1>
            </motion.div>

            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ delay: 0.5 }}
              className="font-sans text-xs sm:text-sm md:text-base text-[#9AA7B8] mb-6 sm:mb-8 font-medium max-w-xl"
            >
              Onde as lendas são imortalizadas para sempre. O registro definitivo dos recordes, glórias e dinastias do futebol.
            </motion.p>

            {/* Card G.O.A.T. Harmonizado */}
            <motion.div
              initial={{ opacity: 0, y: 30 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.6, duration: 0.6 }}
              className="max-w-xl"
            >
              {/* Tag da Coroa */}
              <div className="inline-flex items-center gap-2 px-3 py-1 mb-2.5 rounded-full bg-gradient-to-r from-[#C89B3C] via-[#E5B842] to-[#B38328] text-[#080B12] shadow-md">
                <Crown size={12} fill="currentColor" />
                <span className="text-[10px] font-sport font-black uppercase tracking-wider">
                  G.O.A.T — Greatest of All Time
                </span>
              </div>

              {/* Card Surface */}
              <Link to={`/jogadores/${goat.id}`}>
                <div className="relative rounded-2xl overflow-hidden bg-[#111722]/90 border border-[#C89B3C]/35 hover:border-[#C89B3C]/70 shadow-2xl backdrop-blur-md p-4 sm:p-5 transition-all duration-300 group hover:shadow-[0_0_30px_rgba(200,155,60,0.18)]">
                  {/* Glow de fundo */}
                  <div
                    className="absolute inset-0 opacity-15 pointer-events-none group-hover:opacity-25 transition-opacity"
                    style={{
                      background: 'radial-gradient(circle at 15% 20%, #C89B3C, transparent 50%)',
                    }}
                  />

                  <div className="relative z-10 flex items-center gap-3.5 sm:gap-5">
                    {/* Avatar com coroa */}
                    <div className="relative shrink-0">
                      <Av
                        foto={goat.foto_url}
                        nome={goat.nome}
                        size="lg"
                        ring
                        ringColor="#E5B842"
                      />
                      <div className="absolute -top-1.5 -right-1.5 w-6 h-6 sm:w-7 sm:h-7 rounded-full flex items-center justify-center bg-[#E5B842] text-[#080B12] shadow-[0_0_12px_rgba(229,184,66,0.6)]">
                        <Crown size={12} fill="currentColor" />
                      </div>
                    </div>

                    {/* Identificação */}
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="font-sport font-black text-xl sm:text-2xl md:text-3xl text-[#F4F6FA] uppercase tracking-wide truncate group-hover:text-[#FF087F] transition-colors">
                          {goat.nome}
                        </h3>
                        <span className="text-xs font-sport uppercase tracking-wider font-bold text-[#E5B842] group-hover:translate-x-0.5 transition-transform hidden sm:inline-flex items-center gap-0.5">
                          Ver Perfil <ChevronRight size={14} />
                        </span>
                      </div>
                      <p className="font-sport text-xs sm:text-sm font-bold text-[#E5B842] tracking-wider uppercase">
                        #1 All-Time · Score Lendário
                      </p>
                    </div>
                  </div>

                  {/* Grid de 5 Métricas — Totalmente Responsivo sem quebras caóticas */}
                  <div className="relative z-10 grid grid-cols-5 gap-1.5 sm:gap-2.5 mt-3.5 pt-3 border-t border-[#273244]/80">
                    {[
                      { v: goat.score_lendario, l: 'Score', c: '#E5B842' },
                      { v: goat.total_gols, l: 'Gols', c: '#A3FF12' },
                      { v: goat.total_assists, l: 'Assists', c: '#38BDF8' },
                      { v: goat.qtd_titulos, l: 'Títulos', c: '#C084FC' },
                      { v: goat.total_jogos, l: 'Jogos', c: '#F4F6FA' },
                    ].map((s) => (
                      <div
                        key={s.l}
                        className="py-1.5 px-1 rounded-xl text-center bg-[#080B12]/80 border border-[#273244] shadow-sm min-w-0"
                      >
                        <span
                          className="block font-sport font-black text-sm sm:text-lg md:text-xl leading-none truncate"
                          style={{ color: s.c }}
                        >
                          {s.v}
                        </span>
                        <span className="block font-sans text-[8px] sm:text-[9px] font-bold uppercase tracking-wider text-[#9AA7B8] truncate mt-0.5">
                          {s.l}
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Linha dourada inferior */}
                  <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-transparent via-[#E5B842] to-transparent" />
                </div>
              </Link>
            </motion.div>
          </div>

          {/* Lado direito: espaço para o cutout fotográfico no desktop */}
          <div className="hidden lg:block lg:col-span-5 xl:col-span-4 h-[380px]" />
        </div>
      </motion.div>

      {/* Indicador sutil de scroll */}
      <motion.div
        className="hidden md:flex absolute bottom-3 left-1/2 -translate-x-1/2 flex-col items-center gap-1 opacity-70 hover:opacity-100 transition-opacity cursor-pointer"
        animate={{ y: [0, 5, 0] }}
        transition={{ duration: 2.2, repeat: Infinity, ease: 'easeInOut' }}
        onClick={() => {
          const main = document.querySelector('main') || window;
          if (main.scrollBy) main.scrollBy({ top: 380, behavior: 'smooth' });
        }}
      >
        <span className="text-[9px] font-sport font-bold tracking-[0.3em] uppercase text-[#E5B842]/70">
          Explorar Panteão
        </span>
        <ArrowDown size={13} className="text-[#E5B842]" />
      </motion.div>
    </div>
  );
});

// ─── RANKING CARD (Linha por linha padronizada) ───────────────
interface LegendRowProps {
  item: any;
  rank: number;
  valueKey?: string;
  valueLabel?: string;
  accentColor?: string;
  delay?: number;
}

const LegendRow = memo(({
  item,
  rank,
  valueKey = 'total',
  valueLabel = '',
  accentColor = '#E5B842',
  delay = 0,
}: LegendRowProps) => {
  const medals = ['👑', '🥈', '🥉'];
  const isTop3 = rank <= 3;

  return (
    <Link to={item.id ? `/jogadores/${item.id}` : '#'}>
      <motion.div
        initial={{ opacity: 0, x: -12 }}
        whileInView={{ opacity: 1, x: 0 }}
        viewport={{ once: true }}
        transition={{ delay, duration: 0.3 }}
        className={cn(
          'group flex items-center gap-2.5 sm:gap-3 px-3 sm:px-3.5 py-2 sm:py-2.5 rounded-xl border border-transparent transition-all duration-200 cursor-pointer relative overflow-hidden',
          isTop3 ? 'bg-[#080B12]/60 hover:bg-[#1C2635] hover:border-[#273244]' : 'hover:bg-[#1C2635]/80'
        )}
      >
        {/* Barra lateral de topo */}
        {isTop3 && (
          <div
            className="absolute left-0 top-2 bottom-2 w-0.5 rounded-full"
            style={{ background: accentColor }}
          />
        )}

        {/* Colocação */}
        <span className="w-6 text-center flex-shrink-0 relative z-10 font-sport font-bold">
          {rank <= 3 ? (
            <span className="text-sm sm:text-base leading-none select-none">{medals[rank - 1]}</span>
          ) : (
            <span className="text-xs font-sport font-bold text-[#9AA7B8]">{rank}</span>
          )}
        </span>

        {/* Avatar */}
        <Av
          foto={item.foto_url || item.logo_url}
          nome={item.nome}
          size="sm"
          ring={isTop3}
          ringColor={accentColor}
          className="relative z-10"
        />

        {/* Nome */}
        <span className="flex-1 font-sans text-xs sm:text-sm font-bold text-[#F4F6FA] truncate relative z-10 group-hover:text-[#FF087F] transition-colors">
          {item.nome || 'Desconhecido'}
        </span>

        {/* Valor e Unidade */}
        <div className="text-right relative z-10 flex-shrink-0">
          <span
            className="font-sport text-sm sm:text-base font-black leading-none"
            style={{ color: isTop3 ? accentColor : '#F4F6FA' }}
          >
            {item[valueKey] ?? item.total}
          </span>
          {valueLabel && (
            <p className="font-sans text-[8px] sm:text-[9px] uppercase font-bold tracking-wider text-[#9AA7B8]">
              {valueLabel}
            </p>
          )}
        </div>
      </motion.div>
    </Link>
  );
});

// ─── BLOCO DE RANKING (RankBlock) ─────────────────────────────
interface RankBlockProps {
  title: string;
  icon: any;
  accentColor?: string;
  data: any[];
  valueKey?: string;
  valueLabel?: string;
  badge?: 'CAMPEONATO' | 'RACHÃO' | 'GERAL';
  delay?: number;
}

const RankBlock = memo(({
  title,
  icon: Icon,
  accentColor = '#E5B842',
  data,
  valueKey = 'total',
  valueLabel = '',
  badge = 'GERAL',
  delay = 0,
}: RankBlockProps) => {
  const badgeStyles = {
    CAMPEONATO: 'bg-amber-500/10 text-amber-400 border-amber-500/30',
    RACHÃO: 'bg-cyan-500/10 text-cyan-400 border-cyan-500/30',
    GERAL: 'bg-emerald-500/10 text-[#A3FF12] border-emerald-500/30',
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.4 }}
      className="rounded-2xl overflow-hidden bg-[#111722]/90 backdrop-blur-md border border-[#273244] hover:border-[#C89B3C]/40 transition-all duration-300 shadow-xl flex flex-col justify-between"
    >
      {/* Header do Card */}
      <div className="px-4 py-3 flex items-center justify-between border-b border-[#273244] bg-[#1C2635]/60">
        <div className="flex items-center gap-2 min-w-0">
          <div
            className="w-6 h-6 rounded-lg flex items-center justify-center shrink-0"
            style={{ background: `${accentColor}18` }}
          >
            <Icon size={14} style={{ color: accentColor }} />
          </div>
          <span className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F4F6FA] truncate">
            {title}
          </span>
        </div>

        {/* Badge Discreta de Origem */}
        <span
          className={cn(
            'text-[9px] font-sport font-black uppercase tracking-wider px-2 py-0.5 rounded-full border shrink-0',
            badgeStyles[badge]
          )}
        >
          {badge}
        </span>
      </div>

      {/* Lista de Linhas */}
      <div className="p-2 space-y-0.5 flex-1">
        {data && data.length > 0 ? (
          data.slice(0, 5).map((item: any, i: number) => (
            <LegendRow
              key={item.id || i}
              item={item}
              rank={i + 1}
              valueKey={valueKey}
              valueLabel={valueLabel}
              accentColor={accentColor}
              delay={delay + i * 0.03}
            />
          ))
        ) : (
          <div className="py-8 text-center text-xs font-sans text-[#9AA7B8]/60">
            Nenhum registro apurado
          </div>
        )}
      </div>

      {/* Borda inferior elegante */}
      <div
        className="h-0.5 w-full"
        style={{ background: `linear-gradient(90deg, ${accentColor}60, transparent)` }}
      />
    </motion.div>
  );
});

// ─── RECORDE EM DESTAQUE (RecordBadge) ────────────────────────
interface RecordBadgeProps {
  title: string;
  player: any;
  value?: any;
  label: string;
  icon: any;
  accentColor?: string;
  badge?: string;
  delay?: number;
}

const RecordBadge = memo(({
  title,
  player,
  value,
  label,
  icon: Icon,
  accentColor = '#E5B842',
  badge = 'PARTIDA',
  delay = 0,
}: RecordBadgeProps) => {
  if (!player) return null;

  return (
    <Link to={player.id ? `/jogadores/${player.id}` : '#'}>
      <motion.div
        initial={{ opacity: 0, y: 16 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true }}
        transition={{ delay, duration: 0.4 }}
        className="relative overflow-hidden rounded-2xl bg-[#111722]/90 border border-[#273244] hover:border-[#C89B3C]/50 transition-all duration-300 p-4 sm:p-5 shadow-xl group cursor-pointer"
      >
        {/* Glow corner */}
        <div
          className="absolute -top-8 -right-8 w-24 h-24 rounded-full opacity-10 group-hover:opacity-20 transition-opacity duration-300 pointer-events-none"
          style={{ background: `radial-gradient(circle, ${accentColor}, transparent 70%)` }}
        />

        <div className="relative z-10 flex items-center justify-between mb-3">
          <div className="flex items-center gap-2">
            <div
              className="w-7 h-7 rounded-lg flex items-center justify-center shrink-0"
              style={{ background: `${accentColor}18` }}
            >
              <Icon size={14} style={{ color: accentColor }} />
            </div>
            <span className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F4F6FA]">
              {title}
            </span>
          </div>
          {badge && (
            <span className="text-[9px] font-sport font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1C2635] text-[#9AA7B8] border border-[#273244]">
              {badge}
            </span>
          )}
        </div>

        <div className="relative z-10 flex items-center gap-3.5">
          <Av foto={player.foto_url} nome={player.nome} size="md" ring ringColor={accentColor} />
          <div className="flex-1 min-w-0">
            <p className="font-sans font-bold text-sm sm:text-base text-[#F4F6FA] truncate group-hover:text-[#FF087F] transition-colors">
              {player.nome}
            </p>
            {player.campeonato_nome && (
              <p className="font-sans text-[10px] text-[#9AA7B8] truncate mt-0.5">
                {player.campeonato_nome}
              </p>
            )}
          </div>
          <div className="text-right flex-shrink-0">
            <p className="font-sport text-2xl sm:text-3xl font-black leading-none" style={{ color: accentColor }}>
              {value ?? player.recorde}
            </p>
            <p className="font-sans text-[9px] uppercase font-bold tracking-wider text-[#9AA7B8] mt-0.5">
              {label}
            </p>
          </div>
        </div>

        <div
          className="absolute bottom-0 left-0 right-0 h-0.5"
          style={{ background: `linear-gradient(90deg, ${accentColor}70, transparent)` }}
        />
      </motion.div>
    </Link>
  );
});

// ─── DUPLA LENDÁRIA ───────────────────────────────────────────
const DuplaHero = memo(({ title, dupla, icon: Icon, accentColor = '#E5B842', label, delay = 0 }: any) => {
  if (!dupla) return null;
  const j1n = dupla.artilheiro_nome || dupla.jogador1_nome;
  const j1f = dupla.artilheiro_foto || dupla.jogador1_foto;
  const j2n = dupla.garcom_nome || dupla.jogador2_nome;
  const j2f = dupla.garcom_foto || dupla.jogador2_foto;

  return (
    <motion.div
      initial={{ opacity: 0, scale: 0.98 }}
      whileInView={{ opacity: 1, scale: 1 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl bg-[#111722]/90 border border-[#273244] hover:border-[#C89B3C]/40 transition-all duration-300 p-4 sm:p-5 shadow-xl flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <p className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F4F6FA]">
          {title}
        </p>
        <span className="text-[9px] font-sport font-black uppercase tracking-wider px-2 py-0.5 rounded-full bg-[#1C2635] text-[#9AA7B8] border border-[#273244]">
          PARCERIA
        </span>
      </div>

      <div className="relative z-10 flex items-center justify-between gap-2 sm:gap-3 my-2">
        {/* Jogador 1 */}
        <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
          <Av foto={j1f} nome={j1n} size="md" ring ringColor={accentColor} />
          <span className="font-sans text-xs font-bold text-[#F4F6FA] text-center truncate w-full max-w-[85px]">
            {j1n}
          </span>
        </div>

        {/* Indicador Central */}
        <div className="flex flex-col items-center gap-1 shrink-0 px-2">
          <div
            className="w-10 h-10 rounded-full flex items-center justify-center bg-[#080B12] border border-[#273244] shadow-inner"
          >
            <Icon size={16} style={{ color: accentColor }} />
          </div>
          <span className="font-sport text-2xl sm:text-3xl font-black leading-none" style={{ color: accentColor }}>
            {dupla.total}
          </span>
          <span className="font-sans text-[8px] sm:text-[9px] uppercase font-bold tracking-wider text-[#9AA7B8]">
            {label}
          </span>
        </div>

        {/* Jogador 2 */}
        <div className="flex flex-col items-center gap-1.5 flex-1 min-w-0">
          <Av foto={j2f} nome={j2n} size="md" ring ringColor={accentColor} />
          <span className="font-sans text-xs font-bold text-[#F4F6FA] text-center truncate w-full max-w-[85px]">
            {j2n}
          </span>
        </div>
      </div>

      <div
        className="h-0.5 w-full mt-3"
        style={{ background: `linear-gradient(90deg, transparent, ${accentColor}60, transparent)` }}
      />
    </motion.div>
  );
});

// ─── PARTIDA HISTÓRICA ────────────────────────────────────────
const PartidaCard = memo(({ title, partida, icon: Icon, accentColor = '#E5B842', value, label, delay = 0 }: any) => {
  if (!partida) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      whileInView={{ opacity: 1, y: 0 }}
      viewport={{ once: true }}
      transition={{ delay, duration: 0.4 }}
      className="relative overflow-hidden rounded-2xl bg-[#111722]/90 border border-[#273244] hover:border-[#C89B3C]/40 transition-all duration-300 p-4 sm:p-5 shadow-xl flex flex-col justify-between"
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-2">
          <Icon size={14} style={{ color: accentColor }} />
          <span className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F4F6FA]">
            {title}
          </span>
        </div>
        <div className="flex items-center gap-1 px-2.5 py-0.5 rounded-lg bg-[#1C2635] border border-[#273244]">
          <span className="font-sport text-base font-black" style={{ color: accentColor }}>
            {value}
          </span>
          <span className="font-sans text-[9px] uppercase font-bold text-[#9AA7B8]">{label}</span>
        </div>
      </div>

      {/* Confronto Central */}
      <div className="flex items-center justify-between gap-2 my-2">
        <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <Av foto={partida.timeA_logo} nome={partida.timeA_nome} size="md" />
          <span className="font-sans text-xs font-bold text-[#F4F6FA] text-center truncate w-full max-w-[80px]">
            {partida.timeA_nome}
          </span>
        </div>

        <div className="px-3.5 py-1.5 rounded-xl bg-[#080B12] border border-[#273244] text-center shrink-0">
          <span className="font-sport text-xl sm:text-2xl font-black tracking-widest text-[#F4F6FA]">
            {partida.placar_timeA ?? 0}
            <span className="mx-2 text-sm text-[#9AA7B8] font-sans">×</span>
            {partida.placar_timeB ?? 0}
          </span>
        </div>

        <div className="flex flex-col items-center gap-1 flex-1 min-w-0">
          <Av foto={partida.timeB_logo} nome={partida.timeB_nome} size="md" />
          <span className="font-sans text-xs font-bold text-[#F4F6FA] text-center truncate w-full max-w-[80px]">
            {partida.timeB_nome}
          </span>
        </div>
      </div>

      {partida.campeonato_nome && (
        <p className="font-sans text-center text-[10px] text-[#9AA7B8] mt-2 truncate">
          {partida.campeonato_nome}
        </p>
      )}

      <div
        className="h-0.5 w-full mt-2"
        style={{ background: `linear-gradient(90deg, transparent, ${accentColor}50, transparent)` }}
      />
    </motion.div>
  );
});

// ─── ESTATÍSTICAS GERAIS (StatPillar) ─────────────────────────
interface StatPillarProps {
  value: any;
  label: string;
  color: string;
  icon: any;
  delay?: number;
}

const StatPillar = memo(({ value, label, color, icon: Icon, delay = 0 }: StatPillarProps) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true }}
    transition={{ delay, duration: 0.35 }}
    className="relative flex flex-col items-center justify-center py-4 sm:py-5 px-2.5 rounded-2xl overflow-hidden bg-[#111722]/90 border border-[#273244] hover:border-[#C89B3C]/40 hover:bg-[#161F2E] transition-all duration-300 shadow-lg group"
  >
    <div
      className="absolute bottom-0 left-0 right-0 h-0.5"
      style={{ background: `linear-gradient(90deg, transparent, ${color}, transparent)` }}
    />
    <div className="w-8 h-8 rounded-full mb-2 flex items-center justify-center bg-[#080B12]/70 border border-white/5">
      <Icon size={14} style={{ color }} />
    </div>
    <span className="font-sport text-2xl sm:text-3xl md:text-4xl font-black mb-0.5 leading-none tracking-tight" style={{ color }}>
      {value ?? 0}
    </span>
    <span className="font-sans text-[10px] sm:text-[11px] font-bold uppercase tracking-wider text-[#9AA7B8] text-center truncate w-full">
      {label}
    </span>
  </motion.div>
));

// =============================================================================
// PÁGINA PRINCIPAL DO HALL DA FAMA
// =============================================================================
export function HallDaFamaPage() {
  const [filtroPremios, setFiltroPremios] = useState<'todos' | 'camp' | 'rachao'>('todos');

  const { data, isLoading, isError } = useQuery({
    queryKey: ['hall-da-fama'],
    queryFn: async () => (await api.get('/stats/hall-da-fama')).data,
    staleTime: 1000 * 60 * 5, // 5 minutos de cache
  });

  if (isLoading) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#080B12]">
        <motion.div
          animate={{ rotate: 360 }}
          transition={{ duration: 2.5, repeat: Infinity, ease: 'linear' }}
          className="p-4 rounded-full bg-[#111722] border border-[#C89B3C]/30 shadow-[0_0_24px_rgba(200,155,60,0.2)]"
        >
          <Crown size={36} className="text-[#E5B842]" />
        </motion.div>
        <p className="font-sport uppercase font-bold tracking-widest text-[#E5B842] text-sm">
          Acessando o Panteão das Lendas...
        </p>
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="min-h-screen flex flex-col items-center justify-center gap-4 bg-[#080B12] p-6 text-center">
        <Trophy size={56} className="text-[#C89B3C]/40" />
        <h2 className="font-sport text-xl font-bold uppercase text-[#F4F6FA]">
          Erro ao carregar o Panteão das Lendas
        </h2>
        <p className="font-sans text-xs sm:text-sm text-[#9AA7B8] max-w-sm">
          Não foi possível conectar ao banco histórico. Tente recarregar a página.
        </p>
      </div>
    );
  }

  const {
    goat,
    rankings,
    premios,
    goleiros,
    muralhas,
    recordesPartida,
    eficiencia,
    partidasHistoricas,
    times,
    duplas,
    estatisticasGerais,
  } = data;

  // Definição dos 12 cards oficiais de premiações com categorias
  const catalogPremios = [
    {
      id: 'mvpCamp',
      title: '🏆 MVP do Campeonato',
      icon: Star,
      accentColor: '#F59E0B',
      data: premios?.mvpCampeonato,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'craqueSemana',
      title: '⭐ Craque da Semana',
      icon: Sparkles,
      accentColor: '#E5B842',
      data: premios?.mvpSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
    {
      id: 'chuteirasOuro',
      title: '👟 Chuteiras de Ouro',
      icon: Award,
      accentColor: '#FB923C',
      data: premios?.chuteirasOuro,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'luvasOuro',
      title: '🧤 Luvas de Ouro',
      icon: Hand,
      accentColor: '#38BDF8',
      data: premios?.luvasOuro,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'artilheiroSemana',
      title: '🎯 Artilheiro da Semana',
      icon: Target,
      accentColor: '#A3FF12',
      data: premios?.artilheiroSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
    {
      id: 'garcomSemana',
      title: '🅰️ Garçom da Semana',
      icon: Target,
      accentColor: '#60A5FA',
      data: premios?.garcomSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
    {
      id: 'goleiroCamp',
      title: '🧤 Melhor Goleiro (Camp)',
      icon: Shield,
      accentColor: '#2DD4BF',
      data: premios?.melhorGoleiroCamp,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'zagueiroCamp',
      title: '🛡️ Melhor Zagueiro (Camp)',
      icon: Shield,
      accentColor: '#C084FC',
      data: premios?.melhorZagueiroCamp,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'goleiroSemana',
      title: '🧤 Goleiro da Semana',
      icon: Shield,
      accentColor: '#34D399',
      data: premios?.melhorGoleiroSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
    {
      id: 'zagueiroSemana',
      title: '🛡️ Zagueiro da Semana',
      icon: Shield,
      accentColor: '#818CF8',
      data: premios?.melhorZagueiroSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
    {
      id: 'peDeRatoCamp',
      title: '🐀 Pé de Rato (Camp)',
      icon: Medal,
      accentColor: '#F87171',
      data: premios?.peDeRatoCampeonato,
      badge: 'CAMPEONATO' as const,
      origem: 'camp' as const,
    },
    {
      id: 'peDeRatoSemana',
      title: '🦶 Pé de Rato (Semanal)',
      icon: Medal,
      accentColor: '#FB7185',
      data: premios?.peDeRatoSemanal,
      badge: 'RACHÃO' as const,
      origem: 'rachao' as const,
    },
  ];

  const premiosFiltrados = catalogPremios.filter((p) => {
    if (filtroPremios === 'todos') return true;
    return p.origem === filtroPremios;
  });

  return (
    <div className="relative bg-[#080B12] min-h-screen text-[#F4F6FA] overflow-x-hidden">
      {/* Partículas douradas suspensas */}
      <GoldParticles />

      {/* ══ HERO — PANTEÃO DAS LENDAS ══════════════════════════ */}
      <GoatHero goat={goat} />

      {/* ══ CONTEÚDO EDITORIAL EM CAPÍTULOS ════════════════════ */}
      <div className="relative z-10 bg-gradient-to-b from-[#080B12] via-[#0B101A] to-[#080B12]">
        <div className="container-main px-4 sm:px-6 pb-28 sm:pb-32 space-y-0">

          {/* ── CAP 01: Números da Eternidade ── */}
          {estatisticasGerais && (
            <section className="pt-8 sm:pt-12">
              <ChapterLabel
                num="01"
                title="Números da Eternidade"
                subtitle="A história acumulada em indicadores oficiais consolidados"
                badge="LEGADO GERAL"
              />
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4">
                {[
                  { v: estatisticasGerais.total_partidas, l: 'Partidas', c: '#38BDF8', icon: Activity },
                  { v: estatisticasGerais.total_gols, l: 'Gols', c: '#A3FF12', icon: Goal },
                  { v: estatisticasGerais.media_gols, l: 'Média/Jogo', c: '#E5B842', icon: TrendingUp },
                  { v: estatisticasGerais.total_jogadores, l: 'Jogadores', c: '#FF087F', icon: Users },
                  { v: estatisticasGerais.total_campeonatos, l: 'Campeonatos', c: '#F59E0B', icon: Trophy },
                  { v: estatisticasGerais.total_times, l: 'Times', c: '#60A5FA', icon: Shield },
                ].map((s, i) => (
                  <StatPillar
                    key={s.l}
                    value={s.v}
                    label={s.l}
                    color={s.c}
                    icon={s.icon}
                    delay={i * 0.05}
                  />
                ))}
              </div>
            </section>
          )}

          <GoldDivider />

          {/* ── CAP 02: Recordes de Partida ── */}
          <section>
            <ChapterLabel
              num="02"
              title="Recordes de Partida"
              subtitle="Maiores feitos individuais registrados em um único confronto oficial"
              badge="90 MINUTOS"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <RecordBadge
                title="Hat-Trick King"
                player={recordesPartida?.hatTrickKing}
                value={recordesPartida?.hatTrickKing?.recorde}
                label="Gols em 1 jogo"
                icon={Goal}
                accentColor="#A3FF12"
                badge="GERAL"
                delay={0.05}
              />
              <RecordBadge
                title="Assistente Real"
                player={recordesPartida?.assistenteReal}
                value={recordesPartida?.assistenteReal?.recorde}
                label="Assists em 1 jogo"
                icon={Target}
                accentColor="#38BDF8"
                badge="GERAL"
                delay={0.1}
              />
              <RecordBadge
                title="Show Completo"
                player={recordesPartida?.showCompleto}
                value={recordesPartida?.showCompleto?.recorde}
                label="Gols + Assists"
                icon={Zap}
                accentColor="#C084FC"
                badge="GERAL"
                delay={0.15}
              />
            </div>
          </section>

          <GoldDivider />

          {/* ── CAP 03: Rankings Imortais ── */}
          <section>
            <ChapterLabel
              num="03"
              title="Rankings Imortais"
              subtitle="Os líderes históricos nos fundamentos capitais do esporte"
              badge="ALL-TIME"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5">
              <RankBlock
                title="Maiores Campeões"
                icon={Trophy}
                accentColor="#E5B842"
                data={rankings?.maioresCampeoes}
                valueLabel="títulos"
                badge="CAMPEONATO"
                delay={0.05}
              />
              <RankBlock
                title="Artilheiros All-Time"
                icon={Goal}
                accentColor="#A3FF12"
                data={rankings?.artilheirosAllTime}
                valueLabel="gols"
                badge="GERAL"
                delay={0.1}
              />
              <RankBlock
                title="Garçons All-Time"
                icon={Target}
                accentColor="#38BDF8"
                data={rankings?.garconsAllTime}
                valueLabel="assists"
                badge="GERAL"
                delay={0.15}
              />
              <RankBlock
                title="Participações G+A"
                icon={Zap}
                accentColor="#C084FC"
                data={rankings?.participacoesDecisivas}
                valueLabel="G+A"
                badge="GERAL"
                delay={0.2}
              />
              <RankBlock
                title="Os Incansáveis"
                icon={Activity}
                accentColor="#60A5FA"
                data={rankings?.incansaveis}
                valueKey="jogos"
                valueLabel="jogos"
                badge="GERAL"
                delay={0.25}
              />
            </div>
          </section>

          <GoldDivider />

          {/* ── CAP 04: Premiações & Laureas ── */}
          <section>
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-6 sm:mb-8">
              <ChapterLabel
                num="04"
                title="Premiações & Láureas"
                subtitle="Troféus individuais apurados em campeonatos e rachões"
                badge="HONRARIAS"
              />

              {/* Filtro por Origem (Requisito 8: Distinção entre Campeonatos e Rachões) */}
              <div className="inline-flex items-center p-1 rounded-xl bg-[#111722] border border-[#273244] shrink-0 self-start sm:self-auto shadow-md">
                <button
                  type="button"
                  onClick={() => setFiltroPremios('todos')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                    filtroPremios === 'todos'
                      ? 'bg-[#FF087F] text-white shadow-sm'
                      : 'text-[#9AA7B8] hover:text-white'
                  )}
                >
                  Todas ({catalogPremios.length})
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroPremios('camp')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                    filtroPremios === 'camp'
                      ? 'bg-amber-500 text-[#080B12] font-black shadow-sm'
                      : 'text-[#9AA7B8] hover:text-amber-400'
                  )}
                >
                  Campeonatos (6)
                </button>
                <button
                  type="button"
                  onClick={() => setFiltroPremios('rachao')}
                  className={cn(
                    'px-3 py-1.5 rounded-lg font-sport text-xs font-bold uppercase tracking-wider transition-all',
                    filtroPremios === 'rachao'
                      ? 'bg-cyan-500 text-[#080B12] font-black shadow-sm'
                      : 'text-[#9AA7B8] hover:text-cyan-400'
                  )}
                >
                  Rachões / Semanais (6)
                </button>
              </div>
            </div>

            {/* Grid dos Cards de Premiações */}
            <AnimatePresence mode="popLayout">
              <motion.div
                layout
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5"
              >
                {premiosFiltrados.map((item, idx) => (
                  <RankBlock
                    key={item.id}
                    title={item.title}
                    icon={item.icon}
                    accentColor={item.accentColor}
                    data={item.data}
                    badge={item.badge}
                    delay={idx * 0.03}
                  />
                ))}
              </motion.div>
            </AnimatePresence>
          </section>

          <GoldDivider />

          {/* ── CAP 04½: Destaques da Última Rodada ── */}
          {(premios?.mvpUltimaRodada ||
            premios?.peDeRatoUltimaRodada ||
            premios?.artilheiroUltimaRodada ||
            premios?.garcomUltimaRodada) && (
            <>
              <section>
                <ChapterLabel
                  num="04½"
                  title="Última Rodada Finalizada"
                  subtitle="Os destaques oficiais do evento mais recente apurado no sistema"
                  badge="RECENTE"
                />
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  <RecordBadge
                    title="MVP da Rodada"
                    player={premios?.mvpUltimaRodada}
                    value={premios?.mvpUltimaRodada?.total}
                    label="Pontos"
                    icon={Star}
                    accentColor="#F59E0B"
                    badge="DESTAQUE"
                    delay={0.05}
                  />
                  <RecordBadge
                    title="Artilheiro da Rodada"
                    player={premios?.artilheiroUltimaRodada}
                    value={premios?.artilheiroUltimaRodada?.total}
                    label="Gols"
                    icon={Target}
                    accentColor="#A3FF12"
                    badge="DESTAQUE"
                    delay={0.1}
                  />
                  <RecordBadge
                    title="Garçom da Rodada"
                    player={premios?.garcomUltimaRodada}
                    value={premios?.garcomUltimaRodada?.total}
                    label="Assists"
                    icon={Target}
                    accentColor="#38BDF8"
                    badge="DESTAQUE"
                    delay={0.15}
                  />
                  <RecordBadge
                    title="Melhor Goleiro da Rodada"
                    player={premios?.goleiroUltimaRodada}
                    value={premios?.goleiroUltimaRodada?.total}
                    label="Pontos"
                    icon={Shield}
                    accentColor="#2DD4BF"
                    badge="DESTAQUE"
                    delay={0.2}
                  />
                  <RecordBadge
                    title="Melhor Zagueiro da Rodada"
                    player={premios?.zagueiroUltimaRodada}
                    value={premios?.zagueiroUltimaRodada?.total}
                    label="Pontos"
                    icon={Shield}
                    accentColor="#C084FC"
                    badge="DESTAQUE"
                    delay={0.25}
                  />
                  <RecordBadge
                    title="Pé de Rato da Rodada"
                    player={premios?.peDeRatoUltimaRodada}
                    value={premios?.peDeRatoUltimaRodada?.total}
                    label="Pontos"
                    icon={Medal}
                    accentColor="#F87171"
                    badge="INFÂMIA"
                    delay={0.3}
                  />
                </div>
              </section>
              <GoldDivider />
            </>
          )}

          {/* ── CAP 05: Eficiência ── */}
          <section>
            <ChapterLabel
              num="05"
              title="Eficiência & Aproveitamento"
              subtitle="Melhores médias estatísticas ponderadas (mínimo de 5 confrontos)"
              badge="MÍN. 5 JOGOS"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <RecordBadge
                title="Melhor Média de Gols"
                player={eficiencia?.melhorMediaGols}
                value={eficiencia?.melhorMediaGols?.media}
                label="Gols / Jogo"
                icon={Goal}
                accentColor="#A3FF12"
                badge="MÉDIA"
                delay={0.05}
              />
              <RecordBadge
                title="Melhor Média de Assists"
                player={eficiencia?.melhorMediaAssists}
                value={eficiencia?.melhorMediaAssists?.media}
                label="Assists / Jogo"
                icon={Target}
                accentColor="#38BDF8"
                badge="MÉDIA"
                delay={0.1}
              />
              <RecordBadge
                title="Melhor Aproveitamento"
                player={eficiencia?.melhorAproveitamento}
                value={`${eficiencia?.melhorAproveitamento?.aproveitamento}%`}
                label="Vitórias"
                icon={Trophy}
                accentColor="#E5B842"
                badge="TAXA"
                delay={0.15}
              />
            </div>
          </section>

          <GoldDivider />

          {/* ── CAP 06: Guardiões & Muralhas ── */}
          <section>
            <ChapterLabel
              num="06"
              title="Guardiões & Muralhas"
              subtitle="A excelência defensiva e os paredões intransponíveis"
              badge="DEFESA"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4 sm:mb-5">
              <RankBlock
                title="Mais Jogos no Gol"
                icon={Activity}
                accentColor="#60A5FA"
                data={goleiros?.lendarios}
                valueKey="jogos"
                valueLabel="jogos"
                badge="GERAL"
                delay={0.05}
              />
              <RankBlock
                title="Mais Clean Sheets"
                icon={Shield}
                accentColor="#2DD4BF"
                data={goleiros?.cleanSheets}
                valueLabel="CS"
                badge="GERAL"
                delay={0.1}
              />
              <RankBlock
                title="Melhor Média (GS/J)"
                icon={TrendingUp}
                accentColor="#A3FF12"
                data={goleiros?.melhorMedia}
                valueKey="media"
                valueLabel="gols sofr./j"
                badge="GERAL"
                delay={0.15}
              />
            </div>
            {muralhas && muralhas.length > 0 && (
              <div className="max-w-md">
                <RankBlock
                  title="Muralhas — Zagueiros"
                  icon={Shield}
                  accentColor="#C084FC"
                  data={muralhas}
                  badge="GERAL"
                  delay={0.2}
                />
              </div>
            )}
          </section>

          <GoldDivider />

          {/* ── CAP 07: Duplas Lendárias ── */}
          <section>
            <ChapterLabel
              num="07"
              title="Duplas Lendárias"
              subtitle="Parcerias e conexões históricas que marcaram época no gramado"
              badge="PARCERIAS"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <DuplaHero
                title="Conexão Perfeita"
                dupla={duplas?.conexao}
                icon={Target}
                accentColor="#FF087F"
                label="gols juntos"
                delay={0.05}
              />
              <DuplaHero
                title="Parceiros Inseparáveis"
                dupla={duplas?.inseparavel}
                icon={Users}
                accentColor="#38BDF8"
                label="jogos juntos"
                delay={0.1}
              />
              <DuplaHero
                title="Dupla Vencedora"
                dupla={duplas?.vencedora}
                icon={Trophy}
                accentColor="#E5B842"
                label="vitórias juntos"
                delay={0.15}
              />
            </div>
          </section>

          <GoldDivider />

          {/* ── CAP 08: Partidas Históricas ── */}
          <section>
            <ChapterLabel
              num="08"
              title="Partidas Históricas"
              subtitle="Confrontos lendários, goleadas e clássicos eternizados"
              badge="CLÁSSICOS"
            />
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <PartidaCard
                title="Jogo com Mais Gols"
                partida={partidasHistoricas?.maisGols}
                icon={Goal}
                accentColor="#A3FF12"
                value={partidasHistoricas?.maisGols?.total_gols}
                label="gols"
                delay={0.05}
              />
              <PartidaCard
                title="Maior Goleada"
                partida={partidasHistoricas?.maiorGoleada}
                icon={Zap}
                accentColor="#F87171"
                value={partidasHistoricas?.maiorGoleada?.diferenca}
                label="dif."
                delay={0.1}
              />
              <PartidaCard
                title="Empate Épico"
                partida={partidasHistoricas?.empateMaisGols}
                icon={Flame}
                accentColor="#FB923C"
                value={partidasHistoricas?.empateMaisGols?.total_gols}
                label="gols"
                delay={0.15}
              />
            </div>
          </section>

          <GoldDivider />

          {/* ── CAP 09: Dinastias Coletivas ── */}
          <section>
            <ChapterLabel
              num="09"
              title="Dinastias Coletivas"
              subtitle="As maiores equipes e coletivos da história do FutLendas"
              badge="TIMES"
            />
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {[
                { title: 'Dinastia', sub: 'Time mais campeão', d: times?.dinastia, v: times?.dinastia?.total, l: 'Títulos', icon: Crown, c: '#E5B842' },
                { title: 'Ataque Letal', sub: 'Mais gols acumulados', d: times?.artilheiro, v: times?.artilheiro?.total, l: 'Gols', icon: Goal, c: '#A3FF12' },
                { title: 'Defesa de Ferro', sub: 'Menos gols sofridos', d: times?.melhorDefesa, v: times?.melhorDefesa?.media, l: 'G/Jogo', icon: Shield, c: '#2DD4BF' },
                { title: 'Máquina de Vitórias', sub: 'Mais vitórias registradas', d: times?.maisVitorias, v: times?.maisVitorias?.total, l: 'Vitórias', icon: Trophy, c: '#C084FC' },
              ].filter((t) => t.d).map((t, i) => (
                <motion.div
                  key={t.title}
                  initial={{ opacity: 0, y: 16 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true }}
                  transition={{ delay: i * 0.06, duration: 0.4 }}
                  className="relative overflow-hidden rounded-2xl bg-[#111722]/90 border border-[#273244] hover:border-[#C89B3C]/40 transition-all duration-300 p-4 sm:p-5 shadow-xl group flex flex-col justify-between"
                >
                  <div
                    className="absolute -top-6 -right-6 w-20 h-20 rounded-full opacity-10 group-hover:opacity-20 transition-opacity duration-300 pointer-events-none"
                    style={{ background: `radial-gradient(circle, ${t.c}, transparent 70%)` }}
                  />

                  <div>
                    <div className="flex items-center gap-2 mb-1">
                      <t.icon size={14} style={{ color: t.c }} />
                      <span className="font-sport text-xs sm:text-sm font-bold uppercase tracking-wider text-[#F4F6FA]">
                        {t.title}
                      </span>
                    </div>
                    <p className="font-sans text-[10px] text-[#9AA7B8] mb-3">{t.sub}</p>
                  </div>

                  <div className="flex items-center gap-3 my-1">
                    <Av foto={t.d.logo_url} nome={t.d.nome} size="md" ring ringColor={t.c} />
                    <div className="flex-1 min-w-0">
                      <p className="font-sans font-bold text-sm text-[#F4F6FA] truncate">
                        {t.d.nome}
                      </p>
                    </div>
                    <div className="text-right flex-shrink-0">
                      <span className="font-sport text-2xl font-black" style={{ color: t.c }}>
                        {t.v}
                      </span>
                      <p className="font-sans text-[9px] uppercase font-bold tracking-wider text-[#9AA7B8]">
                        {t.l}
                      </p>
                    </div>
                  </div>

                  <div
                    className="h-0.5 w-full mt-3"
                    style={{ background: `linear-gradient(90deg, ${t.c}80, transparent)` }}
                  />
                </motion.div>
              ))}
            </div>
          </section>

          {/* ── Rodapé do Panteão ── */}
          <motion.footer
            initial={{ opacity: 0 }}
            whileInView={{ opacity: 1 }}
            viewport={{ once: true }}
            className="pt-16 sm:pt-20 pb-6 text-center border-t border-[#273244]/80 mt-12 sm:mt-16"
          >
            <div className="flex items-center justify-center gap-4 mb-3">
              <div className="h-px w-12 sm:w-16 bg-gradient-to-r from-transparent to-[#C89B3C]" />
              <Crown size={18} className="text-[#E5B842] drop-shadow-[0_0_8px_rgba(229,184,66,0.5)]" fill="currentColor" />
              <div className="h-px w-12 sm:w-16 bg-gradient-to-l from-transparent to-[#C89B3C]" />
            </div>
            <p className="font-sport text-xs sm:text-sm uppercase tracking-[0.3em] font-bold text-[#9AA7B8]">
              FutLendas · Panteão das Lendas · Onde os grandes são imortalizados
            </p>
          </motion.footer>

        </div>
      </div>
    </div>
  );
}
export default HallDaFamaPage;
