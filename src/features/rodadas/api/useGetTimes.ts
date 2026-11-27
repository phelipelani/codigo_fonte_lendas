// Arquivo: src/features/rodadas/api/useGetTimes.ts
import { useQuery } from '@tanstack/react-query';
import { Jogador } from '@/@types';
import api from '@/api';

export type JogadorComTime = Jogador & {
  numero_time: number;
  nome_time: string;
  is_craque?: boolean | number;
  is_pe_de_rato?: boolean | number;
  overall_snapshot?: number | null;
};

/**
 * Hook para buscar times formados na rodada
 * GET /rodadas/{rodada_id}/times
 */
export const useGetTimes = (rodadaId: number) => {
  return useQuery({
    queryKey: ['rodadas', rodadaId, 'times'],
    queryFn: async () => {
      const { data } = await api.get<JogadorComTime[]>(`/rodadas/${rodadaId}/times`);
      return data;
    },
    enabled: !!rodadaId,
    staleTime: 0, // Atualiza de imediato após alteração de times
  });
};
