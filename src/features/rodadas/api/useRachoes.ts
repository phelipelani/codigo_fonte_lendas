// Arquivo: src/features/rodadas/api/useRachoes.ts
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import api from '@/api';

export interface RachaoTeamConfig {
  numero: number;
  nome: string;
  cor: string;
  logo?: string;
}

export interface RachaoListItem {
  id: number;
  data: string;
  status: 'aberta' | 'em_andamento' | 'finalizada';
  num_times: number;
  jogadores_por_time: number;
  config_times: RachaoTeamConfig[] | null;
  total_participantes: number;
  total_times: number;
  total_partidas: number;
  total_partidas_finalizadas: number;
  total_gols: number;
  total_assists?: number;
  total_atletas_unicos?: number;
  liga_id: number | null;
  campeonato_id: number | null;
}

export interface RachaoStats {
  total_rachoes: number;
  total_partidas: number;
  total_gols: number;
  total_jogadores: number;
}

export const useRachoes = () => {
  return useQuery<RachaoListItem[], Error>({
    queryKey: ['rachoes'],
    queryFn: async () => {
      const { data } = await api.get('/rachoes');
      return data;
    },
  });
};

export const useRachao = (id: number) => {
  return useQuery<RachaoListItem, Error>({
    queryKey: ['rachao', id],
    queryFn: async () => {
      const { data } = await api.get(`/rachoes/${id}`);
      return data;
    },
    enabled: !!id,
  });
};

export const useRachaoStats = () => {
  return useQuery<RachaoStats, Error>({
    queryKey: ['rachoes-stats'],
    queryFn: async () => {
      const { data } = await api.get('/rachoes/stats');
      return data;
    },
  });
};

export const useCreateRachao = () => {
  const queryClient = useQueryClient();
  return useMutation<RachaoListItem, Error, { data: string; num_times?: number; jogadores_por_time?: number }>({
    mutationFn: async (payload) => {
      const { data } = await api.post('/rachoes', payload);
      return data;
    },
    onSuccess: (data) => {
      // 1. Popula imediatamente o cache do rachão criado para evitar race condition na navegação
      queryClient.setQueryData(['rachao', data.id], data);

      // 2. Adiciona o novo rachão na lista em cache se existir
      queryClient.setQueryData<RachaoListItem[]>(['rachoes'], (old) => {
        if (!old) return [data];
        return [data, ...old.filter((r) => r.id !== data.id)];
      });

      // 3. Invalida para sincronização em background
      queryClient.invalidateQueries({ queryKey: ['rachoes'] });
      queryClient.invalidateQueries({ queryKey: ['rachoes-stats'] });
    },
  });
};

export const useUpdateRachaoConfig = () => {
  const queryClient = useQueryClient();
  return useMutation<
    RachaoListItem,
    Error,
    { id: number; num_times: number; jogadores_por_time: number; config_times: RachaoTeamConfig[] }
  >({
    mutationFn: async ({ id, ...payload }) => {
      const { data } = await api.put(`/rachoes/${id}/config`, payload);
      return data;
    },
    onSuccess: (_, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rachoes'] });
      queryClient.invalidateQueries({ queryKey: ['rachao', variables.id] });
    },
  });
};

export const useDeleteRachao = () => {
  const queryClient = useQueryClient();
  return useMutation<{ message?: string }, Error, number>({
    mutationFn: async (id: number) => {
      const { data } = await api.delete(`/rachoes/${id}`);
      return data;
    },
    onSuccess: (data, id) => {
      queryClient.setQueryData<RachaoListItem[]>(['rachoes'], (old) => {
        if (!old) return [];
        return old.filter((r) => r.id !== id);
      });
      queryClient.invalidateQueries({ queryKey: ['rachoes'] });
      queryClient.invalidateQueries({ queryKey: ['rachoes-stats'] });
      queryClient.removeQueries({ queryKey: ['rachao', id] });
      toast.success(data?.message || 'Rachão excluído com sucesso!');
    },
    onError: (err: any) => {
      toast.error(err?.response?.data?.message || 'Erro ao excluir o rachão.');
    },
  });
};
