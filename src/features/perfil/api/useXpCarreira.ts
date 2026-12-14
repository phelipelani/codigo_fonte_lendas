// Arquivo: src/features/perfil/api/useXpCarreira.ts
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import api from '@/api';
import { XpStatusResponse } from '../config/xpCarreiraConfig';

export function useXpStatus(userId?: number | string | null, enabled = true) {
  return useQuery<XpStatusResponse | null>({
    queryKey: ['xp-status', userId ?? null],
    queryFn: async () => {
      if (!userId) return null;
      const res = await api.get<XpStatusResponse>('/xp/status');
      return res.data ?? null;
    },
    enabled: Boolean(userId) && enabled,
    staleTime: 60_000,
    retry: false,
  });
}

export function useMarcarModalXpVisto(userId?: number | string | null) {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (ateNivel?: number) => {
      const res = await api.post('/xp/recompensas/marcar-visto', {
        ate_nivel: ateNivel ?? null,
      });
      return res.data;
    },
    onSuccess: () => {
      queryClient.setQueryData<XpStatusResponse | null>(
        ['xp-status', userId ?? null],
        (old) => (old ? { ...old, modal_pendente: null } : old)
      );
    },
  });
}
