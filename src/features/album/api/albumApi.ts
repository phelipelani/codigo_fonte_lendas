// Arquivo: src/features/album/api/albumApi.ts
//
// Hooks React Query para o Album de Figurinhas.

import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from 'sonner';
import api from '@/api';

// =============================================================
// Tipos
// =============================================================

export type Raridade = 'comum' | 'rara' | 'lendaria';
export type CategoriaFigurinha = 'jogador' | 'etiqueta' | 'escudo' | 'estatistica' | 'foto';
export type TipoPagina =
  | 'capa'
  | 'narrativa'
  | 'rede'
  | 'numeros'
  | 'copa'
  | 'campeonato'
  | 'elenco'
  | 'escudos'
  | 'agradecimento';

export type Figurinha = {
  id: number;
  numero: number;
  nome: string;
  time: string | null;
  descricao: string | null;
  categoria: CategoriaFigurinha;
  raridade: Raridade;
  imagem_url: string | null;
  pagina_id: number | null;
  slot: number | null;
  ativa?: 0 | 1 | boolean;
  // Anexado em /album/meu:
  quantidade?: number;
  obtida?: boolean;
  repetida?: boolean;
  ja_no_mural?: number;
  excedente_disponivel?: number;
  // Anexado em /album/colecionadores/:id:
  disponibilizada?: boolean;
  qtd_disponibilizada?: number;
  troca_id?: number | null;
  estado?: 'possui' | 'liberando' | 'falta';
  // Anexado ao abrir pacote:
  era_repetida?: boolean;
};

export type Pagina = {
  id: number;
  numero: number;
  tipo: TipoPagina;
  titulo: string | null;
  subtitulo: string | null;
  subtitulo_cor: string | null;
  tag: string | null;
  data_referencia: string | null;
  texto: string | null;
  meta_json: Record<string, unknown> | null;
};

export type Progresso = {
  total: number;
  obtidas: number;
  faltam: number;
  percentual: number;
};

export type MeuAlbumResponse = {
  ok: boolean;
  paginas: Pagina[];
  figurinhas: Figurinha[];
  progresso: Progresso;
  pacotes_fechados: number;
};

export type Pacote = {
  id: number;
  tipo: string;
  motivo: string | null;
  status: 'fechado' | 'aberto';
  criado_em: string;
  aberto_em: string | null;
};

// =============================================================
// Album do usuÃ¡rio
// =============================================================

export const useMeuAlbum = () =>
  useQuery<MeuAlbumResponse>({
    queryKey: ['album', 'meu'],
    queryFn: async () => (await api.get('/album/meu')).data,
  });

// =============================================================
// Pacotes
// =============================================================

export const useMeusPacotes = () =>
  useQuery<{ ok: boolean; pacotes: Pacote[] }>({
    queryKey: ['album', 'pacotes'],
    queryFn: async () => (await api.get('/album/pacotes')).data,
  });

export const useAbrirPacote = () => {
  const qc = useQueryClient();
  return useMutation<{ ok: boolean; figurinhas: Figurinha[] }, any, number>({
    mutationFn: async (pacoteId) =>
      (await api.post(`/album/pacotes/${pacoteId}/abrir`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      qc.invalidateQueries({ queryKey: ['album', 'pacotes'] });
    },
    onError: (e: any) => {
      // Pacote inexistente/desatualizado: refaz a lista para limpar o cache.
      qc.invalidateQueries({ queryKey: ['album', 'pacotes'] });
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      toast.error(e?.response?.data?.message ?? 'Erro ao abrir pacote');
    },
  });
};

export const useComprarPacote = () => {
  const qc = useQueryClient();
  return useMutation<{ message: string; novo_saldo: number }, any, void>({
    mutationFn: async () => (await api.post('/album/pacotes/comprar')).data,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['album', 'pacotes'] });
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      qc.invalidateQueries({ queryKey: ['bets_carteira'] }); // Update Lendacoins
      toast.success(data?.message ?? 'Pacote comprado com sucesso!');
    },
    onError: (e: any) => {
      toast.error(e?.response?.data?.message ?? 'Erro ao comprar pacote');
    },
  });
};

