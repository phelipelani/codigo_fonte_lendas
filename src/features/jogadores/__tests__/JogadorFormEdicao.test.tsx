// Arquivo: src/features/jogadores/__tests__/JogadorFormEdicao.test.tsx
import React from 'react';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

import { JogadorForm, JogadorFormSchema } from '../components/JogadorForm';
import { JogadorEditPage } from '../routes/JogadorEditPage';
import { useUpdateJogador } from '../api/useUpdateJogador';
import api from '@/api';

if (typeof globalThis.ResizeObserver === 'undefined') {
  globalThis.ResizeObserver = class ResizeObserver {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
}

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

vi.mock('../components/JogadorPhotoUpload_S3', () => ({
  JogadorPhotoUpload: ({ currentPhotoUrl, onPhotoChange }: any) => (
    <button
      type="button"
      data-testid="mock-photo-upload"
      onClick={() => onPhotoChange('https://cdn.example.com/foto-nova.png')}
    >
      {currentPhotoUrl || 'Upload'}
    </button>
  ),
}));

const createClient = () =>
  new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });

describe('Edição Administrativa de Jogador (sem controle direto de usuario_id)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. JogadorFormSchema remove usuario_id/usuarioId e valida atributos esportivos', () => {
    const parsed = JogadorFormSchema.parse({
      nome: 'Jogador Teste',
      posicao: 'goleiro',
      nivel: 8,
      joga_recuado: true,
      foto_url: 'https://cdn.example.com/a.png',
      usuario_id: 99,
      usuarioId: 99,
    } as any);

    expect(parsed).toEqual({
      nome: 'Jogador Teste',
      posicao: 'goleiro',
      nivel: 8,
      joga_recuado: true,
      foto_url: 'https://cdn.example.com/a.png',
    });
    expect('usuario_id' in parsed).toBe(false);
    expect('usuarioId' in parsed).toBe(false);
  });

  it('2. JogadorForm não renderiza seletor de vínculo e não envia usuario_id no submit', async () => {
    const handleSubmit = vi.fn();

    render(
      <MemoryRouter>
        <JogadorForm
          defaultValues={{
            id: 10,
            nome: 'Craque Antigo',
            posicao: 'linha',
            nivel: 6,
            joga_recuado: false,
            foto_url: 'https://cdn.example.com/old.png',
            usuario_id: 42,
            usuarioId: 42,
          }}
          onSubmit={handleSubmit}
          isLoading={false}
          submitButtonText="Salvar Alterações"
        />
      </MemoryRouter>
    );

    expect(screen.queryByText(/Vincular Conta de Usuário/i)).not.toBeInTheDocument();

    const nomeInput = screen.getByLabelText(/Nome Completo/i);
    fireEvent.change(nomeInput, { target: { value: 'Craque Atualizado' } });

    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => {
      expect(handleSubmit).toHaveBeenCalledTimes(1);
    });

    const submitted = handleSubmit.mock.calls[0][0];
    expect(submitted.nome).toBe('Craque Atualizado');
    expect('usuario_id' in submitted).toBe(false);
    expect('usuarioId' in submitted).toBe(false);
  });

  it('3. useUpdateJogador filtra o payload de PUT /jogadores/{id} e nunca envia usuario_id', async () => {
    (api.put as any).mockResolvedValueOnce({
      data: {
        id: 77,
        nome: 'Zagueiro Novo',
        posicao: 'linha',
        nivel: 7,
        joga_recuado: true,
        foto_url: 'https://cdn.example.com/z.png',
      },
    });

    const Harness = () => {
      const mutation = useUpdateJogador();
      return (
        <button
          type="button"
          onClick={() =>
            mutation.mutate({
              id: 77,
              nome: 'Zagueiro Novo',
              posicao: 'linha',
              nivel: 7,
              joga_recuado: true,
              foto_url: 'https://cdn.example.com/z.png',
              usuario_id: 555,
              usuarioId: 555,
            } as any)
          }
        >
          Disparar PUT
        </button>
      );
    };

    const client = createClient();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter>
          <Harness />
        </MemoryRouter>
      </QueryClientProvider>
    );

    fireEvent.click(screen.getByRole('button', { name: 'Disparar PUT' }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledTimes(1);
    });

    const [url, payload] = (api.put as any).mock.calls[0];
    expect(url).toBe('/jogadores/77');
    expect(payload).toEqual({
      nome: 'Zagueiro Novo',
      posicao: 'linha',
      nivel: 7,
      joga_recuado: true,
      foto_url: 'https://cdn.example.com/z.png',
    });
    expect('usuario_id' in payload).toBe(false);
    expect('usuarioId' in payload).toBe(false);
  });

  it('4. JogadorEditPage edita jogador vinculado enviando PUT sem usuario_id', async () => {
    (api.get as any).mockResolvedValueOnce({
      data: {
        id: 88,
        nome: 'Meia Classico',
        posicao: 'linha',
        nivel: 8,
        joga_recuado: false,
        foto_url: '',
        usuario_id: 19,
      },
    });
    (api.put as any).mockResolvedValueOnce({
      data: {
        id: 88,
        nome: 'Meia Editado',
        posicao: 'linha',
        nivel: 9,
        joga_recuado: true,
        foto_url: 'https://cdn.example.com/foto-nova.png',
        usuario_id: 19,
      },
    });

    const client = createClient();
    render(
      <QueryClientProvider client={client}>
        <MemoryRouter initialEntries={['/jogadores/88/edit']}>
          <Routes>
            <Route path="/jogadores/:id/edit" element={<JogadorEditPage />} />
          </Routes>
        </MemoryRouter>
      </QueryClientProvider>
    );

    const nomeInput = await screen.findByDisplayValue('Meia Classico');
    fireEvent.change(nomeInput, { target: { value: 'Meia Editado' } });
    fireEvent.click(screen.getByTestId('mock-photo-upload'));
    fireEvent.click(screen.getByRole('button', { name: /Salvar Alterações/i }));

    await waitFor(() => {
      expect(api.put).toHaveBeenCalledTimes(1);
    });

    const [url, payload] = (api.put as any).mock.calls[0];
    expect(url).toBe('/jogadores/88');
    expect(payload).toMatchObject({
      nome: 'Meia Editado',
      posicao: 'linha',
      foto_url: 'https://cdn.example.com/foto-nova.png',
    });
    expect('usuario_id' in payload).toBe(false);
    expect('usuarioId' in payload).toBe(false);
  });
});
