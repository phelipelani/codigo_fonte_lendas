// Arquivo: src/features/financeiro/__tests__/FinanceiroLendaCoins.test.tsx
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { LojinhaModal } from '@/features/album/components/LojinhaModal';
import { FinanceiroPage } from '../routes/FinanceiroPage';
import api from '@/api';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

const createClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

const PACOTES_MOCK = {
  pix_habilitado: true,
  ambiente: 'sandbox',
  moeda: 'BRL',
  pacotes: [
    { codigo: 'inicial', nome: 'Inicial', quantidade_lendacoins: 75, valor_base_centavos: 200, taxa_cliente_centavos: 2, total_centavos: 202, taxa_bps: 99, taxa_fixa_centavos: 0, moeda: 'BRL' },
    { codigo: 'basico', nome: 'Básico', quantidade_lendacoins: 150, valor_base_centavos: 400, taxa_cliente_centavos: 4, total_centavos: 404, taxa_bps: 99, taxa_fixa_centavos: 0, moeda: 'BRL' },
    { codigo: 'intermediario', nome: 'Intermediário', quantidade_lendacoins: 300, valor_base_centavos: 800, taxa_cliente_centavos: 8, total_centavos: 808, taxa_bps: 99, taxa_fixa_centavos: 0, moeda: 'BRL' },
    { codigo: 'popular', nome: 'Popular', quantidade_lendacoins: 375, valor_base_centavos: 1000, taxa_cliente_centavos: 10, total_centavos: 1010, taxa_bps: 99, taxa_fixa_centavos: 0, moeda: 'BRL' },
    { codigo: 'premium', nome: 'Premium', quantidade_lendacoins: 750, valor_base_centavos: 2000, taxa_cliente_centavos: 20, total_centavos: 2020, taxa_bps: 99, taxa_fixa_centavos: 0, moeda: 'BRL' },
  ],
};