// =============================================================
// WhatsApp (vÃ­nculo)
// =============================================================

export const useMeuWhatsapp = () =>
  useQuery<{ ok: boolean; whatsapp: string | null }>({
    queryKey: ['album', 'whatsapp'],
    queryFn: async () => (await api.get('/album/whatsapp')).data,
  });

export const useVincularWhatsapp = () => {
  const qc = useQueryClient();
  return useMutation<{ ok: boolean; whatsapp: string }, any, string>({
    mutationFn: async (whatsapp) =>
      (await api.put('/album/whatsapp', { whatsapp })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'whatsapp'] });
      toast.success('WhatsApp vinculado!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao vincular WhatsApp'),
  });
};

// =============================================================
// Admin â€” catÃ¡logo de figurinhas
// =============================================================

export const useFigurinhas = () =>
  useQuery<{ ok: boolean; figurinhas: Figurinha[] }>({
    queryKey: ['album', 'figurinhas'],
    queryFn: async () => (await api.get('/album/figurinhas')).data,
  });

export const usePaginas = () =>
  useQuery<{ ok: boolean; paginas: Pagina[] }>({
    queryKey: ['album', 'paginas'],
    queryFn: async () => (await api.get('/album/paginas')).data,
  });

export type NovaFigurinha = {
  numero: number;
  nome: string;
  time?: string | null;
  descricao?: string;
  categoria: CategoriaFigurinha;
  raridade: Raridade;
  imagem_url?: string | null;
  pagina_id?: number | null;
  slot?: number | null;
};

export const useCriarFigurinha = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fig: NovaFigurinha) =>
      (await api.post('/album/figurinhas', fig)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'figurinhas'] });
      toast.success('Figurinha cadastrada!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao cadastrar figurinha'),
  });
};

export const useAtualizarFigurinha = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({ id, ...patch }: { id: number } & Partial<NovaFigurinha>) =>
      (await api.put(`/album/figurinhas/${id}`, patch)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'figurinhas'] });
      toast.success('Figurinha atualizada!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao atualizar figurinha'),
  });
};

export const useDeletarFigurinha = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.delete(`/album/figurinhas/${id}`)).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'figurinhas'] });
      toast.success('Figurinha removida.');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao remover figurinha'),
  });
};

// =============================================================
// Admin â€” usuÃ¡rios + distribuir pacotes
// =============================================================

export type UsuarioAlbum = {
  id: number;
  username: string;
  whatsapp: string | null;
  role: 'admin' | 'user';
  pacotes_fechados: number;
};

export const useUsuariosAlbum = () =>
  useQuery<{ ok: boolean; usuarios: UsuarioAlbum[] }>({
    queryKey: ['album', 'usuarios'],
    queryFn: async () => (await api.get('/album/admin/usuarios')).data,
  });

export type DistribuicaoItem = {
  usuario_id: number;
  quantidade: number;
  tipo?: string;
};

export const useDistribuirPacotes = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (body: { distribuicao: DistribuicaoItem[]; motivo?: string }) =>
      (await api.post('/album/admin/distribuir', body)).data,
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['album'] });
      toast.success(data?.message ?? 'Pacotes distribuÃ­dos!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao distribuir pacotes'),
  });
};

// =============================================================
// Mural de Trocas
// =============================================================

export type TrocaMural = {
  id: number;
  figurinha_id: number;
  ofertante_id: number;
  ofertante_nome: string;
  criado_em: string;
  qtd_ofertada?: number;
  numero: number;
  nome: string;
  time: string | null;
  categoria: CategoriaFigurinha;
  raridade: Raridade;
  imagem_url: string | null;
  ja_obtida: boolean;
  minha: boolean;
};

export type MuralFiltro = 'todas' | 'preciso' | 'minhas';

export type MuralPaginatedResponse = {
  ok: boolean;
  trocas: TrocaMural[];
  total: number;
  page: number;
  limit: number;
  has_more: boolean;
};

