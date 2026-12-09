// Arquivo: src/features/financeiro/api/recargasApi.ts
import { useEffect } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import api from '@/api';
import { getApiErrorMessage } from '@/utils/errorHandling';

export type StatusRecarga =
  | 'criada'
  | 'pendente'
  | 'aprovada'
  | 'expirada'
  | 'cancelada'
  | 'rejeitada'
  | 'reembolsada'
  | 'contestada'
  | 'erro_criacao';

export interface PacoteRecarga {
  codigo: string;
  nome: string;
  quantidade_lendacoins: number;
  valor_base_centavos: number;
  taxa_cliente_centavos: number;
  total_centavos: number;
  taxa_bps: number;
  taxa_fixa_centavos: number;
  moeda: string;
}

export interface PacotesResponse {
  pix_habilitado: boolean;
  ambiente: 'sandbox' | 'production';
  moeda: string;
  pacotes: PacoteRecarga[];
}

export interface RecargaPix {
  id: number;
  codigo_recarga: string;
  pacote_codigo: string;
  pacote_nome: string;
  quantidade_lendacoins: number;
  valor_base_centavos: number;
  taxa_cliente_centavos: number;
  total_centavos: number;
  moeda: string;
  gateway: string;
  status: StatusRecarga;
  status_gateway?: string | null;
  qr_code?: string | null;
  qr_code_base64?: string | null;
  ticket_url?: string | null;
  creditado: boolean;
  criado_em: string;
  aprovado_em?: string | null;
  expira_em?: string | null;
}

export interface MovimentacaoCarteira {
  id: number;
  tipo: string;
  direcao: 'credito' | 'debito';
  valor_lendacoins: number;
  saldo_anterior: number;
  saldo_posterior: number;
  referencia_tipo?: string | null;
  referencia_id?: string | null;
  descricao: string;
  criado_em: string;
  recarga?: {
    codigo_recarga: string;
    pacote_nome: string;
    quantidade_lendacoins: number;
    valor_base_centavos: number;
    taxa_cliente_centavos: number;
    total_centavos: number;
    status: StatusRecarga;
  } | null;
}

export interface ExtratoCarteiraResponse {
  carteira: {
    usuario_id: number;
    saldo: string;
    saldo_numero: number;
    lucro_prejuizo_total: string;
  };
  movimentacoes: MovimentacaoCarteira[];
}

export interface AdminRecargaItem extends RecargaPix {
  usuario_id: number;
  usuario_username?: string | null;
  usuario_email?: string | null;
  jogador_id?: number | null;
  jogador_nome?: string | null;
  taxa_bps_snapshot: number;
  taxa_fixa_centavos_snapshot: number;
  tarifa_gateway_centavos?: number | null;
  valor_liquido_centavos?: number | null;
  ambiente: string;
  mp_order_id?: string | null;
  mp_payment_id?: string | null;
  external_reference: string;
  status_detail_gateway?: string | null;
}

export interface AdminRecargasKpis {
  qtd_aprovadas: number;
  total_lendacoins_aprovados: number;
  total_recebido_centavos: number;
  total_pacotes_centavos: number;
  total_taxas_compradores_centavos: number;
  total_tarifas_gateway_centavos: number;
  total_liquido_centavos: number;
  qtd_pendentes: number;
  total_pendente_centavos: number;
}

export interface AdminRecargaDetalhe extends AdminRecargaItem {
  webhook_eventos: Array<{
    id: number;
    gateway: string;
    action?: string | null;
    topic?: string | null;
    assinatura_valida: boolean;
    status_processamento: string;
    mensagem?: string | null;
    recebido_em: string;
    processado_em?: string | null;
  }>;
}

export const centavosToBRL = (centavos: number | null | undefined): string => {
  const v = Number(centavos ?? 0) / 100;
  return v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
};

