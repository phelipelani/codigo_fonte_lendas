// Arquivo: src/features/auth/api/useCadastro.ts
import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api from "@/api";
import { useAuthStore } from "@/store/useAuthStore";
import { Usuario } from "@/@types";
import { getApiErrorMessage } from "@/utils/errorHandling";

export interface CadastroPayload {
  nome: string;
  email: string;
  username?: string;
  whatsapp?: string;
  password: string;
  confirmPassword: string;
}

interface CadastroResponse {
  message: string;
  token: string;
  user: {
    id: number;
    name: string;
    nome?: string | null;
    username?: string;
    email: string | null;
    role: "admin" | "user";
    fotoUrl: string | null;
    jogadorId: number | null;
  };
}

export const useCadastro = () => {
  const navigate = useNavigate();
  const loginAction = useAuthStore((state) => state.login);

  return useMutation<
    CadastroResponse,
    AxiosError<{ message?: string; error?: string }>,
    CadastroPayload
  >({
    mutationFn: async (payload) => {
      const { data } = await api.post<CadastroResponse>("/auth/cadastro", {
        nome: payload.nome.trim(),
        email: payload.email.trim().toLowerCase(),
        username: payload.username?.trim() || undefined,
        whatsapp: payload.whatsapp?.trim() || undefined,
        password: payload.password,
        confirmPassword: payload.confirmPassword,
      });
      return data;
    },
    onSuccess: (data) => {
      const user: Usuario = {
        id: data.user.id,
        name: data.user.name,
        nome: data.user.nome ?? data.user.name,
        username: data.user.username ?? data.user.name,
        email: data.user.email,
        whatsapp: (data.user as any).whatsapp ?? null,
        emailVerificado: Boolean((data.user as any).emailVerificado),
        whatsappVerificado: Boolean((data.user as any).whatsappVerificado),
        role: data.user.role,
        fotoUrl: data.user.fotoUrl,
        jogadorId: data.user.jogadorId ?? null,
        jogador_id: data.user.jogadorId ?? null,
      };

      loginAction(data.token, user);
      toast.success("Conta criada com sucesso! Bem-vindo ao FutLendas!");
      navigate("/", { replace: true });
    },
    onError: (error) => {
      toast.error(
        getApiErrorMessage(error, "Não foi possível criar a conta. Verifique os dados.")
      );
    },
  });
};
