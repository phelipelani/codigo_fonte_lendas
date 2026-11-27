// Arquivo: src/features/rodadas/api/usePremiosRodada.ts
import { useQuery } from '@tanstack/react-query';
import api from '@/api';

export interface PremioRodada {
  id: number;
  rodada_id: number;
  jogador_id: number;
  tipo_premio:
    | 'mvp_rodada'
    | 'pe_de_rato_rodada'
    | 'artilheiro_rodada'
    | 'garcom_rodada'
    | 'melhor_goleiro_rodada'
    | 'melhor_zagueiro_rodada';
  pontuacao: number;
  jogador_nome: string;
  foto_url?: string | null;
  avatar_url?: string | null;
  posicao?: string | null;
  joga_recuado?: number | boolean | null;
}

export const usePremiosRodada = (rodadaId: number) => {
  return useQuery<PremioRodada[]>({
    queryKey: ['rodada', rodadaId, 'premios'],
    queryFn: async () => {
      const response = await api.get<PremioRodada[]>(`/rodadas/${rodadaId}/premios`);
      return response.data || [];
    },
    enabled: !!rodadaId && !isNaN(rodadaId),
    staleTime: 1000 * 60 * 2,
  });
};
