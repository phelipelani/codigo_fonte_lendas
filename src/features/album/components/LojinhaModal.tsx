// Arquivo: src/features/album/components/LojinhaModal.tsx
import { useEffect, useRef, useState } from 'react';
import {
  ShoppingCart,
  Loader2,
  QrCode,
  Copy,
  Check,
  RefreshCw,
  ArrowLeft,
  CheckCircle2,
  Clock,
  XCircle,
  AlertTriangle,
  History,
  ExternalLink,
  Sparkles,
} from 'lucide-react';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/Dialog';
import { useQuery } from '@tanstack/react-query';
import { toast } from 'sonner';
import { useComprarPacote } from '../api/albumApi';
import { betsApi } from '../../bets/api/bets';
import {
  centavosToBRL,
  useCancelarRecarga,
  useConsultarRecarga,
  useCriarRecarga,
  useExtratoCarteira,
  usePacotesRecarga,
  type PacoteRecarga,
  type RecargaPix,
} from '@/features/financeiro/api/recargasApi';
import { parseApiDate } from '@/lib/utils';

interface Props {
  isOpen: boolean;
  onClose: () => void;
}

const fmtData = (iso?: string | null) => {
  const dt = parseApiDate(iso);
  if (!dt) return '—';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const TIPO_LABEL: Record<string, { label: string; badge: string }> = {
  saldo_inicial: { label: 'Saldo Inicial', badge: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  recarga_pix: { label: 'Recarga Pix', badge: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  compra_pacote: { label: 'Pacote Álbum', badge: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  aposta_debito: { label: 'Aposta', badge: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  aposta_premio: { label: 'Prêmio Bet', badge: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30' },
  estorno_aposta: { label: 'Estorno Bet', badge: 'bg-blue-500/15 text-blue-300 border-blue-500/30' },
  aposta_reversao_debito: { label: 'Reversão Bet', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  ajuste_admin_credito: { label: 'Crédito Admin', badge: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  ajuste_admin_debito: { label: 'Débito Admin', badge: 'bg-red-500/15 text-red-300 border-red-500/30' },
  reembolso_recarga: { label: 'Reembolso', badge: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  contestacao_recarga: { label: 'Contestação', badge: 'bg-red-500/15 text-red-300 border-red-500/30' },
  recompensa_nivel_xp: { label: 'Bônus Nível XP', badge: 'bg-lime-500/15 text-lime-300 border-lime-500/30' },
};

export function LojinhaModal({ isOpen, onClose }: Props) {
  const [aba, setAba] = useState<'loja' | 'extrato'>('loja');
  const [pacoteSelecionado, setPacoteSelecionado] = useState<PacoteRecarga | null>(null);
  const [clientReqKey, setClientReqKey] = useState<string>('');
  const [recargaCriada, setRecargaCriada] = useState<RecargaPix | null>(null);
  const [erroCriacao, setErroCriacao] = useState<string | null>(null);
  const [copiado, setCopiado] = useState(false);
  const notificadoAprovadoRef = useRef<number | null>(null);

  const { data: carteira, isLoading: carteiraLoading } = useQuery({
    queryKey: ['bets_carteira'],
    queryFn: betsApi.getCarteira,
    enabled: isOpen,
  });

  const comprarMutation = useComprarPacote();
  const pacotesQ = usePacotesRecarga(isOpen);
  const criarRecargaMut = useCriarRecarga();
  const cancelarRecargaMut = useCancelarRecarga();
  const recargaStatusQ = useConsultarRecarga(recargaCriada?.id ?? null, isOpen && !!recargaCriada?.id);
  const extratoQ = useExtratoCarteira(isOpen && aba === 'extrato');

  const recargaAtual = recargaStatusQ.data ?? recargaCriada;
  const precoLendacoins = 75;
  const saldo = Number(carteira?.saldo || 0);

  useEffect(() => {
    if (!isOpen) {
      setAba('loja');
      setPacoteSelecionado(null);
      setClientReqKey('');
      setRecargaCriada(null);
      setErroCriacao(null);
      setCopiado(false);
      notificadoAprovadoRef.current = null;
    }
  }, [isOpen]);

  useEffect(() => {
    if (
      recargaAtual &&
      recargaAtual.status === 'aprovada' &&
      notificadoAprovadoRef.current !== recargaAtual.id
    ) {
      notificadoAprovadoRef.current = recargaAtual.id;
      toast.success(
        `Pagamento aprovado! +${recargaAtual.quantidade_lendacoins} LendaCoins creditados.`
      );
    }
  }, [recargaAtual]);

  const handleComprarPacotinho = () => {
    if (confirm(`Confirmar a compra de 1 pacote por ${precoLendacoins} Lendacoins?`)) {
      comprarMutation.mutate();
    }
  };

  const handleSelecionarPacote = (pacote: PacoteRecarga) => {
    setPacoteSelecionado(pacote);
    setRecargaCriada(null);
    setErroCriacao(null);
    setClientReqKey(`web_${pacote.codigo}_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`);
  };

  const handleGerarPix = () => {
    if (!pacoteSelecionado || criarRecargaMut.isPending) return;
    setErroCriacao(null);
    criarRecargaMut.mutate(
      {
        pacote_codigo: pacoteSelecionado.codigo,
        client_request_key: clientReqKey,
      },
      {
        onSuccess: (res) => {
          setRecargaCriada(res.recarga);
        },
        onError: (err) => {
          const msg =
            err?.response?.data?.message ||
            'Falha na criação da cobrança Pix. Tente novamente.';
          setErroCriacao(msg);
        },
      }
    );
  };

  const handleCopiarPix = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiado(true);
      toast.success('Código Pix Copia e Cola copiado!');
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      toast.error('Não foi possível copiar automaticamente. Selecione e copie o código.');
    }
  };

  const handleVoltarParaPacotes = () => {
    setPacoteSelecionado(null);
    setRecargaCriada(null);
    setErroCriacao(null);
    setCopiado(false);
  };

  const qrSrc =
    recargaAtual?.qr_code_base64
      ? recargaAtual.qr_code_base64.startsWith('data:image')
        ? recargaAtual.qr_code_base64
        : `data:image/png;base64,${recargaAtual.qr_code_base64}`
      : null;

  const pacotes = pacotesQ.data?.pacotes ?? [];
  const pixHabilitado = pacotesQ.data?.pix_habilitado ?? true;

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto bg-[#0a1628] border-cyan-500/30 text-white">
        <DialogHeader>
          <DialogTitle className="flex items-center justify-between gap-2 text-2xl text-amber-400 pr-6">
            <span className="flex items-center gap-2">
              <ShoppingCart className="h-6 w-6" /> Lojinha FutLendas
            </span>
          </DialogTitle>
        </DialogHeader>

        {/* Saldo atual + Abas */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 bg-zinc-900/70 rounded-xl border border-zinc-800/70 p-4">
          <div>
            <p className="text-zinc-400 text-xs">Saldo na carteira oficial:</p>
            {carteiraLoading ? (
              <Loader2 className="animate-spin h-5 w-5 text-cyan-400 mt-1" />
            ) : (
              <div className="text-2xl font-black text-white" data-testid="wallet-balance">
                💰 {saldo.toFixed(2)} <span className="text-xs font-semibold text-amber-400">LendaCoins</span>
              </div>
            )}
          </div>
          <div className="inline-flex rounded-lg bg-zinc-950/80 p-1 border border-zinc-800">
            <button
              type="button"
              onClick={() => setAba('loja')}
              className={`px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                aba === 'loja' ? 'bg-amber-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              Lojinha &amp; Pix
            </button>
            <button
              type="button"
              onClick={() => setAba('extrato')}
              className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-md text-xs font-bold transition-colors ${
                aba === 'extrato' ? 'bg-cyan-500 text-black' : 'text-zinc-400 hover:text-white'
              }`}
            >
              <History className="w-3.5 h-3.5" /> Extrato
            </button>
          </div>
        </div>

        {aba === 'extrato' ? (
          <div className="space-y-2.5 max-h-[52vh] overflow-y-auto pr-1">
            {extratoQ.isLoading ? (
              <div className="py-10 text-center text-zinc-400 text-sm">
                <Loader2 className="w-5 h-5 animate-spin mx-auto mb-2 text-cyan-400" />
                Carregando extrato...
              </div>
            ) : (extratoQ.data?.movimentacoes ?? []).length === 0 ? (
              <div className="py-10 text-center text-zinc-500 text-sm bg-zinc-900/40 rounded-xl border border-zinc-800/60">
                Nenhuma movimentação registrada ainda.
              </div>
            ) : (
              (extratoQ.data?.movimentacoes ?? []).map((mov) => {
                const badgeInfo = TIPO_LABEL[mov.tipo] ?? {
                  label: mov.tipo,
                  badge: 'bg-zinc-700/40 text-zinc-300 border-zinc-600/40',
                };
                const isCredito = mov.direcao === 'credito';
                return (
                  <div
                    key={mov.id}
                    className="rounded-xl border border-zinc-800/80 bg-zinc-900/60 p-3 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${badgeInfo.badge}`}>
                        {badgeInfo.label}
                      </span>
                      <span className="text-[11px] text-zinc-500">{fmtData(mov.criado_em)}</span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-xs text-zinc-200 font-medium">{mov.descricao}</p>
                      <span
                        className={`text-sm font-black whitespace-nowrap ${
                          isCredito ? 'text-emerald-400' : 'text-rose-400'
                        }`}
                      >
                        {isCredito ? '+' : '-'}
                        {mov.valor_lendacoins.toFixed(2)} LC
                      </span>
                    </div>
                    {mov.recarga && (
                      <div className="text-[11px] text-zinc-400 bg-zinc-950/60 rounded-lg px-2.5 py-1.5 flex flex-wrap gap-x-3 gap-y-1">
                        <span>Base: {centavosToBRL(mov.recarga.valor_base_centavos)}</span>
                        <span>Taxa: {centavosToBRL(mov.recarga.taxa_cliente_centavos)}</span>
                        <span className="text-white font-semibold">
                          Total pago: {centavosToBRL(mov.recarga.total_centavos)}
                        </span>
                        <span className="uppercase text-emerald-400 font-semibold">
                          {mov.recarga.status}
                        </span>
                      </div>
                    )}
                    <p className="text-[10px] text-zinc-500">
                      Saldo: {mov.saldo_anterior.toFixed(2)} → {mov.saldo_posterior.toFixed(2)} LC
                    </p>
                  </div>
                );
              })
            )}
          </div>
        ) : (
          <div className="space-y-4">
            {/* Compra de Pacotinho (fluxo original preservado) */}
            {!pacoteSelecionado && !recargaAtual && (
              <div className="bg-gradient-to-br from-amber-500/20 to-amber-700/20 p-5 rounded-xl border border-amber-500/30 text-center w-full relative overflow-hidden">
                <div className="absolute top-0 right-0 p-2 opacity-10">
                  <ShoppingCart className="h-20 w-20" />
                </div>
                <h3 className="font-bold text-lg text-amber-400 mb-1">Pacote Simples</h3>
                <p className="text-zinc-300 text-xs mb-4">
                  Contém 5 figurinhas aleatórias para o seu álbum!
                </p>

                <button
                  type="button"
                  onClick={handleComprarPacotinho}
                  disabled={comprarMutation.isPending || saldo < precoLendacoins}
                  className={`w-full py-2.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all ${
                    saldo < precoLendacoins
                      ? 'bg-zinc-800 text-zinc-500 cursor-not-allowed'
                      : 'bg-amber-500 hover:bg-amber-400 text-black shadow-lg shadow-amber-500/20'
                  }`}
                >
                  {comprarMutation.isPending ? (
                    <Loader2 className="animate-spin h-5 w-5" />
                  ) : (
                    <>Comprar por 💰 {precoLendacoins}</>
                  )}
                </button>
                {saldo < precoLendacoins && (
                  <p className="text-red-400 text-xs mt-2.5">
                    Você não tem LendaCoins suficientes! Recarregue via Pix abaixo.
                  </p>
                )}
              </div>
            )}

            {/* SESSÃO PIX MERCADO PAGO */}
            <div className="w-full bg-zinc-900/80 border border-emerald-500/30 rounded-xl p-4 sm:p-5 space-y-4">
              {/* 1. Seleção dos 5 pacotes oficiais */}
              {!pacoteSelecionado && !recargaAtual && (
                <>
                  <div className="text-center">
                    <h3 className="text-emerald-400 font-bold text-base flex items-center justify-center gap-1.5">
                      <QrCode className="w-4 h-4" /> Recarregar LendaCoins via Pix
                    </h3>
                    <p className="text-zinc-400 text-xs mt-0.5">
                      Escolha um pacote oficial. A taxa de processamento é exibida antes do pagamento.
                    </p>
                  </div>

                  {!pixHabilitado && (
                    <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5 text-amber-400" />
                      <span>Recargas via Pix estão temporariamente desabilitadas pelo administrador.</span>
                    </div>
                  )}

                  {pacotesQ.isLoading ? (
                    <div className="py-6 text-center text-xs text-zinc-400">
                      <Loader2 className="w-5 h-5 animate-spin mx-auto mb-1 text-emerald-400" />
                      Carregando pacotes...
                    </div>
                  ) : (
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                      {pacotes.map((p) => (
                        <button
                          key={p.codigo}
                          type="button"
                          onClick={() => handleSelecionarPacote(p)}
                          disabled={!pixHabilitado}
                          className="text-left rounded-xl border border-emerald-500/30 bg-emerald-500/10 hover:bg-emerald-500/20 disabled:opacity-50 disabled:cursor-not-allowed p-3 transition-all group"
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold uppercase tracking-wide text-emerald-300">
                              {p.nome}
                            </span>
                            {p.codigo === 'popular' && (
                              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300">
                                <Sparkles className="w-2.5 h-2.5" /> Popular
                              </span>
                            )}
                          </div>
                          <div className="text-lg font-black text-white mt-0.5">
                            💰 {p.quantidade_lendacoins} <span className="text-xs font-semibold text-zinc-300">LendaCoins</span>
                          </div>
                          <div className="mt-1.5 text-[11px] text-zinc-400 flex items-center justify-between">
                            <span>Base: {centavosToBRL(p.valor_base_centavos)}</span>
                            <span className="font-bold text-emerald-300">
                              Total: {centavosToBRL(p.total_centavos)}
                            </span>
                          </div>
                        </button>
                      ))}
                    </div>
                  )}
                </>
              )}

              {/* 2. Resumo transparente antes de gerar Pix */}
              {pacoteSelecionado && !recargaAtual && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <button
                      type="button"
                      onClick={handleVoltarParaPacotes}
                      className="inline-flex items-center gap-1 text-xs text-zinc-400 hover:text-white"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Trocar pacote
                    </button>
                    <span className="text-xs font-bold text-emerald-400">Resumo da Compra</span>
                  </div>

                  <div className="rounded-xl bg-zinc-950/70 border border-zinc-800 p-4 space-y-2 text-sm">
                    <div className="flex justify-between">
                      <span className="text-zinc-400">Pacote {pacoteSelecionado.nome}</span>
                      <span className="font-bold text-amber-400">
                        {pacoteSelecionado.quantidade_lendacoins} LendaCoins
                      </span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400">Valor dos LendaCoins</span>
                      <span className="text-zinc-200">{centavosToBRL(pacoteSelecionado.valor_base_centavos)}</span>
                    </div>
                    <div className="flex justify-between text-xs">
                      <span className="text-zinc-400">Taxa de processamento</span>
                      <span className="text-zinc-200">{centavosToBRL(pacoteSelecionado.taxa_cliente_centavos)}</span>
                    </div>
                    <div className="border-t border-zinc-800 pt-2 flex justify-between items-center">
                      <span className="font-bold text-white">Total a pagar (Pix)</span>
                      <span className="text-lg font-black text-emerald-400">
                        {centavosToBRL(pacoteSelecionado.total_centavos)}
                      </span>
                    </div>
                  </div>

                  {erroCriacao && (
                    <div className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 text-red-400 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">Falha na criação da cobrança</p>
                        <p className="text-red-300/90 mt-0.5">{erroCriacao}</p>
                      </div>
                    </div>
                  )}

                  <button
                    type="button"
                    onClick={handleGerarPix}
                    disabled={criarRecargaMut.isPending}
                    className="w-full py-3 rounded-xl font-bold bg-emerald-500 hover:bg-emerald-400 disabled:opacity-60 text-black flex items-center justify-center gap-2 transition-colors"
                  >
                    {criarRecargaMut.isPending ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin" /> Gerando Pix...
                      </>
                    ) : (
                      <>
                        <QrCode className="w-4 h-4" /> Gerar Pix ({centavosToBRL(pacoteSelecionado.total_centavos)})
                      </>
                    )}
                  </button>
                </div>
              )}

              {/* 3. Estados da cobrança Pix gerada */}
              {recargaAtual && (
                <div className="space-y-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-mono text-zinc-400">{recargaAtual.codigo_recarga}</span>
                    <span className="text-zinc-300 font-semibold">
                      {recargaAtual.quantidade_lendacoins} LC · {centavosToBRL(recargaAtual.total_centavos)}
                    </span>
                  </div>

                  {(recargaAtual.status === 'pendente' || recargaAtual.status === 'criada') && (
                    <div className="space-y-3 text-center">
                      <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-500/30 text-amber-300 text-xs font-bold">
                        <Clock className="w-3.5 h-3.5 animate-pulse" />
                        Aguardando pagamento Pix
                      </div>

                      {!qrSrc && !recargaAtual.qr_code && (
                        <div className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-4 flex flex-col items-center gap-2 text-xs text-zinc-400">
                          <Loader2 className="w-6 h-6 animate-spin text-emerald-400" />
                          <span>Gerando QR Code Pix no Mercado Pago... aguarde alguns segundos.</span>
                        </div>
                      )}

                      {qrSrc && (
                        <div className="bg-white p-3 rounded-xl inline-block mx-auto shadow-md">
                          <img
                            src={qrSrc}
                            alt="QR Code Pix"
                            className="w-44 h-44 object-contain"
                          />
                        </div>
                      )}

                      {recargaAtual.qr_code && (
                        <div className="space-y-1.5 text-left">
                          <label className="text-[11px] text-zinc-400 font-medium">
                            Pix Copia e Cola
                          </label>
                          <div className="flex gap-2">
                            <input
                              type="text"
                              readOnly
                              value={recargaAtual.qr_code}
                              className="flex-1 bg-zinc-950 border border-zinc-700 rounded-lg px-2.5 py-2 text-xs font-mono text-zinc-200 truncate"
                            />
                            <button
                              type="button"
                              onClick={() => handleCopiarPix(recargaAtual.qr_code!)}
                              className="px-3 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold inline-flex items-center gap-1 shrink-0"
                            >
                              {copiado ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                              {copiado ? 'Copiado' : 'Copiar'}
                            </button>
                          </div>
                        </div>
                      )}

                      {recargaAtual.ticket_url && (
                        <a
                          href={recargaAtual.ticket_url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300 underline"
                        >
                          <ExternalLink className="w-3.5 h-3.5" /> Abrir página do Pix no Mercado Pago
                        </a>
                      )}

                      {recargaAtual.expira_em && (
                        <p className="text-[11px] text-zinc-500">
                          Expira em: {fmtData(recargaAtual.expira_em)}
                        </p>
                      )}

                      <div className="flex flex-col sm:flex-row gap-2 pt-1">
                        <button
                          type="button"
                          onClick={() => recargaStatusQ.refetch()}
                          disabled={recargaStatusQ.isFetching}
                          className="flex-1 py-2 px-3 rounded-lg bg-cyan-500/20 border border-cyan-500/40 hover:bg-cyan-500/30 text-cyan-300 text-xs font-bold inline-flex items-center justify-center gap-1.5"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${recargaStatusQ.isFetching ? 'animate-spin' : ''}`} />
                          Verificar pagamento
                        </button>
                        <button
                          type="button"
                          onClick={() => cancelarRecargaMut.mutate(recargaAtual.id)}
                          disabled={cancelarRecargaMut.isPending}
                          className="py-2 px-3 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold"
                        >
                          Cancelar cobrança
                        </button>
                      </div>
                    </div>
                  )}

                  {recargaAtual.status === 'aprovada' && (
                    <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/15 p-4 text-center space-y-2">
                      <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto" />
                      <h4 className="font-bold text-base text-emerald-300">Pagamento aprovado!</h4>
                      <p className="text-xs text-zinc-200">
                        +{recargaAtual.quantidade_lendacoins} LendaCoins foram creditados na sua carteira.
                      </p>
                      <button
                        type="button"
                        onClick={handleVoltarParaPacotes}
                        className="mt-2 px-4 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-black text-xs font-bold"
                      >
                        Comprar pacotinho na Lojinha
                      </button>
                    </div>
                  )}

                  {recargaAtual.status === 'expirada' && (
                    <div className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-4 text-center space-y-2">
                      <Clock className="w-9 h-9 text-amber-400 mx-auto" />
                      <h4 className="font-bold text-sm text-amber-300">Pagamento expirado</h4>
                      <p className="text-xs text-zinc-300">
                        O prazo do QR Code expirou sem confirmação. Gere uma nova cobrança se desejar recarregar.
                      </p>
                      <button
                        type="button"
                        onClick={handleVoltarParaPacotes}
                        className="mt-1 px-4 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-black text-xs font-bold"
                      >
                        Gerar novo Pix
                      </button>
                    </div>
                  )}

                  {(recargaAtual.status === 'cancelada' || recargaAtual.status === 'rejeitada') && (
                    <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-center space-y-2">
                      <XCircle className="w-9 h-9 text-red-400 mx-auto" />
                      <h4 className="font-bold text-sm text-red-300">
                        {recargaAtual.status === 'cancelada' ? 'Pagamento cancelado' : 'Pagamento rejeitado'}
                      </h4>
                      <p className="text-xs text-zinc-300">
                        Nenhuma moeda foi creditada para esta cobrança.
                      </p>
                      <button
                        type="button"
                        onClick={handleVoltarParaPacotes}
                        className="mt-1 px-4 py-2 rounded-lg bg-zinc-700 hover:bg-zinc-600 text-white text-xs font-bold"
                      >
                        Escolher pacote
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
