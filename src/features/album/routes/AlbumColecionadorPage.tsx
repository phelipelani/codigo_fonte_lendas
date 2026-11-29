// Arquivo: src/features/album/routes/AlbumColecionadorPage.tsx
// Visualização somente-leitura do álbum completo de outro colecionador,
// reaproveitando PaginaAlbum / TelaAlbum / Figurinha do álbum oficial.

import * as React from 'react';
import { useState, useMemo, useEffect } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Repeat,
  User,
} from 'lucide-react';
import { cn } from '@/lib/utils';
import {
  useAlbumColecionador,
  type Figurinha as FigurinhaType,
  type Pagina,
} from '../api/albumApi';
import { PaginaAlbum } from '../components/PaginaAlbum';
import { Figurinha } from '../components/Figurinha';
import { AlbumErrorBoundary } from '../components/AlbumErrorBoundary';
import {
  TelaAlbum,
  partesDaPagina,
  rotuloParte,
  type Parte,
} from '../components/TelaAlbum';

function useMediaQuery(query: string): boolean {
  const get = () =>
    typeof window !== 'undefined' && typeof window.matchMedia === 'function'
      ? window.matchMedia(query).matches
      : true;
  const [matches, setMatches] = useState(get);
  useEffect(() => {
    if (typeof window === 'undefined' || typeof window.matchMedia !== 'function') return;
    const mq = window.matchMedia(query);
    const onChange = () => setMatches(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, [query]);
  return matches;
}

type FiltroEstado = 'todas' | 'possui' | 'liberando' | 'falta';

export function AlbumColecionadorPage() {
  const { usuarioId } = useParams<{ usuarioId: string }>();
  const targetUserId = usuarioId ? Number(usuarioId) : null;

  const { data: album, isLoading, isError } = useAlbumColecionador(targetUserId);
  const [filtro, setFiltro] = useState<FiltroEstado>('todas');
  const [indiceDesktop, setIndiceDesktop] = useState(0);
  const [indiceMobile, setIndiceMobile] = useState(0);
  const isDesktop = useMediaQuery('(min-width: 1024px)');

  const figurinhas = album?.figurinhas ?? [];
  const paginas = album?.paginas ?? [];

  const figsPorPagina = useMemo(() => {
    const map = new Map<number, FigurinhaType[]>();
    for (const f of figurinhas) {
      if (f.pagina_id == null) continue;
      if (!map.has(f.pagina_id)) map.set(f.pagina_id, []);
      map.get(f.pagina_id)!.push(f);
    }
    return map;
  }, [figurinhas]);

  // Spreads de 2 páginas no desktop
  const spreads = useMemo<[Pagina, Pagina | null][]>(() => {
    if (paginas.length === 0) return [];
    const out: [Pagina, Pagina | null][] = [];
    out.push([paginas[0], null]);
    for (let i = 1; i < paginas.length; i += 2) {
      out.push([paginas[i], paginas[i + 1] ?? null]);
    }
    return out;
  }, [paginas]);

  // Telas fatiadas no mobile
  const telas = useMemo<{ pagina: Pagina; parte: Parte }[]>(() => {
    const out: { pagina: Pagina; parte: Parte }[] = [];
    for (const p of paginas) {
      for (const parte of partesDaPagina(p, figsPorPagina.get(p.id) ?? [])) {
        out.push({ pagina: p, parte });
      }
    }
    return out;
  }, [paginas, figsPorPagina]);

  const contagens = useMemo(() => {
    let possui = 0;
    let liberando = 0;
    let falta = 0;
    for (const f of figurinhas) {
      if (f.estado === 'liberando') liberando++;
      else if (f.estado === 'possui') possui++;
      else falta++;
    }
    return { todas: figurinhas.length, possui, liberando, falta };
  }, [figurinhas]);

  const figurinhasFiltradas = useMemo(() => {
    if (filtro === 'todas') return figurinhas;
    return figurinhas.filter((f) => f.estado === filtro);
  }, [figurinhas, filtro]);

  if (isLoading) {
    return (
      <div className="flex min-h-[60vh] items-center justify-center text-cyan-200/60">
        <Loader2 className="h-8 w-8 animate-spin" />
      </div>
    );
  }

  if (isError || !album) {
    return (
      <div className="mx-auto max-w-2xl px-4 py-12 text-center space-y-4">
        <p className="text-red-300 font-bold">Não foi possível carregar o álbum deste colecionador.</p>
        <Link
          to="/album/mural"
          className="inline-flex items-center gap-2 rounded-xl border border-cyan-500/30 bg-[#0d1f35] px-4 py-2 text-sm font-bold text-cyan-200 hover:bg-cyan-500/10"
        >
          <ArrowLeft className="h-4 w-4" />
          Voltar para o Mural
        </Link>
      </div>
    );
  }

  const { colecionador, progresso } = album;
  const maxDesktop = Math.max(0, spreads.length - 1);
  const maxMobile = Math.max(0, telas.length - 1);
  const idxD = Math.min(indiceDesktop, maxDesktop);
  const idxM = Math.min(indiceMobile, maxMobile);

  return (
    <div
      className={cn(
        'mx-auto w-full pb-12 px-2 sm:px-4',
        isDesktop && filtro === 'todas' ? 'max-w-7xl' : 'max-w-5xl'
      )}
    >
      {/* ===== Header ===== */}
      <header className="mb-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <Link
            to="/album/mural"
            className="inline-flex items-center gap-1.5 rounded-xl border border-cyan-500/30 bg-[#0d1f35] px-3 py-2 text-xs sm:text-sm font-bold text-cyan-200 transition-all hover:bg-cyan-500/10"
          >
            <ArrowLeft className="h-4 w-4" />
            Voltar ao Mural
          </Link>

          <span className="rounded-full border border-amber-400/30 bg-amber-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-amber-300">
            Visualização somente leitura
          </span>
        </div>

        {/* Card do Colecionador */}
        <div className="rounded-2xl border border-cyan-500/20 bg-[#0d1f35]/90 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex items-center gap-3.5 min-w-0">
            <div className="h-14 w-14 rounded-full border-2 border-amber-400/60 bg-[#0a1628] overflow-hidden flex items-center justify-center shrink-0">
              {colecionador.foto_url ? (
                <img
                  src={colecionador.foto_url}
                  alt={colecionador.nome}
                  className="h-full w-full object-cover"
                />
              ) : (
                <User className="h-7 w-7 text-cyan-200/50" />
              )}
            </div>
            <div className="min-w-0">
              <h1 className="text-xl sm:text-2xl font-black truncate">
                <span className="bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 bg-clip-text text-transparent">
                  Álbum de {colecionador.nome}
                </span>
              </h1>
              <p className="text-xs sm:text-sm text-cyan-100/60 mt-0.5">
                <strong className="text-white">{progresso.obtidas}</strong>/{progresso.total} conquistadas •{' '}
                <strong className="text-amber-300">{progresso.percentual}%</strong> completo
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 flex items-center gap-2">
              <Repeat className="h-4 w-4 text-amber-400" />
              <div className="text-left">
                <p className="text-sm font-black text-amber-300 leading-none">
                  {progresso.disponibilizadas}
                </p>
                <p className="text-[10px] uppercase tracking-wider text-amber-200/70">
                  Disponibilizadas
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Barra de Progresso */}
        <div className="h-2 w-full overflow-hidden rounded-full bg-cyan-500/10">
          <div
            className="h-full rounded-full bg-gradient-to-r from-amber-500 to-amber-300 transition-all duration-500"
            style={{ width: `${Math.min(100, progresso.percentual)}%` }}
          />
        </div>

        {/* Filtros Rápidos do Álbum */}
        <div className="flex flex-wrap items-center gap-2 pt-1">
          {(
            [
              { id: 'todas', label: 'Todas', count: contagens.todas },
              { id: 'possui', label: 'Possui', count: contagens.possui },
              { id: 'liberando', label: 'Liberando', count: contagens.liberando },
              { id: 'falta', label: 'Faltando', count: contagens.falta },
            ] as const
          ).map((f) => {
            const ativo = filtro === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setFiltro(f.id)}
                className={cn(
                  'inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-bold transition-all',
                  ativo
                    ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-orange-500 text-[#0a1628] shadow'
                    : 'border-cyan-500/25 bg-[#0d1f35] text-cyan-100/80 hover:bg-cyan-500/10'
                )}
              >
                <span>{f.label}</span>
                <span
                  className={cn(
                    'rounded-full px-1.5 py-0.5 text-[10px] font-black',
                    ativo ? 'bg-[#0a1628]/20 text-[#0a1628]' : 'bg-white/10 text-cyan-200'
                  )}
                >
                  {f.count}
                </span>
              </button>
            );
          })}
        </div>
      </header>

      {/* ===== Conteúdo: Álbum Completo (Todas) vs Grade Filtrada ===== */}
      {filtro === 'todas' ? (
        <>
          <AlbumErrorBoundary>
            {isDesktop ? (
              spreads.length > 0 && (
                <div className="mx-auto w-full max-w-[1160px] rounded-2xl border-2 border-cyan-400/40 bg-[radial-gradient(ellipse_at_center,#243650_0%,#1b2942_48%,#0e1830_100%)] p-4 sm:p-6 shadow-[0_24px_60px_-15px_rgba(34,211,238,0.22)]">
                  <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-stretch">
                    <div className="rounded-xl bg-[#0b1628]/60 border border-white/10 p-3 sm:p-4 min-h-[540px] flex flex-col">
                      <PaginaAlbum
                        pagina={spreads[idxD][0]}
                        figurinhas={figsPorPagina.get(spreads[idxD][0].id) ?? []}
                      />
                    </div>
                    <div className="rounded-xl bg-[#0b1628]/60 border border-white/10 p-3 sm:p-4 min-h-[540px] flex flex-col">
                      {spreads[idxD][1] ? (
                        <PaginaAlbum
                          pagina={spreads[idxD][1]!}
                          figurinhas={figsPorPagina.get(spreads[idxD][1]!.id) ?? []}
                        />
                      ) : (
                        <div className="m-auto text-center text-cyan-200/30 text-sm">
                          Álbum oficial FutLendas
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            ) : (
              telas.length > 0 && (
                <div className="mx-auto w-full rounded-2xl border-2 border-cyan-400/40 bg-[radial-gradient(ellipse_at_center,#243650_0%,#1b2942_48%,#0e1830_100%)] p-3 sm:p-5 shadow-[0_24px_60px_-15px_rgba(34,211,238,0.22)]">
                  <TelaAlbum
                    pagina={telas[idxM].pagina}
                    figurinhas={figsPorPagina.get(telas[idxM].pagina.id) ?? []}
                    parte={telas[idxM].parte}
                  />
                </div>
              )
            )}
          </AlbumErrorBoundary>

          {/* Navegação entre páginas */}
          <div className="mt-4 flex items-center justify-between gap-2">
            <button
              type="button"
              disabled={isDesktop ? idxD === 0 : idxM === 0}
              onClick={() =>
                isDesktop
                  ? setIndiceDesktop((i) => Math.max(0, i - 1))
                  : setIndiceMobile((i) => Math.max(0, i - 1))
              }
              className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/30 bg-[#0d1f35] px-4 py-2 text-xs font-bold text-cyan-200 disabled:opacity-35"
            >
              <ChevronLeft className="h-4 w-4" />
              Anterior
            </button>

            <span className="text-xs font-bold text-cyan-200/60">
              {isDesktop
                ? `Página ${idxD + 1} de ${spreads.length}`
                : telas[idxM]
                  ? `${rotuloParte(telas[idxM].parte)} (${idxM + 1}/${telas.length})`
                  : ''}
            </span>

            <button
              type="button"
              disabled={isDesktop ? idxD >= maxDesktop : idxM >= maxMobile}
              onClick={() =>
                isDesktop
                  ? setIndiceDesktop((i) => Math.min(maxDesktop, i + 1))
                  : setIndiceMobile((i) => Math.min(maxMobile, i + 1))
              }
              className="inline-flex items-center gap-1 rounded-xl border border-cyan-500/30 bg-[#0d1f35] px-4 py-2 text-xs font-bold text-cyan-200 disabled:opacity-35"
            >
              Próxima
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      ) : (
        /* Grade filtrada por estado (Possui / Liberando / Faltando) */
        <div className="rounded-2xl border border-cyan-500/20 bg-[#0a1628]/70 p-4">
          {figurinhasFiltradas.length === 0 ? (
            <p className="py-10 text-center text-sm text-cyan-100/50">
              Nenhuma figurinha neste estado.
            </p>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
              {figurinhasFiltradas.map((f) => (
                <div
                  key={f.id}
                  className="flex flex-col items-center gap-2 rounded-xl border border-cyan-500/20 bg-[#0d1f35]/80 p-2.5"
                >
                  <Figurinha figurinha={f} tamanho="fluid" />
                  <div className="w-full text-center">
                    <p className="truncate text-xs font-bold text-white">
                      #{f.numero} {f.nome}
                    </p>
                    <span
                      className={cn(
                        'mt-1 inline-block rounded-full px-2 py-0.5 text-[10px] font-black uppercase',
                        f.estado === 'liberando'
                          ? 'bg-amber-500/20 text-amber-300 border border-amber-400/30'
                          : f.estado === 'possui'
                            ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-400/30'
                            : 'bg-white/5 text-cyan-100/40 border border-white/10'
                      )}
                    >
                      {f.estado === 'liberando'
                        ? 'Liberando'
                        : f.estado === 'possui'
                          ? 'Possui'
                          : 'Falta'}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default AlbumColecionadorPage;
