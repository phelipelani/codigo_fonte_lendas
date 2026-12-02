// Arquivo: src/features/album/routes/MuralPage.tsx
//
// Mural de Trocas do Álbum de Figurinhas — Central de Colecionadores:
//   - Aba Ofertas: filtros rápidos (Todas, Preciso, Minhas ofertas), busca com debounce e paginação progressiva
//   - Aba Colecionadores: lista colecionadores com ofertas ativas e acesso ao álbum completo (somente leitura)
//   - Modal Disponibilizar: disponibilização individual + ação em massa "Disponibilizar todas" com confirmação

import * as React from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  ArrowLeftRight,
  Loader2,
  Plus,
  X,
  ChevronLeft,
  CheckCircle2,
  Repeat,
  PartyPopper,
  Search,
  Users,
  Sparkles,
  User,
  BookOpen,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Figurinha } from '../components/Figurinha';
import {
  useMuralPaginado,
  useColecionadoresMural,
  useMeuAlbum,
  useDisponibilizarTroca,
  useDisponibilizarTodasTrocas,
  useRetirarTroca,
  useOpcoesTroca,
  useExecutarTroca,
  useNovidadesTrocas,
  useMarcarTrocasVistas,
  type MuralFiltro,
  type TrocaMural,
  type ColecionadorMural,
  type OpcaoTroca,
  type NovidadeTroca,
  type Figurinha as FigurinhaType,
} from '../api/albumApi';

const comoFigurinha = (x: Partial<FigurinhaType>): FigurinhaType =>
  ({
    descricao: null,
    pagina_id: null,
    slot: null,
    ...x,
  } as FigurinhaType);

function useDebouncedValue<T>(value: T, delayMs = 300): T {
  const [debounced, setDebounced] = React.useState(value);
  React.useEffect(() => {
    const t = setTimeout(() => setDebounced(value), delayMs);
    return () => clearTimeout(t);
  }, [value, delayMs]);
  return debounced;
}