describe('Módulo Financeiro LendaCoins (Lojinha Pix + Extrato + Admin)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. LojinhaModal exibe saldo 47.30, 5 pacotes oficiais, resumo, QR Code Pix e estado aprovado', async () => {
    let recargaStatusCall = 0;
    (api.get as any).mockImplementation((url: string) => {
      if (url === '/bets/carteira') {
        return Promise.resolve({ data: { usuario_id: 1, saldo: '47.30', lucro_prejuizo_total: '0.00' } });
      }
      if (url === '/financeiro/pacotes') {
        return Promise.resolve({ data: PACOTES_MOCK });
      }
      if (url === '/financeiro/recargas/10') {
        recargaStatusCall++;
        return Promise.resolve({
          data: {
            id: 10,
            codigo_recarga: 'REC-TEST001',
            pacote_codigo: 'inicial',
            pacote_nome: 'Inicial',
            quantidade_lendacoins: 75,
            valor_base_centavos: 200,
            taxa_cliente_centavos: 2,
            total_centavos: 202,
            moeda: 'BRL',
            gateway: 'mercadopago',
            status: recargaStatusCall >= 2 ? 'aprovada' : 'pendente',
            qr_code: '000201PIXTESTE75LC',
            qr_code_base64: 'ZmFrZV9xcg==',
            ticket_url: 'https://www.mercadopago.com.br/payments/PAY1/ticket',
            creditado: recargaStatusCall >= 2,
            criado_em: '2026-12-05 10:00:00',
            expira_em: '2026-12-05 10:30:00',
          },
        });
      }
      if (url === '/financeiro/extrato') {
        return Promise.resolve({
          data: {
            carteira: { usuario_id: 1, saldo: '122.30', saldo_numero: 122.3, lucro_prejuizo_total: '0.00' },
            movimentacoes: [
              {
                id: 1,
                tipo: 'recarga_pix',
                direcao: 'credito',
                valor_lendacoins: 75,
                saldo_anterior: 47.3,
                saldo_posterior: 122.3,
                descricao: 'Recarga Pix REC-TEST001',
                criado_em: '2026-12-05 10:01:00',
                recarga: {
                  codigo_recarga: 'REC-TEST001',
                  pacote_nome: 'Inicial',
                  quantidade_lendacoins: 75,
                  valor_base_centavos: 200,
                  taxa_cliente_centavos: 2,
                  total_centavos: 202,
                  status: 'aprovada',
                },
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    (api.post as any).mockResolvedValueOnce({
      data: {
        message: 'Cobrança Pix gerada com sucesso!',
        recarga: {
          id: 10,
          codigo_recarga: 'REC-TEST001',
          pacote_codigo: 'inicial',
          pacote_nome: 'Inicial',
          quantidade_lendacoins: 75,
          valor_base_centavos: 200,
          taxa_cliente_centavos: 2,
          total_centavos: 202,
          moeda: 'BRL',
          gateway: 'mercadopago',
          status: 'pendente',
          qr_code: '000201PIXTESTE75LC',
          qr_code_base64: 'ZmFrZV9xcg==',
          ticket_url: 'https://www.mercadopago.com.br/payments/PAY1/ticket',
          creditado: false,
          criado_em: '2026-12-05 10:00:00',
          expira_em: '2026-12-05 10:30:00',
        },
      },
    });

    render(
      <QueryClientProvider client={createClient()}>
        <MemoryRouter>
          <LojinhaModal isOpen={true} onClose={vi.fn()} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/47\.30/)).toBeInTheDocument();
    expect(await screen.findByRole('button', { name: /Inicial/i })).toHaveTextContent('75');
    expect(screen.getByRole('button', { name: /Básico/i })).toHaveTextContent('150');
    expect(screen.getByRole('button', { name: /Intermediário/i })).toHaveTextContent('300');
    expect(screen.getByRole('button', { name: /Popular/i })).toHaveTextContent('375');
    expect(screen.getByRole('button', { name: /Premium/i })).toHaveTextContent('750');

    // Seleciona pacote Inicial (75 LendaCoins) -> Resumo
    fireEvent.click(screen.getByRole('button', { name: /Inicial/i }));
    expect(await screen.findByText(/Resumo da Compra/i)).toBeInTheDocument();
    expect(screen.getByText(/Valor dos LendaCoins/i)).toBeInTheDocument();
    expect(screen.getByText(/Taxa de processamento/i)).toBeInTheDocument();

    // Gera Pix
    fireEvent.click(screen.getByRole('button', { name: /Gerar Pix/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/financeiro/recargas',
        expect.objectContaining({ pacote_codigo: 'inicial' })
      );
    });

    expect(await screen.findByAltText('QR Code Pix')).toBeInTheDocument();
    expect(screen.getByDisplayValue('000201PIXTESTE75LC')).toBeInTheDocument();

    // Verifica pagamento -> aprova
    fireEvent.click(screen.getByRole('button', { name: /Verificar pagamento/i }));
    expect(await screen.findByText(/Pagamento aprovado!/i)).toBeInTheDocument();

    // Abre aba Extrato e valida historico
    fireEvent.click(screen.getByRole('button', { name: /Extrato/i }));
    expect(await screen.findByText(/Recarga Pix REC-TEST001/i)).toBeInTheDocument();
  });

  it('2. FinanceiroPage exibe painel administrativo com KPIs, filtros, tabela e detalhes', async () => {
    (api.get as any).mockImplementation((url: string) => {
      if (url === '/mp/status') {
        return Promise.resolve({ data: { conectado: false } });
      }
      if (url === '/admin/financeiro/recargas') {
        return Promise.resolve({
          data: {
            kpis: {
              qtd_aprovadas: 2,
              total_lendacoins_aprovados: 225,
              total_recebido_centavos: 606,
              total_pacotes_centavos: 600,
              total_taxas_compradores_centavos: 6,
              total_tarifas_gateway_centavos: 6,
              total_liquido_centavos: 600,
              qtd_pendentes: 1,
              total_pendente_centavos: 808,
            },
            recargas: [
              {
                id: 10,
                codigo_recarga: 'REC-ADM001',
                usuario_id: 5,
                usuario_username: 'phelipe',
                usuario_email: 'phelipe@test.local',
                jogador_id: 1,
                jogador_nome: 'Phelipe Lenda',
                pacote_codigo: 'basico',
                pacote_nome: 'Básico',
                quantidade_lendacoins: 150,
                valor_base_centavos: 400,
                taxa_bps_snapshot: 99,
                taxa_fixa_centavos_snapshot: 0,
                taxa_cliente_centavos: 4,
                total_centavos: 404,
                tarifa_gateway_centavos: 4,
                valor_liquido_centavos: 400,
                moeda: 'BRL',
                gateway: 'mercadopago',
                ambiente: 'sandbox',
                mp_order_id: 'ORD_ADM_1',
                mp_payment_id: 'PAY_ADM_1',
                external_reference: 'ext_1',
                status: 'aprovada',
                creditado: true,
                criado_em: '2026-12-05 10:00:00',
              },
            ],
          },
        });
      }
      if (url === '/admin/financeiro/recargas/10') {
        return Promise.resolve({
          data: {
            id: 10,
            codigo_recarga: 'REC-ADM001',
            usuario_id: 5,
            usuario_username: 'phelipe',
            jogador_nome: 'Phelipe Lenda',
            pacote_nome: 'Básico',
            quantidade_lendacoins: 150,
            valor_base_centavos: 400,
            taxa_bps_snapshot: 99,
            taxa_fixa_centavos_snapshot: 0,
            taxa_cliente_centavos: 4,
            total_centavos: 404,
            tarifa_gateway_centavos: 4,
            valor_liquido_centavos: 400,
            moeda: 'BRL',
            gateway: 'mercadopago',
            ambiente: 'sandbox',
            mp_order_id: 'ORD_ADM_1',
            mp_payment_id: 'PAY_ADM_1',
            external_reference: 'ext_1',
            status: 'aprovada',
            creditado: true,
            criado_em: '2026-12-05 10:00:00',
            webhook_eventos: [
              {
                id: 99,
                gateway: 'mercadopago',
                action: 'order.processed',
                topic: 'order',
                assinatura_valida: true,
                status_processamento: 'processado',
                mensagem: 'Pagamento aprovado e LendaCoins creditados',
                recebido_em: '2026-12-05 10:00:30',
              },
            ],
          },
        });
      }
      return Promise.resolve({ data: {} });
    });

    render(
      <QueryClientProvider client={createClient()}>
        <MemoryRouter>
          <FinanceiroPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(await screen.findByText(/225 LC/)).toBeInTheDocument();
    expect(screen.getByText(/2 transações aprovadas/)).toBeInTheDocument();
    expect(screen.getByText('REC-ADM001')).toBeInTheDocument();
    expect(screen.getByText('Phelipe Lenda')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Detalhes/i }));
    expect(await screen.findByText(/Detalhes da Recarga REC-ADM001/i)).toBeInTheDocument();
    expect(await screen.findByText(/ORD_ADM_1/)).toBeInTheDocument();
  });
});