export function usePacotesRecarga(enabled = true) {
  return useQuery<PacotesResponse>({
    queryKey: ['financeiro', 'pacotes'],
    queryFn: async () => (await api.get('/financeiro/pacotes')).data,
    enabled,
    staleTime: 30_000,
  });
}

export function useExtratoCarteira(enabled = true) {
  return useQuery<ExtratoCarteiraResponse>({
    queryKey: ['financeiro', 'extrato'],
    queryFn: async () => (await api.get('/financeiro/extrato')).data,
    enabled,
  });
}

export function useMinhasRecargas(enabled = true) {
  return useQuery<RecargaPix[]>({
    queryKey: ['financeiro', 'minhas-recargas'],
    queryFn: async () => (await api.get('/financeiro/recargas')).data,
    enabled,
  });
}

export function useCriarRecarga() {
  const qc = useQueryClient();
  return useMutation<
    { message: string; recarga: RecargaPix },
    AxiosError<{ message?: string }>,
    { pacote_codigo: string; client_request_key?: string }
  >({
    mutationFn: async (payload) => (await api.post('/financeiro/recargas', payload)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['financeiro', 'minhas-recargas'] });
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Falha ao gerar cobrança Pix.'));
    },
  });
}

export function useConsultarRecarga(recargaId: number | null, enabled = true) {
  const qc = useQueryClient();
  const query = useQuery<RecargaPix>({
    queryKey: ['financeiro', 'recarga', recargaId],
    queryFn: async () => (await api.get(`/financeiro/recargas/${recargaId}`)).data,
    enabled: enabled && !!recargaId,
    refetchInterval: (q) => {
      const status = q.state.data?.status;
      return status === 'pendente' || status === 'criada' ? 4000 : false;
    },
  });

  useEffect(() => {
    if (query.data?.status === 'aprovada') {
      qc.invalidateQueries({ queryKey: ['bets_carteira'] });
      qc.invalidateQueries({ queryKey: ['financeiro', 'extrato'] });
      qc.invalidateQueries({ queryKey: ['financeiro', 'minhas-recargas'] });
    }
  }, [query.data?.status, qc]);

  return query;
}

export function useCancelarRecarga() {
  const qc = useQueryClient();
  return useMutation<
    { message: string; recarga: RecargaPix },
    AxiosError<{ message?: string }>,
    number
  >({
    mutationFn: async (recargaId) =>
      (await api.post(`/financeiro/recargas/${recargaId}/cancelar`)).data,
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['financeiro', 'recarga', res.recarga.id] });
      qc.invalidateQueries({ queryKey: ['financeiro', 'minhas-recargas'] });
      toast.info('Cobrança Pix cancelada.');
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, 'Não foi possível cancelar a recarga.'));
    },
  });
}

export function useAdminRecargas(filtros: {
  data_inicio?: string;
  data_fim?: string;
  status?: string;
  usuario?: string;
}, enabled = true) {
  return useQuery<{ kpis: AdminRecargasKpis; recargas: AdminRecargaItem[] }>({
    queryKey: ['admin', 'financeiro', 'recargas', filtros],
    queryFn: async () =>
      (
        await api.get('/admin/financeiro/recargas', {
          params: {
            ...(filtros.data_inicio ? { data_inicio: filtros.data_inicio } : {}),
            ...(filtros.data_fim ? { data_fim: filtros.data_fim } : {}),
            ...(filtros.status && filtros.status !== 'all' ? { status: filtros.status } : {}),
            ...(filtros.usuario ? { usuario: filtros.usuario } : {}),
          },
        })
      ).data,
    enabled,
  });
}

export function useAdminDetalheRecarga(recargaId: number | null) {
  return useQuery<AdminRecargaDetalhe>({
    queryKey: ['admin', 'financeiro', 'recarga', recargaId],
    queryFn: async () => (await api.get(`/admin/financeiro/recargas/${recargaId}`)).data,
    enabled: !!recargaId,
  });
}