export const MuralPage: React.FC = () => {
  const [activeTab, setActiveTab] = React.useState<'ofertas' | 'colecionadores'>('ofertas');

  // Ofertas: filtros, busca com debounce e paginação progressiva
  const [filtro, setFiltro] = React.useState<MuralFiltro>('todas');
  const [buscaOfertas, setBuscaOfertas] = React.useState('');
  const buscaOfertasDebounced = useDebouncedValue(buscaOfertas, 300);
  const [page, setPage] = React.useState(1);
  const [acumuladas, setAcumuladas] = React.useState<TrocaMural[]>([]);

  // Colecionadores: busca com debounce
  const [buscaColec, setBuscaColec] = React.useState('');
  const buscaColecDebounced = useDebouncedValue(buscaColec, 300);

  // Modais
  const [disponibilizarOpen, setDisponibilizarOpen] = React.useState(false);
  const [novidadesFechadas, setNovidadesFechadas] = React.useState(false);
  const [trocaSelecionada, setTrocaSelecionada] = React.useState<TrocaMural | null>(null);

  const lastAppliedKeyRef = React.useRef<string>('');

  // Resetar paginação quando mudar filtro ou termo de busca
  React.useEffect(() => {
    lastAppliedKeyRef.current = '';
    setPage(1);
    setAcumuladas([]);
  }, [filtro, buscaOfertasDebounced]);

  const {
    data: muralData,
    isLoading: loadingOfertas,
    isFetching: fetchingOfertas,
  } = useMuralPaginado({
    page,
    limit: 24,
    filtro,
    busca: buscaOfertasDebounced,
  });

  // Acumula páginas progressivamente (evita re-renders redundantes se a referência de muralData mudar)
  React.useEffect(() => {
    if (!muralData?.trocas) return;
    const key = `${page}|${filtro}|${buscaOfertasDebounced}|${muralData.trocas
      .map((t) => `${t.id}:${t.qtd_ofertada ?? 1}`)
      .join(',')}`;
    if (lastAppliedKeyRef.current === key) return;
    lastAppliedKeyRef.current = key;

    if (page === 1) {
      setAcumuladas(muralData.trocas);
    } else {
      setAcumuladas((prev) => {
        const ids = new Set(prev.map((t) => t.id));
        const novas = muralData.trocas.filter((t) => !ids.has(t.id));
        return [...prev, ...novas];
      });
    }
  }, [muralData, page, filtro, buscaOfertasDebounced]);

  const {
    data: colecionadoresData,
    isLoading: loadingColecionadores,
  } = useColecionadoresMural(buscaColecDebounced, activeTab === 'colecionadores');

  const { data: novidadesData } = useNovidadesTrocas();
  const marcarVistasMut = useMarcarTrocasVistas();

  const novidades = novidadesData?.trocas ?? [];
  const mostrarNovidades = novidades.length > 0 && !novidadesFechadas;

  const fecharNovidades = () => {
    setNovidadesFechadas(true);
    marcarVistasMut.mutate();
  };

  const colecionadores = colecionadoresData?.colecionadores ?? [];
  const totalOfertas = muralData?.total ?? acumuladas.length;
  const hasMore = muralData?.has_more ?? false;

  return (
    <div className="p-3 sm:p-5 lg:p-8 max-w-6xl mx-auto">
      {/* ===== Header ===== */}
      <header className="mb-5">
        <Link
          to="/album"
          className="mb-2 inline-flex items-center gap-1 text-xs text-cyan-100/50 hover:text-cyan-100"
        >
          <ChevronLeft className="h-4 w-4" />
          Voltar ao álbum
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h1 className="text-2xl md:text-3xl font-black flex items-center gap-2">
              <ArrowLeftRight className="h-7 w-7 text-amber-400" />
              <span className="bg-gradient-to-r from-amber-300 via-amber-200 to-amber-400 bg-clip-text text-transparent">
                Mural de Trocas
              </span>
            </h1>
            <p className="mt-0.5 text-xs sm:text-sm text-cyan-100/50">
              Troque suas figurinhas repetidas e explore álbuns de outros colecionadores
            </p>
          </div>

          <Button
            onClick={() => setDisponibilizarOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#0a1628] font-bold shadow-lg shadow-amber-500/20"
          >
            <Plus className="mr-1.5 h-4 w-4" />
            Disponibilizar figurinha
          </Button>
        </div>

        {/* ===== Navegação Principal: Ofertas vs Colecionadores ===== */}
        <div className="mt-4 flex items-center gap-2 border-b border-cyan-500/20 pb-3">
          <button
            type="button"
            onClick={() => setActiveTab('ofertas')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all border',
              activeTab === 'ofertas'
                ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-orange-500 text-[#0a1628] shadow'
                : 'border-cyan-500/20 bg-[#0d1f35] text-cyan-100/70 hover:text-white hover:bg-cyan-500/10'
            )}
          >
            <Repeat className="h-4 w-4" />
            <span>Ofertas</span>
            {typeof muralData?.total === 'number' && (
              <span
                className={cn(
                  'rounded-full px-1.5 py-0.5 text-[10px] font-black',
                  activeTab === 'ofertas' ? 'bg-[#0a1628]/20 text-[#0a1628]' : 'bg-white/10 text-cyan-200'
                )}
              >
                {muralData.total}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('colecionadores')}
            className={cn(
              'inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-bold transition-all border',
              activeTab === 'colecionadores'
                ? 'border-amber-400 bg-gradient-to-r from-amber-500 to-orange-500 text-[#0a1628] shadow'
                : 'border-cyan-500/20 bg-[#0d1f35] text-cyan-100/70 hover:text-white hover:bg-cyan-500/10'
            )}
          >
            <Users className="h-4 w-4" />
            <span>Colecionadores</span>
          </button>
        </div>
      </header>

      {/* ===== ÁREA A: OFERTAS ===== */}
      {activeTab === 'ofertas' && (
        <section className="space-y-4">
          {/* Barra de Filtros Rápidos + Pesquisa */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'todas', label: 'Todas' },
                  { id: 'preciso', label: 'Preciso' },
                  { id: 'minhas', label: 'Minhas ofertas' },
                ] as const
              ).map((item) => {
                const ativo = filtro === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setFiltro(item.id)}
                    className={cn(
                      'rounded-xl border px-3.5 py-2 text-xs font-bold transition-all',
                      ativo
                        ? 'border-amber-400 bg-amber-500/20 text-amber-300'
                        : 'border-cyan-500/20 bg-[#0d1f35] text-cyan-100/70 hover:text-white hover:bg-cyan-500/10'
                    )}
                  >
                    {item.label}
                  </button>
                );
              })}
            </div>

            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-100/40" />
              <input
                type="text"
                value={buscaOfertas}
                onChange={(e) => setBuscaOfertas(e.target.value)}
                placeholder="Buscar jogador, nº ou colecionador..."
                className="w-full rounded-xl border border-cyan-500/25 bg-[#0d1f35] py-2 pl-9 pr-8 text-xs sm:text-sm text-white placeholder:text-cyan-100/40 focus:border-amber-400 focus:outline-none"
              />
              {buscaOfertas && (
                <button
                  type="button"
                  onClick={() => setBuscaOfertas('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-cyan-100/40 hover:text-white"
                  aria-label="Limpar pesquisa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {loadingOfertas && acumuladas.length === 0 ? (
            <div className="flex min-h-[40vh] items-center justify-center text-cyan-200/60">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : acumuladas.length === 0 ? (
            <div className="rounded-2xl border border-cyan-500/20 bg-[#0a1628]/60 p-10 text-center text-cyan-100/50">
              {filtro === 'preciso'
                ? 'Nenhuma figurinha que você ainda não tenha está disponível no momento.'
                : filtro === 'minhas'
                  ? 'Você ainda não disponibilizou nenhuma figurinha no mural.'
                  : buscaOfertasDebounced
                    ? 'Nenhuma oferta encontrada para essa pesquisa.'
                    : 'Ainda não há figurinhas no mural. Seja o primeiro a disponibilizar uma repetida!'}
            </div>
          ) : (
            <>
              <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-3 sm:gap-4">
                {acumuladas.map((t) => (
                  <OfertaCard
                    key={t.id}
                    troca={t}
                    onTrocar={() => setTrocaSelecionada(t)}
                    onAfterRemove={(removedId) => {
                      setAcumuladas((prev) => prev.filter((item) => item.id !== removedId));
                    }}
                  />
                ))}
              </div>

              {/* Paginação progressiva */}
              {hasMore && (
                <div className="mt-6 flex flex-col items-center gap-2">
                  <p className="text-xs text-cyan-100/50">
                    Exibindo {acumuladas.length} de {totalOfertas} ofertas
                  </p>
                  <Button
                    type="button"
                    disabled={fetchingOfertas}
                    onClick={() => setPage((p) => p + 1)}
                    className="border border-cyan-500/30 bg-[#0d1f35] hover:bg-cyan-500/15 text-cyan-100 font-bold px-6"
                  >
                    {fetchingOfertas ? (
                      <>
                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        Carregando...
                      </>
                    ) : (
                      'Carregar mais ofertas'
                    )}
                  </Button>
                </div>
              )}
            </>
          )}
        </section>
      )}

      {/* ===== ÁREA B: COLECIONADORES ===== */}
      {activeTab === 'colecionadores' && (
        <section className="space-y-4">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs sm:text-sm text-cyan-100/60">
              Colecionadores com figurinhas ativas no mural de trocas
            </p>
            <div className="relative w-full sm:w-72">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-cyan-100/40" />
              <input
                type="text"
                value={buscaColec}
                onChange={(e) => setBuscaColec(e.target.value)}
                placeholder="Pesquisar colecionador..."
                className="w-full rounded-xl border border-cyan-500/25 bg-[#0d1f35] py-2 pl-9 pr-8 text-xs sm:text-sm text-white placeholder:text-cyan-100/40 focus:border-amber-400 focus:outline-none"
              />
              {buscaColec && (
                <button
                  type="button"
                  onClick={() => setBuscaColec('')}
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-cyan-100/40 hover:text-white"
                  aria-label="Limpar pesquisa"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {loadingColecionadores ? (
            <div className="flex min-h-[40vh] items-center justify-center text-cyan-200/60">
              <Loader2 className="h-8 w-8 animate-spin" />
            </div>
          ) : colecionadores.length === 0 ? (
            <div className="rounded-2xl border border-cyan-500/20 bg-[#0a1628]/60 p-10 text-center text-cyan-100/50">
              {buscaColecDebounced
                ? 'Nenhum colecionador encontrado com esse nome.'
                : 'Nenhum colecionador está disponibilizando figurinhas no momento.'}
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {colecionadores.map((c) => (
                <ColecionadorCard key={c.usuario_id} colecionador={c} />
              ))}
            </div>
          )}
        </section>
      )}

      {/* ===== Modais ===== */}
      <AnimatePresence>
        {disponibilizarOpen && (
          <DisponibilizarModal onClose={() => setDisponibilizarOpen(false)} />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {trocaSelecionada && (
          <TrocaModal
            troca={trocaSelecionada}
            onClose={() => setTrocaSelecionada(null)}
          />
        )}
      </AnimatePresence>

      <AnimatePresence>
        {mostrarNovidades && (
          <NovidadesModal
            novidades={novidades}
            onClose={fecharNovidades}
          />
        )}
      </AnimatePresence>
    </div>
  );
};

// =============================================================
// Card de oferta no mural (memoizado)
// =============================================================

const OfertaCard: React.FC<{
  troca: TrocaMural;
  onTrocar: () => void;
  onAfterRemove?: (id: number) => void;
}> = React.memo(({ troca, onTrocar, onAfterRemove }) => {
  const retirarMut = useRetirarTroca();

  return (
    <div className="rounded-2xl border border-cyan-500/20 bg-[#0a1628]/70 p-3 flex flex-col items-center gap-2.5 shadow-md">
      <div className="relative w-full">
        <Figurinha
          figurinha={comoFigurinha(troca)}
          forcarObtida
          tamanho="fluid"
        />
        {troca.ja_obtida && !troca.minha && (
          <span className="absolute top-1.5 right-1.5 rounded bg-emerald-500/90 px-1.5 py-0.5 text-[9px] font-black text-white shadow">
            JÁ TENHO
          </span>
        )}
        {(troca.qtd_ofertada ?? 1) > 1 && (
          <span className="absolute top-1.5 left-1.5 rounded bg-amber-500/95 px-1.5 py-0.5 text-[9px] font-black text-[#0a1628] shadow">
            x{troca.qtd_ofertada}
          </span>
        )}
      </div>

      <div className="w-full text-center">
        <p className="truncate text-xs font-bold text-white">
          #{troca.numero} {troca.nome}
        </p>
        <p className="truncate text-[10px] text-cyan-100/50">
          por{' '}
          <Link
            to={`/album/colecionador/${troca.ofertante_id}`}
            className="text-amber-300/90 hover:text-amber-300 hover:underline font-semibold"
          >
            {troca.ofertante_nome}
          </Link>
        </p>
      </div>

      {troca.minha ? (
        <button
          type="button"
          onClick={() =>
            retirarMut.mutate(troca.id, {
              onSuccess: () => onAfterRemove?.(troca.id),
            })
          }
          disabled={retirarMut.isPending}
          className="w-full rounded-xl border border-red-500/30 bg-red-500/10 py-2 text-xs font-bold text-red-200 hover:bg-red-500/20 disabled:opacity-50"
        >
          {retirarMut.isPending ? 'Retirando...' : 'Retirar oferta'}
        </button>
      ) : (
        <button
          type="button"
          onClick={onTrocar}
          className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 py-2 text-xs font-bold text-[#0a1628] flex items-center justify-center gap-1 shadow"
        >
          <Repeat className="h-3.5 w-3.5" />
          Trocar
        </button>
      )}
    </div>
  );
});

// =============================================================
// Card de Colecionador (memoizado)
// =============================================================

const ColecionadorCard: React.FC<{
  colecionador: ColecionadorMural;
}> = React.memo(({ colecionador }) => {
  return (
    <div className="rounded-2xl border border-cyan-500/20 bg-[#0a1628]/75 p-4 flex flex-col gap-3 shadow-md">
      <div className="flex items-center gap-3">
        <div className="h-12 w-12 rounded-full border-2 border-amber-400/60 bg-[#0d1f35] overflow-hidden flex items-center justify-center shrink-0">
          {colecionador.foto_url ? (
            <img
              src={colecionador.foto_url}
              alt={colecionador.nome}
              loading="lazy"
              className="h-full w-full object-cover"
            />
          ) : (
            <User className="h-6 w-6 text-cyan-200/50" />
          )}
        </div>
        <div className="min-w-0 flex-1">
          <h3 className="truncate text-base font-black text-white">
            {colecionador.nome}
          </h3>
          <p className="text-xs text-amber-300 font-bold">
            {colecionador.percentual}% do álbum completo
          </p>
        </div>
      </div>

      {/* Barra de Progresso */}
      <div className="h-1.5 w-full overflow-hidden rounded-full bg-cyan-500/10">
        <div
          className="h-full rounded-full bg-gradient-to-r from-amber-500 to-orange-400"
          style={{ width: `${Math.min(100, colecionador.percentual)}%` }}
        />
      </div>

      {/* Métricas */}
      <div className="grid grid-cols-2 gap-2 text-center">
        <div className="rounded-xl border border-cyan-500/15 bg-[#0d1f35]/80 px-2.5 py-2">
          <p className="text-sm font-black text-white">
            {colecionador.figurinhas_conquistadas}
            <span className="text-[11px] font-normal text-cyan-100/50">
              /{colecionador.total_figurinhas}
            </span>
          </p>
          <p className="text-[10px] uppercase tracking-wider text-cyan-100/50">
            Conquistadas
          </p>
        </div>

        <div className="rounded-xl border border-amber-500/25 bg-amber-500/10 px-2.5 py-2">
          <p className="text-sm font-black text-amber-300">
            {colecionador.figurinhas_disponibilizadas}
          </p>
          <p className="text-[10px] uppercase tracking-wider text-amber-200/70">
            No mural
          </p>
        </div>
      </div>

      <Link
        to={`/album/colecionador/${colecionador.usuario_id}`}
        className="w-full rounded-xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 py-2.5 text-xs font-black text-[#0a1628] flex items-center justify-center gap-1.5 shadow transition-all"
      >
        <BookOpen className="h-3.5 w-3.5" />
        Ver álbum
      </Link>
    </div>
  );
});

// =============================================================
// Modal: escolher repetida para disponibilizar (+ Disponibilizar todas)
// =============================================================

const DisponibilizarModal: React.FC<{ onClose: () => void }> = ({ onClose }) => {
  const { data: album, isLoading } = useMeuAlbum();
  const dispMut = useDisponibilizarTroca();
  const dispTodasMut = useDisponibilizarTodasTrocas();
  const [confirmBatchOpen, setConfirmBatchOpen] = React.useState(false);

  const repetidas = React.useMemo(
    () => (album?.figurinhas ?? []).filter((f) => (f.quantidade ?? 0) >= 2),
    [album]
  );

  // Calcula dinamicamente quantas unidades e modelos ainda têm excedente não disponibilizado
  const resumoLote = React.useMemo(() => {
    let unidades = 0;
    let modelos = 0;
    for (const f of repetidas) {
      const excedente =
        typeof f.excedente_disponivel === 'number'
          ? f.excedente_disponivel
          : Math.max(0, (f.quantidade ?? 0) - 1 - (f.ja_no_mural ?? 0));
      if (excedente > 0) {
        unidades += excedente;
        modelos++;
      }
    }
    return { unidades, modelos };
  }, [repetidas]);

  return (
    <ModalShell onClose={onClose}>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h2 className="text-lg font-black text-white">Disponibilizar repetida</h2>
        </div>

        <div className="flex items-center gap-2">
          <Button
            type="button"
            size="sm"
            disabled={resumoLote.unidades === 0 || dispTodasMut.isPending}
            onClick={() => setConfirmBatchOpen(true)}
            className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#0a1628] font-black text-xs disabled:opacity-40"
          >
            <Sparkles className="mr-1 h-3.5 w-3.5" />
            Disponibilizar todas
          </Button>
          <button
            type="button"
            onClick={onClose}
            className="text-cyan-100/50 hover:text-white p-1"
            aria-label="Fechar modal"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Confirmação em massa */}
      {confirmBatchOpen ? (
        <div className="rounded-xl border border-amber-400/40 bg-amber-500/10 p-4 space-y-3 my-2">
          <h3 className="text-base font-black text-amber-300">
            Disponibilizar todas as repetidas?
          </h3>
          <p className="text-xs text-cyan-100/80">
            Você está prestes a disponibilizar:
          </p>
          <ul className="space-y-1 text-xs font-bold text-white pl-2">
            <li>• {resumoLote.unidades} unidade(s) de figurinhas.</li>
            <li>• {resumoLote.modelos} modelo(s) diferentes.</li>
          </ul>
          <p className="text-[11px] text-cyan-100/70">
            Você continuará mantendo pelo menos uma unidade de cada modelo no seu álbum.
          </p>
          <div className="flex items-center justify-end gap-2 pt-2">
            <Button
              type="button"
              variant="ghost"
              disabled={dispTodasMut.isPending}
              onClick={() => setConfirmBatchOpen(false)}
              className="text-cyan-100/70 hover:text-white text-xs"
            >
              Cancelar
            </Button>
            <Button
              type="button"
              disabled={dispTodasMut.isPending}
              onClick={() =>
                dispTodasMut.mutate(undefined, {
                  onSuccess: () => {
                    setConfirmBatchOpen(false);
                  },
                })
              }
              className="bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-[#0a1628] font-black text-xs"
            >
              {dispTodasMut.isPending ? (
                <>
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                  Disponibilizando...
                </>
              ) : (
                'Confirmar disponibilização'
              )}
            </Button>
          </div>
        </div>
      ) : isLoading ? (
        <div className="py-10 text-center text-cyan-100/50">
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        </div>
      ) : repetidas.length === 0 ? (
        <p className="py-8 text-center text-sm text-cyan-100/50">
          Você não tem figurinhas repetidas no momento.
        </p>
      ) : (
        <>
          <p className="mb-3 text-xs text-cyan-100/60">
            Clique em uma figurinha repetida para disponibilizar 1 unidade no mural, ou use{' '}
            <strong className="text-amber-300">Disponibilizar todas</strong> para liberar todas as excedentes de uma vez.
          </p>
          <div className="grid max-h-[55dvh] grid-cols-3 sm:grid-cols-4 gap-3 overflow-y-auto ios-scroll pr-1">
            {repetidas.map((f) => {
              const excedente =
                typeof f.excedente_disponivel === 'number'
                  ? f.excedente_disponivel
                  : Math.max(0, (f.quantidade ?? 0) - 1 - (f.ja_no_mural ?? 0));
              const jaNoMural = f.ja_no_mural ?? 0;
              const esgotada = excedente <= 0;

              return (
                <button
                  key={f.id}
                  type="button"
                  disabled={dispMut.isPending || esgotada}
                  onClick={() => dispMut.mutate(f.id)}
                  className={cn(
                    'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all',
                    esgotada
                      ? 'border-white/10 bg-[#0a1628]/40 opacity-50 cursor-not-allowed'
                      : 'border-cyan-500/20 bg-[#0a1628] hover:border-amber-400/50'
                  )}
                >
                  <Figurinha figurinha={f} tamanho="sm" />
                  <span className="w-full truncate text-[11px] font-bold text-white">
                    #{f.numero} {f.nome}
                  </span>
                  {esgotada ? (
                    <span className="text-[10px] font-bold text-amber-300">
                      Já no mural ({jaNoMural})
                    </span>
                  ) : (
                    <span className="text-[10px] text-emerald-300">
                      {excedente} disponível(is)
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </>
      )}
    </ModalShell>
  );
};

// =============================================================
// Modal: escolher qual repetida minha dar em troca
// =============================================================

const TrocaModal: React.FC<{ troca: TrocaMural; onClose: () => void }> = ({
  troca,
  onClose,
}) => {
  const { data, isLoading } = useOpcoesTroca(troca.id);
  const execMut = useExecutarTroca();
  const [escolhida, setEscolhida] = React.useState<OpcaoTroca | null>(null);

  const opcoes = data?.opcoes ?? [];

  return (
    <ModalShell onClose={onClose}>
      <div className="mb-3 flex items-center justify-between">
        <h2 className="text-lg font-black text-white">Propor troca</h2>
        <button
          type="button"
          onClick={onClose}
          className="text-cyan-100/50 hover:text-white"
        >
          <X className="h-5 w-5" />
        </button>
      </div>

      {/* Figurinha que você vai receber */}
      <div className="mb-4 flex items-center gap-3 rounded-xl border border-amber-400/30 bg-amber-500/5 p-3">
        <Figurinha figurinha={comoFigurinha(troca)} forcarObtida tamanho="sm" />
        <div className="text-xs">
          <p className="text-cyan-100/50">Você recebe:</p>
          <p className="font-black text-white text-sm">
            #{troca.numero} {troca.nome}
          </p>
          <p className="text-cyan-100/50">de {troca.ofertante_nome}</p>
        </div>
      </div>

      <p className="mb-2 text-xs font-bold text-cyan-200/80">
        Escolha qual repetida sua dar em troca (somente as que {troca.ofertante_nome}{' '}
        ainda não tem):
      </p>

      {isLoading ? (
        <div className="py-8 text-center text-cyan-100/50">
          <Loader2 className="mx-auto h-6 w-6 animate-spin" />
        </div>
      ) : opcoes.length === 0 ? (
        <p className="py-6 text-center text-xs text-cyan-100/50">
          Você não tem nenhuma figurinha repetida que {troca.ofertante_nome} precise.
        </p>
      ) : (
        <div className="grid max-h-[40dvh] grid-cols-3 sm:grid-cols-4 gap-2 overflow-y-auto ios-scroll pr-1">
          {opcoes.map((op) => {
            const sel = escolhida?.id === op.id;
            return (
              <button
                key={op.id}
                type="button"
                onClick={() => setEscolhida(op)}
                className={cn(
                  'flex flex-col items-center gap-1 rounded-xl border p-2 text-center transition-all',
                  sel
                    ? 'border-amber-400 bg-amber-500/15'
                    : 'border-cyan-500/20 bg-[#0a1628] hover:border-cyan-400/40'
                )}
              >
                <Figurinha
                  figurinha={comoFigurinha(op)}
                  forcarObtida
                  tamanho="sm"
                />
                <span className="w-full truncate text-[10px] font-bold text-white">
                  #{op.numero} {op.nome}
                </span>
              </button>
            );
          })}
        </div>
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="ghost" onClick={onClose} className="text-cyan-100/60">
          Cancelar
        </Button>
        <Button
          disabled={!escolhida || execMut.isPending}
          onClick={() =>
            escolhida &&
            execMut.mutate(
              { trocaId: troca.id, figurinha_oferecida_id: escolhida.id },
              { onSuccess: onClose }
            )
          }
          className="bg-gradient-to-r from-amber-500 to-orange-500 text-[#0a1628] font-bold"
        >
          {execMut.isPending ? (
            'Trocando...'
          ) : (
            <>
              <CheckCircle2 className="mr-1.5 h-4 w-4" />
              Confirmar troca
            </>
          )}
        </Button>
      </div>
    </ModalShell>
  );
};

// =============================================================
// Modal: novidades de trocas concluidas enquanto estava fora
// =============================================================

const NovidadesModal: React.FC<{
  novidades: NovidadeTroca[];
  onClose: () => void;
}> = ({ novidades, onClose }) => (
  <ModalShell onClose={onClose}>
    <div className="mb-3 flex items-center justify-between">
      <h2 className="text-lg font-black text-white flex items-center gap-2">
        <PartyPopper className="h-5 w-5 text-amber-400" />
        {novidades.length === 1
          ? 'Você fez uma troca!'
          : `Você fez ${novidades.length} trocas!`}
      </h2>
      <button
        type="button"
        onClick={onClose}
        className="text-cyan-100/50 hover:text-white"
      >
        <X className="h-5 w-5" />
      </button>
    </div>

    <p className="mb-4 text-xs text-cyan-100/60">
      Enquanto você esteve fora, outros colecionadores trocaram com você no mural:
    </p>

    <div className="max-h-[55dvh] space-y-3 overflow-y-auto ios-scroll pr-1">
      {novidades.map((n) => (
        <div
          key={n.id}
          className="flex items-center justify-between gap-2 rounded-xl border border-cyan-500/20 bg-[#0a1628] p-3"
        >
          <div className="flex items-center gap-2 min-w-0">
            <Figurinha
              figurinha={comoFigurinha({
                numero: n.cedida_numero,
                nome: n.cedida_nome,
                raridade: n.cedida_raridade,
                imagem_url: n.cedida_imagem,
              })}
              forcarObtida
              tamanho="sm"
            />
            <div className="min-w-0 text-xs">
              <p className="text-[10px] uppercase tracking-wider text-red-300/70">
                você cedeu
              </p>
              <p className="truncate font-bold text-white">
                #{n.cedida_numero} {n.cedida_nome}
              </p>
            </div>
          </div>

          <ArrowLeftRight className="h-4 w-4 shrink-0 text-amber-400" />

          <div className="flex items-center gap-2 min-w-0">
            {n.recebida_numero ? (
              <>
                <Figurinha
                  figurinha={comoFigurinha({
                    numero: n.recebida_numero,
                    nome: n.recebida_nome ?? '',
                    raridade: n.recebida_raridade ?? 'comum',
                    imagem_url: n.recebida_imagem,
                  })}
                  forcarObtida
                  tamanho="sm"
                />
                <div className="min-w-0 text-xs">
                  <p className="text-[10px] uppercase tracking-wider text-emerald-300/80">
                    você recebeu
                  </p>
                  <p className="truncate font-bold text-white">
                    #{n.recebida_numero} {n.recebida_nome}
                  </p>
                  <p className="truncate text-[10px] text-cyan-100/50">
                    de {n.recebedor_nome}
                  </p>
                </div>
              </>
            ) : (
              <span className="text-xs text-cyan-100/50">
                com {n.recebedor_nome}
              </span>
            )}
          </div>
        </div>
      ))}
    </div>

    <div className="mt-4 flex justify-end">
      <Button
        onClick={onClose}
        className="bg-gradient-to-r from-amber-500 to-orange-500 text-[#0a1628] font-bold"
      >
        Legal, entendi!
      </Button>
    </div>
  </ModalShell>
);

// Shell simples reutilizado pelos 3 modais
const ModalShell: React.FC<{
  onClose: () => void;
  children: React.ReactNode;
}> = ({ onClose, children }) => (
  <motion.div
    initial={{ opacity: 0 }}
    animate={{ opacity: 1 }}
    exit={{ opacity: 0 }}
    className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
    onClick={onClose}
  >
    <motion.div
      initial={{ scale: 0.94, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      exit={{ scale: 0.94, opacity: 0 }}
      className="w-full max-w-lg rounded-2xl border-2 border-cyan-400/30 bg-[#0d1f35] p-5 shadow-2xl"
      onClick={(e) => e.stopPropagation()}
    >
      {children}
    </motion.div>
  </motion.div>
);

export default MuralPage;
