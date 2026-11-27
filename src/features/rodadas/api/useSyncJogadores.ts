// Arquivo: src/features/rodadas/api/useSyncJogadores.ts
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { AxiosError } from 'axios';
import { toast } from 'sonner';
import api from '@/api';
import { getApiErrorMessage } from '@/utils/errorHandling';
import { Jogador } from '@/@types';

export type SyncPayload = {
  nomes?: string[];
  jogador_ids?: number[];
  jogadores?: Array<{
    id: number;
    is_craque?: boolean;
    is_pe_de_rato?: boolean;
    overall?: number;
  }>;
};

export type SyncResponse = {
  jogadores: Jogador[];
  vinculados?: number;
  novos: number;
  existentes: number;
  nao_encontrados?: string[];
  ambiguos?: Array<{
    entrada: string;
    candidatos: Jogador[];
  }>;
};

const syncJogadores = async ({
  rodadaId,
  ...payload
}: SyncPayload & { rodadaId: number }): Promise<SyncResponse> => {
  const { data } = await api.post(`/rodadas/${rodadaId}/sync-jogadores`, payload);
  return data;
};

export const useSyncJogadores = (rodadaId: number) => {
  const queryClient = useQueryClient();

  return useMutation<
    SyncResponse,
    AxiosError<{ message: string }>,
    SyncPayload
  >({
    mutationFn: (payload) => syncJogadores({ ...payload, rodadaId }),
    onSuccess: (data) => {
      // Atualiza o cache de 'rodadaJogadores' com os novos dados
      queryClient.setQueryData(['rodadaJogadores', rodadaId], data.jogadores);

      // Invalida a lista de jogadores e rodadas
      queryClient.invalidateQueries({ queryKey: ['rodadaJogadores', rodadaId] });
      queryClient.invalidateQueries({ queryKey: ['jogadores'] });

      toast.success(
        `${data.jogadores.length} jogadores sincronizados!`,
        { description: `${data.jogadores.length} confirmados vinculados com identidade única.` }
      );
    },
    onError: (error) => {
      const msg = getApiErrorMessage(error, 'Erro ao sincronizar participantes');
      toast.error(msg);
    },
  });
};
