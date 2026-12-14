// Arquivo: src/features/perfil/api/useVinculacao.ts
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { toast } from "sonner";
import api from "@/api";
import { useAuthStore } from "@/store/useAuthStore";
import { Usuario } from "@/@types";
import { getApiErrorMessage } from "@/utils/errorHandling";

export interface JogadorPreview {
  id: number;
  nome: string;
  posicao: "linha" | "goleiro" | string;
  nivel: number;
  foto_url: string | null;
}

export interface ConsultaAutoVinculacaoResponse {
  valido: boolean;
  jogador: JogadorPreview;
  expira_em: string;
}

export interface ConfirmacaoVinculacaoResponse {
  message?: string;
  status?: string;
  token?: string;
  user?: {
    id: number;
    name: string;
    nome?: string | null;
    username?: string;
    email?: string | null;
    role: "admin" | "user";
    fotoUrl?: string | null;
    jogadorId: number | null;
  };
  jogador?: JogadorPreview;
}

export interface SolicitacaoVinculacaoPendente {
  id: number;
  jogador_id: number;
  jogador_nome: string;
  jogador_posicao: string;
  jogador_nivel: number;
  jogador_foto: string | null;
  modo_autorizacao: "in_app" | "codigo_assistido";
  canal_envio: string;
  destino_mascarado: string | null;
  admin_username: string;
  expira_em: string;
  criado_em: string;
}

function applySessionUpdate(data: ConfirmacaoVinculacaoResponse) {
  if (!data?.token || !data?.user) return;
  const store = useAuthStore.getState?.();
  if (!store?.login) return;

  const updatedUser: Usuario = {
    id: data.user.id,
    name: data.user.name,
    nome: data.user.nome ?? data.user.name,
    username: data.user.username ?? data.user.name,
    email: data.user.email ?? null,
    role: data.user.role,
    fotoUrl: data.user.fotoUrl ?? null,
    jogadorId: data.user.jogadorId ?? null,
    jogador_id: data.user.jogadorId ?? null,
  };
  store.login(data.token, updatedUser);
}

export function useMinhasSolicitacoesVinculacao(enabled = true) {
  return useQuery<SolicitacaoVinculacaoPendente[]>({
    queryKey: ["vinculacao-minhas-solicitacoes"],
    queryFn: async () => {
      const { data } = await api.get<SolicitacaoVinculacaoPendente[]>(
        "/vinculacao/minhas-solicitacoes"
      );
      return Array.isArray(data) ? data : [];
    },
    enabled,
    staleTime: 15_000,
    retry: false,
  });
}

export function useConsultarAutoVinculacao() {
  return useMutation<
    ConsultaAutoVinculacaoResponse,
    AxiosError<{ message?: string }>,
    { jogador_id: number; codigo: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post<ConsultaAutoVinculacaoResponse>(
        "/vinculacao/auto/consultar",
        payload
      );
      return data;
    },
    onError: (err) => {
      toast.error(
        getApiErrorMessage(err, "ID do jogador ou código de vinculação inválido.")
      );
    },
  });
}

export function useConfirmarAutoVinculacao() {
  const queryClient = useQueryClient();

  return useMutation<
    ConfirmacaoVinculacaoResponse,
    AxiosError<{ message?: string }>,
    { jogador_id: number; codigo: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post<ConfirmacaoVinculacaoResponse>(
        "/vinculacao/auto/confirmar",
        payload
      );
      return data;
    },
    onSuccess: (data) => {
      applySessionUpdate(data);
      queryClient.invalidateQueries({ queryKey: ["perfil"] });
      queryClient.invalidateQueries({ queryKey: ["xp-status"] });
      queryClient.invalidateQueries({ queryKey: ["vinculacao-minhas-solicitacoes"] });
      queryClient.invalidateQueries({ queryKey: ["notificacoes"] });
      queryClient.invalidateQueries({ queryKey: ["notificacoes-count"] });
      toast.success(
        `Jogador ${data.jogador?.nome ?? ""} vinculado com sucesso!`.trim()
      );
    },
    onError: (err) => {
      toast.error(
        getApiErrorMessage(err, "Não foi possível confirmar a vinculação.")
      );
    },
  });
}

export function useResponderSolicitacaoVinculacao() {
  const queryClient = useQueryClient();

  return useMutation<
    ConfirmacaoVinculacaoResponse,
    AxiosError<{ message?: string }>,
    { solicitacaoId: number; acao: "aprovar" | "recusar" }
  >({
    mutationFn: async ({ solicitacaoId, acao }) => {
      const { data } = await api.post<ConfirmacaoVinculacaoResponse>(
        `/vinculacao/solicitacoes/${solicitacaoId}/responder`,
        { acao }
      );
      return data;
    },
    onSuccess: (data, variables) => {
      if (variables.acao === "aprovar") {
        applySessionUpdate(data);
        queryClient.invalidateQueries({ queryKey: ["perfil"] });
        queryClient.invalidateQueries({ queryKey: ["xp-status"] });
        toast.success("Vinculação autorizada! Seu histórico esportivo já está disponível.");
      } else {
        toast.info("Solicitação de vinculação recusada.");
      }
      queryClient.invalidateQueries({ queryKey: ["vinculacao-minhas-solicitacoes"] });
      queryClient.invalidateQueries({ queryKey: ["notificacoes"] });
      queryClient.invalidateQueries({ queryKey: ["notificacoes-count"] });
    },
    onError: (err) => {
      toast.error(
        getApiErrorMessage(err, "Não foi possível processar sua resposta.")
      );
    },
  });
}

export function useSolicitarVerificacaoContato() {
  return useMutation<
    { message: string; canal: "email" | "whatsapp"; destino_mascarado: string; expira_em: string },
    AxiosError<{ message?: string }>,
    { canal: "email" | "whatsapp"; destino?: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post("/conta/contatos/solicitar-verificacao", payload);
      return data;
    },
    onSuccess: (res) => {
      toast.success(res.message || "Código enviado! Confira seu contato.");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Não foi possível enviar o código de verificação."));
    },
  });
}

export function useConfirmarVerificacaoContato() {
  const queryClient = useQueryClient();

  return useMutation<
    {
      message: string;
      canal: "email" | "whatsapp";
      email: string | null;
      whatsapp: string | null;
      emailVerificado: boolean;
      whatsappVerificado: boolean;
    },
    AxiosError<{ message?: string }>,
    { canal: "email" | "whatsapp"; codigo: string }
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post("/conta/contatos/confirmar-verificacao", payload);
      return data;
    },
    onSuccess: (res) => {
      const store = useAuthStore.getState?.();
      if (store?.user && store?.setUser) {
        store.setUser({
          ...store.user,
          email: res.email ?? store.user.email,
          whatsapp: res.whatsapp ?? store.user.whatsapp,
          emailVerificado: res.emailVerificado,
          whatsappVerificado: res.whatsappVerificado,
        });
      }
      queryClient.invalidateQueries({ queryKey: ["auth-me-sync"] });
      toast.success(res.message || "Contato confirmado com sucesso!");
    },
    onError: (err) => {
      toast.error(getApiErrorMessage(err, "Código inválido ou expirado."));
    },
  });
}
