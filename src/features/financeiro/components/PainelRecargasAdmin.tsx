// Arquivo: src/features/financeiro/components/PainelRecargasAdmin.tsx
import * as React from 'react';
import { useState } from 'react';
import {
  Coins,
  CheckCircle2,
  Clock,
  RefreshCw,
  Search,
  Eye,
  XCircle,
  AlertTriangle,
  Receipt,
  ShieldCheck,
} from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/Dialog';
import { parseApiDate } from '@/lib/utils';
import {
  centavosToBRL,
  useAdminDetalheRecarga,
  useAdminRecargas,
  type AdminRecargaItem,
} from '../api/recargasApi';

const fmtData = (iso?: string | null) => {
  const dt = parseApiDate(iso);
  if (!dt) return '—';
  return dt.toLocaleString('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const STATUS_BADGES: Record<string, { label: string; cls: string }> = {
  aprovada: { label: 'Aprovada', cls: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30' },
  pendente: { label: 'Pendente', cls: 'bg-amber-500/15 text-amber-300 border-amber-500/30' },
  criada: { label: 'Criada', cls: 'bg-slate-500/15 text-slate-300 border-slate-500/30' },
  expirada: { label: 'Expirada', cls: 'bg-orange-500/15 text-orange-300 border-orange-500/30' },
  cancelada: { label: 'Cancelada', cls: 'bg-zinc-600/20 text-zinc-300 border-zinc-500/30' },
  rejeitada: { label: 'Rejeitada', cls: 'bg-red-500/15 text-red-300 border-red-500/30' },
  reembolsada: { label: 'Reembolsada', cls: 'bg-purple-500/15 text-purple-300 border-purple-500/30' },
  contestada: { label: 'Contestada', cls: 'bg-rose-500/15 text-rose-300 border-rose-500/30' },
  erro_criacao: { label: 'Erro Criação', cls: 'bg-red-500/20 text-red-300 border-red-500/40' },
};

export const PainelRecargasAdmin: React.FC = () => {
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');
  const [status, setStatus] = useState('all');
  const [usuario, setUsuario] = useState('');
  const [detalheId, setDetalheId] = useState<number | null>(null);

  const query = useAdminRecargas({
    data_inicio: dataInicio || undefined,
    data_fim: dataFim || undefined,
    status,
    usuario: usuario.trim() || undefined,
  });

  const detalheQ = useAdminDetalheRecarga(detalheId);
  const kpis = query.data?.kpis;
  const recargas = query.data?.recargas ?? [];

  return (
    <div className="space-y-6">
      {/* KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <KpiCard
          label="LendaCoins Aprovados"
          value={`${kpis?.total_lendacoins_aprovados ?? 0} LC`}
          sub={`${kpis?.qtd_aprovadas ?? 0} transações aprovadas`}
          cor="amber"
          icon={<Coins className="w-4 h-4" />}
        />
        <KpiCard
          label="Total Recebido (Compradores)"
          value={centavosToBRL(kpis?.total_recebido_centavos)}
          sub={`Base pacotes: ${centavosToBRL(kpis?.total_pacotes_centavos)}`}
          cor="green"
          icon={<CheckCircle2 className="w-4 h-4" />}
        />
        <KpiCard
          label="Taxas Cobradas"
          value={centavosToBRL(kpis?.total_taxas_compradores_centavos)}
          sub={`Tarifa MP: ${centavosToBRL(kpis?.total_tarifas_gateway_centavos)}`}
          cor="cyan"
          icon={<Receipt className="w-4 h-4" />}
        />
        <KpiCard
          label="Valor Líquido Recebido"
          value={centavosToBRL(kpis?.total_liquido_centavos)}
          sub={`Pendentes: ${kpis?.qtd_pendentes ?? 0} (${centavosToBRL(kpis?.total_pendente_centavos)})`}
          cor="emerald"
          icon={<Clock className="w-4 h-4" />}
        />
      </div>

      {/* Filtros */}
      <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 p-4 grid grid-cols-1 sm:grid-cols-5 gap-3 items-end">
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Data início</label>
          <input
            type="date"
            value={dataInicio}
            onChange={(e) => setDataInicio(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Data fim</label>
          <input
            type="date"
            value={dataFim}
            onChange={(e) => setDataFim(e.target.value)}
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
          />
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            aria-label="Filtrar por status"
            className="w-full rounded-lg bg-slate-950 border border-slate-700 px-2.5 py-2 text-xs text-white"
          >
            <option value="all">Todos</option>
            <option value="aprovada">Aprovada</option>
            <option value="pendente">Pendente</option>
            <option value="expirada">Expirada</option>
            <option value="cancelada">Cancelada</option>
            <option value="rejeitada">Rejeitada</option>
            <option value="reembolsada">Reembolsada</option>
            <option value="contestada">Contestada</option>
            <option value="erro_criacao">Erro criação</option>
          </select>
        </div>
        <div>
          <label className="block text-[11px] text-slate-400 mb-1">Usuário / Código</label>
          <div className="relative">
            <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2.5" />
            <input
              type="text"
              placeholder="Nome, user, REC-..."
              value={usuario}
              onChange={(e) => setUsuario(e.target.value)}
              className="w-full rounded-lg bg-slate-950 border border-slate-700 pl-8 pr-2.5 py-2 text-xs text-white"
            />
          </div>
        </div>
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => query.refetch()}
            className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 px-3 py-2 text-xs font-semibold text-white"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${query.isFetching ? 'animate-spin' : ''}`} />
            Atualizar
          </button>
        </div>
      </div>

      {/* Tabela */}
      <div className="rounded-xl border border-slate-700/50 bg-slate-900/50 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-700/50 flex items-center justify-between">
          <h2 className="text-sm font-semibold text-slate-200">
            Recargas de LendaCoins ({recargas.length})
          </h2>
          <span className="text-[11px] text-slate-500">
            Tarifas e totais preservam o snapshot de cada compra
          </span>
        </div>

        {query.isLoading ? (
          <div className="p-8 text-center text-slate-400 text-sm">Carregando recargas...</div>
        ) : query.isError ? (
          <div className="p-8 text-center text-red-400 text-sm flex flex-col items-center gap-2">
            <AlertTriangle className="w-6 h-6" />
            Não foi possível carregar o relatório financeiro.
          </div>
        ) : recargas.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">
            <XCircle className="w-7 h-7 mx-auto mb-2 opacity-30" />
            Nenhuma recarga encontrada para os filtros selecionados.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-xs">
              <thead>
                <tr className="border-b border-slate-700/50 text-left text-slate-400">
                  <th className="px-3 py-2.5 font-medium">Jogador / Usuário</th>
                  <th className="px-3 py-2.5 font-medium">Recarga</th>
                  <th className="px-3 py-2.5 font-medium text-right">Moedas</th>
                  <th className="px-3 py-2.5 font-medium text-right">Base</th>
                  <th className="px-3 py-2.5 font-medium text-right">Taxa</th>
                  <th className="px-3 py-2.5 font-medium text-right">Total</th>
                  <th className="px-3 py-2.5 font-medium text-center">Status</th>
                  <th className="px-3 py-2.5 font-medium">Data</th>
                  <th className="px-3 py-2.5 font-medium">Gateway</th>
                  <th className="px-3 py-2.5 font-medium text-center">Ações</th>
                </tr>
              </thead>
              <tbody>
                {recargas.map((r: AdminRecargaItem) => {
                  const st = STATUS_BADGES[r.status] ?? {
                    label: r.status,
                    cls: 'bg-slate-700/30 text-slate-300 border-slate-600',
                  };
                  return (
                    <tr
                      key={r.id}
                      className="border-b border-slate-800/60 hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-3 py-2.5">
                        <p className="text-slate-100 font-semibold">
                          {r.jogador_nome || r.usuario_username || `Usuário #${r.usuario_id}`}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          @{r.usuario_username} {r.usuario_email ? `· ${r.usuario_email}` : ''}
                        </p>
                      </td>
                      <td className="px-3 py-2.5 font-mono text-slate-300">
                        {r.codigo_recarga}
                        <p className="text-[10px] text-slate-500 font-sans">{r.pacote_nome}</p>
                      </td>
                      <td className="px-3 py-2.5 text-right font-bold text-amber-400 whitespace-nowrap">
                        {r.quantidade_lendacoins} LC
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-300 whitespace-nowrap">
                        {centavosToBRL(r.valor_base_centavos)}
                      </td>
                      <td className="px-3 py-2.5 text-right text-slate-400 whitespace-nowrap">
                        {centavosToBRL(r.taxa_cliente_centavos)}
                      </td>
                      <td className="px-3 py-2.5 text-right font-semibold text-white whitespace-nowrap">
                        {centavosToBRL(r.total_centavos)}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <span className={`inline-block px-2 py-0.5 rounded-full border text-[10px] font-bold ${st.cls}`}>
                          {st.label}
                        </span>
                      </td>
                      <td className="px-3 py-2.5 text-slate-400 whitespace-nowrap">
                        {fmtData(r.aprovado_em ?? r.criado_em)}
                      </td>
                      <td className="px-3 py-2.5 text-slate-400 capitalize">
                        {r.gateway}
                      </td>
                      <td className="px-3 py-2.5 text-center">
                        <button
                          type="button"
                          onClick={() => setDetalheId(r.id)}
                          className="inline-flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 text-[11px] font-medium"
                        >
                          <Eye className="w-3 h-3" /> Detalhes
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Modal de Detalhes */}
      <Dialog open={detalheId !== null} onOpenChange={(o) => !o && setDetalheId(null)}>
        <DialogContent className="sm:max-w-lg max-h-[85vh] overflow-y-auto bg-[#0a1628] border-slate-700 text-white">
          <DialogHeader>
            <DialogTitle className="text-lg font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              Detalhes da Recarga {detalheQ.data?.codigo_recarga ?? ''}
            </DialogTitle>
          </DialogHeader>

          {detalheQ.isLoading ? (
            <div className="py-8 text-center text-slate-400 text-sm">Carregando detalhes...</div>
          ) : detalheQ.data ? (
            <div className="space-y-4 text-xs">
              <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 grid grid-cols-2 gap-2">
                <div>
                  <span className="text-slate-400 block">Usuário / Jogador</span>
                  <span className="font-semibold text-white">
                    {detalheQ.data.jogador_nome || detalheQ.data.usuario_username}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Status</span>
                  <span className="font-bold uppercase text-emerald-400">{detalheQ.data.status}</span>
                </div>
                <div>
                  <span className="text-slate-400 block">Pacote / Moedas</span>
                  <span className="font-bold text-amber-400">
                    {detalheQ.data.pacote_nome} ({detalheQ.data.quantidade_lendacoins} LC)
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Gateway / Ambiente</span>
                  <span className="text-slate-200">
                    {detalheQ.data.gateway} ({detalheQ.data.ambiente})
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Order ID</span>
                  <span className="font-mono text-slate-300 break-all">
                    {detalheQ.data.mp_order_id || '—'}
                  </span>
                </div>
                <div>
                  <span className="text-slate-400 block">Payment ID</span>
                  <span className="font-mono text-slate-300 break-all">
                    {detalheQ.data.mp_payment_id || '—'}
                  </span>
                </div>
              </div>

              <div className="rounded-lg bg-slate-900/70 border border-slate-800 p-3 space-y-1.5">
                <p className="font-semibold text-slate-200 mb-1">Detalhamento Financeiro</p>
                <div className="flex justify-between">
                  <span className="text-slate-400">Valor-base do pacote</span>
                  <span>{centavosToBRL(detalheQ.data.valor_base_centavos)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-400">
                    Taxa cobrada do comprador (snapshot: {detalheQ.data.taxa_bps_snapshot} bps +{' '}
                    {centavosToBRL(detalheQ.data.taxa_fixa_centavos_snapshot)})
                  </span>
                  <span>{centavosToBRL(detalheQ.data.taxa_cliente_centavos)}</span>
                </div>
                <div className="flex justify-between font-bold text-white border-t border-slate-800 pt-1">
                  <span>Total pago pelo comprador</span>
                  <span>{centavosToBRL(detalheQ.data.total_centavos)}</span>
                </div>
                <div className="flex justify-between text-slate-400">
                  <span>Tarifa real do Mercado Pago</span>
                  <span>
                    {detalheQ.data.tarifa_gateway_centavos != null
                      ? centavosToBRL(detalheQ.data.tarifa_gateway_centavos)
                      : 'Não informada pelo gateway'}
                  </span>
                </div>
                <div className="flex justify-between font-bold text-emerald-400">
                  <span>Valor líquido</span>
                  <span>
                    {detalheQ.data.valor_liquido_centavos != null
                      ? centavosToBRL(detalheQ.data.valor_liquido_centavos)
                      : '—'}
                  </span>
                </div>
              </div>

              <div>
                <p className="font-semibold text-slate-200 mb-1.5">
                  Eventos Webhook ({detalheQ.data.webhook_eventos.length})
                </p>
                {detalheQ.data.webhook_eventos.length === 0 ? (
                  <p className="text-slate-500">Nenhum evento webhook registrado.</p>
                ) : (
                  <div className="space-y-1.5">
                    {detalheQ.data.webhook_eventos.map((ev) => (
                      <div
                        key={ev.id}
                        className="rounded border border-slate-800 bg-slate-950/60 px-2.5 py-2 flex items-center justify-between gap-2"
                      >
                        <div>
                          <p className="text-slate-200 font-medium">
                            {ev.topic || 'order'} · {ev.action || 'notificação'}
                          </p>
                          <p className="text-[11px] text-slate-500">{ev.mensagem || ev.status_processamento}</p>
                        </div>
                        <div className="text-right">
                          <span className="text-[10px] font-bold text-emerald-400 block">
                            {ev.status_processamento}
                          </span>
                          <span className="text-[10px] text-slate-500">{fmtData(ev.recebido_em)}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>
          ) : null}
        </DialogContent>
      </Dialog>
    </div>
  );
};

const KPI_CORES: Record<string, string> = {
  amber: 'border-amber-500/30 bg-amber-500/5 text-amber-400',
  green: 'border-green-500/30 bg-green-500/5 text-green-400',
  cyan: 'border-cyan-500/30 bg-cyan-500/5 text-cyan-400',
  emerald: 'border-emerald-500/30 bg-emerald-500/5 text-emerald-400',
};

const KpiCard: React.FC<{
  label: string;
  value: string;
  sub: string;
  cor: string;
  icon: React.ReactNode;
}> = ({ label, value, sub, cor, icon }) => (
  <div className={`rounded-xl border p-3.5 ${KPI_CORES[cor] ?? KPI_CORES.green}`}>
    <div className="flex items-center gap-1.5 text-[11px] font-semibold mb-1.5">
      {icon}
      <span className="truncate">{label}</span>
    </div>
    <p className="text-lg font-black text-white">{value}</p>
    <p className="text-[11px] text-slate-400 mt-0.5 truncate">{sub}</p>
  </div>
);
