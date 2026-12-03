// Arquivo: src/features/auth/__tests__/CadastroEVinculacao.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { CadastroPage } from '../routes/CadastroPage';
import PerfilPage from '@/features/perfil/routes/PerfilPage';
import { JogadorCard } from '@/features/jogadores/components/JogadorCard';
import api from '@/api';
import { useAuthStore } from '@/store/useAuthStore';
import type { Jogador } from '@/@types';

const mockNavigate = vi.fn();
vi.mock('react-router-dom', async () => {
  const actual = await vi.importActual<typeof import('react-router-dom')>('react-router-dom');
  return {
    ...actual,
    useNavigate: () => mockNavigate,
  };
});

vi.mock('@/api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
}));

vi.mock('framer-motion', () => ({
  motion: new Proxy(
    {},
    {
      get: (_t, prop: string) => {
        return ({ children, className, onClick, ...rest }: any) => {
          const { initial, animate, exit, transition, whileHover, whileTap, layout, ...dom } = rest;
          const valid = ['div', 'button', 'span', 'section', 'header', 'form', 'p'];
          const Tag = (valid.includes(prop) ? prop : 'div') as any;
          return React.createElement(Tag, { className, onClick, ...dom }, children);
        };
      },
    }
  ),
  AnimatePresence: ({ children }: any) => <>{children}</>,
}));

vi.mock('@/features/notificacoes/components/NotificacoesSino', () => ({
  NotificacoesSino: () => <div data-testid="notificacoes-sino" />,
}));

vi.mock('@/features/presenca/api/presencaApi', () => ({
  usePresencaDados: () => ({ data: null, isLoading: false }),
}));

const createClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