export type ColecionadorMural = {
  usuario_id: number;
  nome: string;
  foto_url: string | null;
  total_figurinhas: number;
  figurinhas_conquistadas: number;
  percentual: number;
  figurinhas_disponibilizadas: number;
  unidades_disponibilizadas: number;
};

export type AlbumColecionadorResponse = {
  ok: boolean;
  colecionador: {
    id: number;
    nome: string;
    foto_url: string | null;
  };
  paginas: Pagina[];
  figurinhas: Figurinha[];
  progresso: Progresso & { disponibilizadas: number };
};

export type OpcaoTroca = {
  id: number;
  numero: number;
  nome: string;
  time: string | null;
  categoria: CategoriaFigurinha;
  raridade: Raridade;
  imagem_url: string | null;
  quantidade: number;
};

export const useMural = () =>
  useQuery<{ ok: boolean; trocas: TrocaMural[] }>({
    queryKey: ['album', 'mural'],
    queryFn: async () => (await api.get('/album/mural')).data,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

export const useMuralPaginado = (params: {
  page: number;
  limit?: number;
  filtro: MuralFiltro;
  busca: string;
}) =>
  useQuery<MuralPaginatedResponse>({
    queryKey: ['album', 'mural', 'paginado', params.filtro, params.busca, params.page, params.limit ?? 24],
    queryFn: async () =>
      (
        await api.get('/album/mural', {
          params: {
            paginated: 1,
            page: params.page,
            limit: params.limit ?? 24,
            filtro: params.filtro,
            busca: params.busca || undefined,
          },
        })
      ).data,
    placeholderData: keepPreviousData,
    refetchInterval: 60_000,
    refetchOnWindowFocus: true,
  });

export const useColecionadoresMural = (busca: string, enabled = true) =>
  useQuery<{ ok: boolean; colecionadores: ColecionadorMural[] }>({
    queryKey: ['album', 'colecionadores', busca],
    queryFn: async () =>
      (
        await api.get('/album/mural/colecionadores', {
          params: busca ? { busca } : undefined,
        })
      ).data,
    enabled,
    staleTime: 30_000,
  });

export const useAlbumColecionador = (usuarioId: number | null) =>
  useQuery<AlbumColecionadorResponse>({
    queryKey: ['album', 'colecionador', usuarioId],
    queryFn: async () => (await api.get(`/album/colecionadores/${usuarioId}`)).data,
    enabled: usuarioId != null && usuarioId > 0,
  });

export const useDisponibilizarTroca = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (figurinha_id: number) =>
      (await api.post('/album/mural', { figurinha_id })).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'mural'] });
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      qc.invalidateQueries({ queryKey: ['album', 'colecionadores'] });
      toast.success('Figurinha disponibilizada no mural!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao disponibilizar figurinha'),
  });
};

export const useDisponibilizarTodasTrocas = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await api.post('/album/mural/disponibilizar-todas')).data as {
        ok: boolean;
        unidades_liberadas: number;
        modelos_afetados: number;
        message: string;
      },
    onSuccess: (data) => {
      qc.invalidateQueries({ queryKey: ['album', 'mural'] });
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      qc.invalidateQueries({ queryKey: ['album', 'colecionadores'] });
      toast.success(data?.message ?? 'Figurinhas repetidas disponibilizadas!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao disponibilizar figurinhas em lote'),
  });
};

export const useRetirarTroca = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (id: number) =>
      (await api.delete(`/album/mural/${id}`)).data,
    onSuccess: (_data, variables) => {
      qc.setQueryData<{ ok: boolean; trocas: TrocaMural[] }>(['album', 'mural'], (old) => {
        if (!old) return old;
        return {
          ...old,
          trocas: old.trocas.filter((t) => t.id !== variables),
        };
      });
      qc.invalidateQueries({ queryKey: ['album', 'mural'] });
      qc.invalidateQueries({ queryKey: ['album', 'meu'] });
      qc.invalidateQueries({ queryKey: ['album', 'colecionadores'] });
      toast.success('Oferta retirada do mural.');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao retirar oferta'),
  });
};

