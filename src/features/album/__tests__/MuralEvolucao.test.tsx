import React from 'react';
import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { MuralPage } from '../routes/MuralPage';
import { AlbumColecionadorPage } from '../routes/AlbumColecionadorPage';

const mockDisponibilizarTodas = vi.fn();

vi.mock('../api/albumApi', () => ({
    useMuralPaginado: ({ filtro }: { filtro: string }) => {
      const todas = [
        {
          id: 1,
          figurinha_id: 10,
          ofertante_id: 2,
          ofertante_nome: 'Alan',
          criado_em: '2026-11-29T10:00:00Z',
          numero: 10,
          nome: 'Lani',
          time: 'Shaktar',
          categoria: 'jogador',
          raridade: 'lendaria',
          imagem_url: null,
          ja_obtida: false,
          minha: false,
        },
        {
          id: 2,
          figurinha_id: 11,
          ofertante_id: 1,
          ofertante_nome: 'Eu',
          criado_em: '2026-11-29T10:00:00Z',
          numero: 11,
          nome: 'Bigode',
          time: 'Shaktar',
          categoria: 'jogador',
          raridade: 'comum',
          imagem_url: null,
          ja_obtida: true,
          minha: true,
        },
      ];
      const filtered =
        filtro === 'preciso'
          ? todas.filter((t) => !t.ja_obtida && !t.minha)
          : filtro === 'minhas'
            ? todas.filter((t) => t.minha)
            : todas;
      return {
        data: { ok: true, trocas: filtered, total: filtered.length, page: 1, limit: 24, has_more: false },
        isLoading: false,
        isFetching: false,
      };
    },
    useColecionadoresMural: (_busca: string, enabled: boolean) => ({
      data: enabled
        ? {
            ok: true,
            colecionadores: [
              {
                usuario_id: 2,
                nome: 'Alan',
                foto_url: null,
                total_figurinhas: 10,
                figurinhas_conquistadas: 7,
                percentual: 70,
                figurinhas_disponibilizadas: 3,
                unidades_disponibilizadas: 4,
              },
            ],
          }
        : undefined,
      isLoading: false,
    }),
    useMeuAlbum: () => ({
      data: {
        ok: true,
        paginas: [],
        figurinhas: [
          {
            id: 10,
            numero: 10,
            nome: 'Lani',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'comum',
            imagem_url: null,
            pagina_id: 1,
            slot: 1,
            quantidade: 3, // 2 excedentes
            obtida: true,
            repetida: true,
            ja_no_mural: 0,
            excedente_disponivel: 2,
          },
          {
            id: 11,
            numero: 11,
            nome: 'Bigode',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'comum',
            imagem_url: null,
            pagina_id: 1,
            slot: 2,
            quantidade: 2, // 1 excedente, mas já no mural
            obtida: true,
            repetida: true,
            ja_no_mural: 1,
            excedente_disponivel: 0,
          },
          {
            id: 12,
            numero: 12,
            nome: 'Xan',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'rara',
            imagem_url: null,
            pagina_id: 1,
            slot: 3,
            quantidade: 4, // 3 excedentes
            obtida: true,
            repetida: true,
            ja_no_mural: 0,
            excedente_disponivel: 3,
          },
        ],
        progresso: { total: 3, obtidas: 3, faltam: 0, percentual: 100 },
        pacotes_fechados: 0,
      },
      isLoading: false,
    }),
    useDisponibilizarTroca: () => ({ mutate: vi.fn(), isPending: false }),
    useDisponibilizarTodasTrocas: () => ({ mutate: mockDisponibilizarTodas, isPending: false }),
    useRetirarTroca: () => ({ mutate: vi.fn(), isPending: false }),
    useNovidadesTrocas: () => ({ data: { ok: true, trocas: [] } }),
    useMarcarTrocasVistas: () => ({ mutate: vi.fn() }),
    useAlbumColecionador: () => ({
      data: {
        ok: true,
        colecionador: { id: 2, nome: 'Alan', foto_url: null },
        paginas: [],
        figurinhas: [
          {
            id: 1,
            numero: 1,
            nome: 'Fig Possui',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'comum',
            imagem_url: null,
            pagina_id: 1,
            slot: 1,
            quantidade: 1,
            obtida: true,
            repetida: false,
            disponibilizada: false,
            estado: 'possui',
          },
          {
            id: 2,
            numero: 2,
            nome: 'Fig Liberando',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'rara',
            imagem_url: null,
            pagina_id: 1,
            slot: 2,
            quantidade: 2,
            obtida: true,
            repetida: true,
            disponibilizada: true,
            estado: 'liberando',
          },
          {
            id: 3,
            numero: 3,
            nome: 'Fig Falta',
            time: null,
            descricao: null,
            categoria: 'jogador',
            raridade: 'lendaria',
            imagem_url: null,
            pagina_id: 1,
            slot: 3,
            quantidade: 0,
            obtida: false,
            repetida: false,
            disponibilizada: false,
            estado: 'falta',
          },
        ],
        progresso: { total: 3, obtidas: 2, faltam: 1, percentual: 66.7, disponibilizadas: 1 },
      },
      isLoading: false,
      isError: false,
    }),
}));

