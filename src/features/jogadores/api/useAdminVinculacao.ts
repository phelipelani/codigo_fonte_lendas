// Arquivo: src/features/jogadores/api/useAdminVinculacao.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import api from "@/api";
import { getApiErrorMessage } from "@/utils/errorHandling";

export interface ContaBuscaItem {
  id: number;
  username: string;
  nome: string;
  email_mascarado: string | null;
  whatsapp_mascarado: string | null;
  foto_url: string | null;
  possui_jogador_vinculado: boolean;
  jogador_vinculado_nome: string | null;
  tem_email: boolean;
  tem_whatsapp: boolean;
  tem_email_verificado?: boolean;
  tem_whatsapp_verificado?: boolean;
  canais_assistidos: Array<"email" | "whatsapp">;
}

export interface CodigoVinculacaoGerado {
  id: number;
  jogador_id: number;
  jogador_nome: string;
  codigo: string;
  dica: string;
  expira_em: string;
}

export interface SolicitacaoAdminCriada {
  message: string;
  solicitacao: {
    id: number;
    jogador_id: number;
    jogador_nome: string;
    usuario_id: number;
    usuario_username: string;
    usuario_nome: string;
    modo_autorizacao: "in_app" | "codigo_assistido";
    canal_envio: "app" | "email" | "whatsapp";
    destino_mascarado: string | null;
    status: string;
    expira_em: string;
  };
}

export function useBuscarContasVinculacao(query: string, enabled: boolean) {
  return useQuery<ContaBuscaItem[]>({
    queryKey: ["admin-vinculacao-contas", query],
    queryFn: async () => {
      const { data } = await api.get<ContaBuscaItem[]>("/admin/vinculacao/contas", {
        params: { q: query.trim() },
      });
      return Array.isArray(data) ? data : [];
    },
    enabled: enabled && query.trim().length >= 2,
    staleTime: 10_000,
    retry: false,
  });
}

export function useGerarCodigoVinculacao() {
  const queryClient = useQueryClient();
  return useMutation<
    { message: string; codigo_vinculacao: CodigoVinculacaoGerado },
    AxiosError<{ message?: string }>,
    { jogadorId: number; validade_horas?: number }
  >({
    mutationFn: async ({ jogadorId, validade_horas = 72 }) => {
      const { data } = await api.post(`/admin/jogadores/${jogadorId}/codigo-vinculacao`, {
        validade_horas,
      });
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jogadores"] });
      toast.success("Código individual de vinculação gerado!");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Erro ao gerar código de vinculação."));
    },
  });
}

export function useRevogarCodigoVinculacao() {
  const queryClient = useQueryClient();
  return useMutation<
    { message: string },
    AxiosError<{ message?: string }>,
    { jogadorId: number }
  >({
    mutationFn: async ({ jogadorId }) => {
      const { data } = await api.delete(`/admin/jogadores/${jogadorId}/codigo-vinculacao`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jogadores"] });
      toast.success("Código de vinculação revogado.");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Erro ao revogar código."));
    },
  });
}

export function useSolicitarVinculacaoAdmin() {
  const queryClient = useQueryClient();
  return useMutation<
    SolicitacaoAdminCriada,
    AxiosError<{ message?: string }>,
    {
      jogador_id: number;
      usuario_id: number;
      modo_autorizacao: "in_app" | "codigo_assistido";
      canal_envio?: "app" | "email" | "whatsapp";
    }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post<SolicitacaoAdminCriada>(
        "/admin/vinculacao/solicitar",
        payload
      );
      return data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["jogadores"] });
      toast.success(res.message || "Solicitação enviada!");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Erro ao solicitar vinculação."));
    },
  });
}

export function useConfirmarVinculacaoAssistida() {
  const queryClient = useQueryClient();
  return useMutation<
    { message: string },
    AxiosError<{ message?: string }>,
    { solicitacaoId: number; codigo: string }
  >({
    mutationFn: async ({ solicitacaoId, codigo }) => {
      const { data } = await api.post(
        `/admin/vinculacao/solicitacoes/${solicitacaoId}/confirmar-assistido`,
        { codigo }
      );
      return data;
    },
    onSuccess: (res) => {
      queryClient.invalidateQueries({ queryKey: ["jogadores"] });
      toast.success(res.message || "Conta vinculada com sucesso!");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Código de autorização inválido."));
    },
  });
}

export function useCancelarSolicitacaoAdmin() {
  const queryClient = useQueryClient();
  return useMutation<
    { message: string },
    AxiosError<{ message?: string }>,
    { solicitacaoId: number }
  >({
    mutationFn: async ({ solicitacaoId }) => {
      const { data } = await api.post(`/admin/vinculacao/solicitacoes/${solicitacaoId}/cancelar`);
      return data;
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ["jogadores"] });
      toast.info("Solicitação pendente cancelada.");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Não foi possível cancelar a solicitação."));
    },
  });
}