export const useOpcoesTroca = (trocaId: number | null) =>
  useQuery<{ ok: boolean; troca: TrocaMural; opcoes: OpcaoTroca[] }>({
    queryKey: ['album', 'mural', trocaId, 'opcoes'],
    queryFn: async () => (await api.get(`/album/mural/${trocaId}/opcoes`)).data,
    enabled: trocaId != null,
  });

export const useExecutarTroca = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async ({
      trocaId,
      figurinha_oferecida_id,
    }: {
      trocaId: number;
      figurinha_oferecida_id: number;
    }) =>
      (await api.post(`/album/mural/${trocaId}/trocar`, { figurinha_oferecida_id }))
        .data,
    onSuccess: (data, variables) => {
      // Optimistic update: remove a troca do mural instantaneamente da tela
      qc.setQueryData<{ ok: boolean; trocas: TrocaMural[] }>(['album', 'mural'], (old) => {
        if (!old) return old;
        return {
          ...old,
          trocas: old.trocas.filter((t) => t.id !== variables.trocaId),
        };
      });

      // Invalida tudo do album (inventario, mural, album completo)
      qc.invalidateQueries({ queryKey: ['album'] });
      toast.success(data?.message ?? 'Troca realizada!');
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro ao executar troca'),
  });
};

// =============================================================
// Novidades de troca (modal para o ofertante)
// =============================================================

export type NovidadeTroca = {
  id: number;
  concluido_em: string;
  cedida_numero: number;
  cedida_nome: string;
  cedida_raridade: Raridade;
  cedida_imagem: string | null;
  recebida_numero: number | null;
  recebida_nome: string | null;
  recebida_raridade: Raridade | null;
  recebida_imagem: string | null;
  recebedor_nome: string;
};

export const useNovidadesTrocas = () =>
  useQuery<{ ok: boolean; trocas: NovidadeTroca[] }>({
    queryKey: ['album', 'trocas', 'novidades'],
    queryFn: async () => (await api.get('/album/trocas/novidades')).data,
  });

export const useMarcarTrocasVistas = () => {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async () =>
      (await api.post('/album/trocas/novidades/visto')).data,
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['album', 'trocas', 'novidades'] });
    },
  });
};

// =============================================================
// Origem de uma figurinha (como o usuÃ¡rio a obteve)
// =============================================================

export type EventoOrigem = {
  tipo: 'pacote' | 'troca';
  data: string | null;
  texto: string;
};

export type OrigemFigurinha = {
  ok: boolean;
  figurinha: Figurinha;
  quantidade: number;
  obtida: boolean;
  obtida_em: string | null;
  eventos: EventoOrigem[];
};

export const useOrigemFigurinha = (figId: number | null) =>
  useQuery<OrigemFigurinha>({
    queryKey: ['album', 'figurinha', figId, 'origem'],
    queryFn: async () => (await api.get(`/album/figurinhas/${figId}/origem`)).data,
    enabled: figId != null,
  });

// =============================================================
// Upload de imagem (reusa o endpoint /upload/foto existente)
// =============================================================

export const useUploadImagem = () =>
  useMutation<string, any, File>({
    mutationFn: async (file) => {
      const form = new FormData();
      form.append('foto', file);
      const { data } = await api.post('/upload/foto?pasta=figurinhas', form, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      return data.url as string;
    },
    onError: (e: any) =>
      toast.error(e?.response?.data?.message ?? 'Erro no upload da imagem'),
  });

// =============================================================
// RANKING DO ÁLBUM
// =============================================================
export interface AlbumRankingUser {
  id: number;
  nome: string;
  avatar: string | null;
  total_obtidas: number;
  total_figurinhas: number;
  pacotes_abertos: number;
}

export const useAlbumRanking = () =>
  useQuery<AlbumRankingUser[]>({
    queryKey: ['album', 'ranking'],
    queryFn: async () => {
      const { data } = await api.get('/album/ranking');
      return data.ranking;
    },
    staleTime: 60 * 1000,
  });