describe('Cadastro Público + Vinculação Bidirecional', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    useAuthStore.getState().logout();
  });

  it('1. CadastroPage permite cadastro público sem convite e mantém opção Google', async () => {
    (api.post as any).mockResolvedValueOnce({
      data: {
        message: 'Conta criada com sucesso!',
        token: 'jwt_public_token',
        user: {
          id: 99,
          name: 'Novo Atleta',
          username: 'novoatleta',
          email: 'novo@futlendas.com',
          role: 'user',
          fotoUrl: null,
          jogadorId: null,
        },
      },
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <CadastroPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByRole('button', { name: /Continuar com Google/i })).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/^Nome$/i), { target: { value: 'Novo Atleta' } });
    fireEvent.change(screen.getByLabelText(/^E-mail$/i), { target: { value: 'novo@futlendas.com' } });
    fireEvent.change(screen.getByLabelText(/^Senha$/i), { target: { value: '123456' } });
    fireEvent.change(screen.getByLabelText(/Confirmar Senha/i), { target: { value: '123456' } });

    fireEvent.click(screen.getByRole('button', { name: /^CRIAR CONTA$/i }));

    await waitFor(() => {
      expect(api.post).toHaveBeenCalledWith(
        '/auth/cadastro',
        expect.objectContaining({
          nome: 'Novo Atleta',
          email: 'novo@futlendas.com',
          password: '123456',
        })
      );
    });

    expect(useAuthStore.getState().user?.jogadorId).toBeNull();
    expect(useAuthStore.getState().token).toBe('jwt_public_token');
  });

  it('2. PerfilPage para conta sem vínculo não faz match por nome e exibe VINCULAR JOGADOR + solicitação pendente', async () => {
    useAuthStore.getState().login('jwt_sem_vinculo', {
      id: 77,
      name: 'Matheus',
      username: 'matheus',
      email: 'matheus.novo@futlendas.com',
      role: 'user',
      jogadorId: null,
      jogador_id: null,
    });

    (api.get as any).mockImplementation((url: string) => {
      if (url === '/auth/me') {
        return Promise.resolve({ data: { id: 77, jogadorId: null } });
      }
      if (url === '/vinculacao/minhas-solicitacoes') {
        return Promise.resolve({
          data: [
            {
              id: 501,
              jogador_id: 54,
              jogador_nome: 'Matheus Original',
              jogador_posicao: 'linha',
              jogador_nivel: 7,
              jogador_foto: null,
              modo_autorizacao: 'in_app',
              canal_envio: 'app',
              destino_mascarado: null,
              admin_username: 'lani',
              expira_em: '2099-01-01 00:00:00',
              criado_em: '2026-12-03 10:00:00',
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });

    const qc = createClient();
    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <PerfilPage />
        </MemoryRouter>
      </QueryClientProvider>
    );

    await waitFor(() => {
      expect(
        screen.getByText(/Ainda não existe um jogador vinculado à sua conta/i)
      ).toBeInTheDocument();
    });

    // Garante que nunca consulta /jogadores ou /jogadores/:id/perfil-completo por nome parecido
    expect(api.get).not.toHaveBeenCalledWith('/jogadores');
    expect(api.get).not.toHaveBeenCalledWith('/jogadores/54/perfil-completo');

    expect(screen.getByRole('button', { name: /VINCULAR JOGADOR/i })).toBeInTheDocument();
    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Autorizar Vinculação/i })).toBeInTheDocument();
    });

    // Abre o modal de auto-vinculação
    fireEvent.click(screen.getByRole('button', { name: /VINCULAR JOGADOR/i }));
    await waitFor(() => {
      expect(screen.getByLabelText(/ID do jogador/i)).toBeInTheDocument();
      expect(screen.getByLabelText(/Código de vinculação/i)).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /Consultar \/ Validar/i })).toBeInTheDocument();
    });
  });

  it('3. JogadorCard diferencia Ativo, Convite pendente e Sem acesso e exibe VINCULAR CONTA EXISTENTE', () => {
    const qc = createClient();

    const baseJogador: Jogador = {
      id: 10,
      nome: 'Craque Teste',
      joga_recuado: false,
      nivel: 8,
      posicao: 'linha',
      foto_url: null,
      status_acesso: 'sem_acesso',
      convite_pendente: false,
      usuario: null,
    };

    const { rerender } = render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <JogadorCard jogador={baseJogador} isAdmin />
        </MemoryRouter>
      </QueryClientProvider>
    );

    expect(screen.getByText(/Sem acesso/i)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /VINCULAR CONTA EXISTENTE/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CÓDIGO/i })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /CONVITE/i })).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <JogadorCard
            jogador={{ ...baseJogador, status_acesso: 'convite_pendente', convite_pendente: true }}
            isAdmin
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText(/Convite pendente/i)).toBeInTheDocument();

    rerender(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <JogadorCard
            jogador={{
              ...baseJogador,
              status_acesso: 'ativo',
              usuario: { id: 5, username: 'craque', role: 'user', tem_conta_ativa: true },
            }}
            isAdmin
          />
        </MemoryRouter>
      </QueryClientProvider>
    );
    expect(screen.getByText(/Ativo/i)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /VINCULAR CONTA EXISTENTE/i })).not.toBeInTheDocument();
  });

  it('4. Fluxo assistido no modal admin desabilita canais não verificados e exige autorização', async () => {
    const { VincularContaExistenteModal } = await import('@/features/jogadores/components/VincularContaExistenteModal');
    const qc = createClient();

    (api.get as any).mockImplementation((url: string) => {
      if (url === '/admin/vinculacao/contas') {
        return Promise.resolve({
          data: [
            {
              id: 88,
              username: 'senior_nao_verif',
              nome: 'Sr Joao',
              email_mascarado: 'sr***@email.com',
              whatsapp_mascarado: '(12) *****-9999',
              foto_url: null,
              possui_jogador_vinculado: false,
              jogador_vinculado_nome: null,
              tem_email: true,
              tem_whatsapp: true,
              tem_email_verificado: false,
              tem_whatsapp_verificado: false,
              canais_assistidos: [],
            },
          ],
        });
      }
      return Promise.resolve({ data: [] });
    });

    const jogador: Jogador = {
      id: 12,
      nome: 'Joao Veterano',
      joga_recuado: false,
      nivel: 6,
      posicao: 'linha',
      foto_url: null,
      status_acesso: 'sem_acesso',
    };

    render(
      <QueryClientProvider client={qc}>
        <MemoryRouter>
          <VincularContaExistenteModal open={true} onOpenChange={vi.fn()} jogador={jogador} />
        </MemoryRouter>
      </QueryClientProvider>
    );

    const searchInput = screen.getByPlaceholderText(/Buscar conta por e-mail/i);
    fireEvent.change(searchInput, { target: { value: 'senior' } });

    await waitFor(() => {
      expect(screen.getByText(/Sr Joao/i)).toBeInTheDocument();
    });

    fireEvent.click(screen.getByText(/Sr Joao/i));

    await waitFor(() => {
      expect(
        screen.getByText(/Nenhum contato verificado nesta conta/i)
      ).toBeInTheDocument();
    });

    const assistedBtn = screen.getByRole('button', { name: /Fluxo Assistido/i });
    expect(assistedBtn).toBeDisabled();
  });
});