function renderWithQuery(ui: React.ReactElement, initialRoute = '/album/mural') {
  const qc = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={qc}>
      <MemoryRouter initialEntries={[initialRoute]}>{ui}</MemoryRouter>
    </QueryClientProvider>
  );
}

describe('Mural de Trocas — Evolução (Ofertas, Colecionadores, Álbum Terceiro e Disponibilizar Todas)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('1. Exibe abas Ofertas e Colecionadores e filtros rápidos Preciso / Minhas ofertas', () => {
    renderWithQuery(<MuralPage />);

    expect(screen.getByText('Ofertas')).toBeInTheDocument();
    expect(screen.getByText('Colecionadores')).toBeInTheDocument();
    expect(screen.getByText('#10 Lani')).toBeInTheDocument();
    expect(screen.getByText('#11 Bigode')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Preciso' }));
    expect(screen.getByText('#10 Lani')).toBeInTheDocument();
    expect(screen.queryByText('#11 Bigode')).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Minhas ofertas' }));
    expect(screen.getByText('#11 Bigode')).toBeInTheDocument();
    expect(screen.queryByText('#10 Lani')).not.toBeInTheDocument();
  });

  it('2. Aba Colecionadores lista colecionadores com ofertas ativas e botão Ver álbum', () => {
    renderWithQuery(<MuralPage />);

    fireEvent.click(screen.getByRole('button', { name: /Colecionadores/i }));
    expect(screen.getByText('Alan')).toBeInTheDocument();
    expect(screen.getByText('70% do álbum completo')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Ver álbum/i })).toHaveAttribute('href', '/album/colecionador/2');
  });

  it('3. Modal Disponibilizar calcula corretamente unidades/modelos excedentes e confirma em lote', () => {
    renderWithQuery(<MuralPage />);

    fireEvent.click(screen.getByRole('button', { name: /Disponibilizar figurinha/i }));
    fireEvent.click(screen.getByRole('button', { name: /Disponibilizar todas/i }));

    // Lani (3 - 1 = 2) + Xan (4 - 1 = 3) = 5 unidades de 2 modelos (Bigode já está no mural)
    expect(screen.getByText('Disponibilizar todas as repetidas?')).toBeInTheDocument();
    expect(screen.getByText(/5 unidade\(s\) de figurinhas/i)).toBeInTheDocument();
    expect(screen.getByText(/2 modelo\(s\) diferentes/i)).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /Confirmar disponibilização/i }));
    expect(mockDisponibilizarTodas).toHaveBeenCalledTimes(1);
  });

  it('4. AlbumColecionadorPage exibe estados Possui, Liberando e Falta com filtros funcionais', () => {
    renderWithQuery(
      <Routes>
        <Route path="/album/colecionador/:usuarioId" element={<AlbumColecionadorPage />} />
      </Routes>,
      '/album/colecionador/2'
    );

    expect(screen.getByText('Álbum de Alan')).toBeInTheDocument();
    expect(screen.getByText(/66\.7%/)).toBeInTheDocument();

    // Filtro Liberando
    fireEvent.click(screen.getByRole('button', { name: /Liberando/i }));
    expect(screen.getByText('#2 Fig Liberando')).toBeInTheDocument();
    expect(screen.queryByText('#1 Fig Possui')).not.toBeInTheDocument();
    expect(screen.queryByText('#3 Fig Falta')).not.toBeInTheDocument();

    // Filtro Faltando
    fireEvent.click(screen.getByRole('button', { name: /Faltando/i }));
    expect(screen.getByText('#3 Fig Falta')).toBeInTheDocument();
    expect(screen.queryByText('#2 Fig Liberando')).not.toBeInTheDocument();
  });
});
