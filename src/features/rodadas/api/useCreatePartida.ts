// Arquivo: src/features/rodadas/api/useCreatePartida.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';

import { Partida } from '@/@types/partida';
import api from '@/api';

export interface CreatePartidaPayload {
  time1_id?: number;
  time2_id?: number;
  goleiro1_id?: number | null;
  goleiro2_id?: number | null;
}

/**
 * Hook para criar partida na rodada
 * POST /rodadas/{rodada_id}/partidas
 */
export const useCreatePartida = (rodadaId: number) => {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (payload?: CreatePartidaPayload) => {
      const { data } = await api.post<Partida>(`/rodadas/${rodadaId}/partidas`, payload || {});
      return data;
    },
    onSuccess: () => {
      // Invalida queries relacionadas
      queryClient.invalidateQueries({ queryKey: ['rodadas', rodadaId, 'partidas'] });
    },
  });
};
