// Arquivo: src/features/auth/api/useLogin.ts
import { useMutation } from "@tanstack/react-query";
import { AxiosError } from "axios";
import { useNavigate } from "react-router-dom";
import { toast } from "sonner";
import api from "@/api";
import { useAuthStore } from "@/store/useAuthStore";
import { Usuario } from "@/@types";

interface LoginInput {
  login: string;
  password: string;
  rememberMe?: boolean;
}

type LoginResponse = {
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
};

export const useGoogleCallbackToken = () => {
  const navigate = useNavigate();
  const loginAction = useAuthStore((state) => state.login);

  const processToken = (token: string) => {
    try {
      const payload = JSON.parse(atob(token.split(".")[1]));

      const user: Usuario = {
        id: payload.userId,
        name: payload.username,
        username: payload.username,
        email: payload.email ?? null,
        role: payload.role === 'admin' ? 'admin' : 'user',
        fotoUrl: null,
        jogadorId: payload.jogadorId ?? null,
        jogador_id: payload.jogadorId ?? null,
      };

      loginAction(token, user);
      navigate("/", { replace: true });
    } catch (e) {
      if (import.meta.env.DEV) console.error("Erro ao processar token Google:", e);
      navigate("/login?error=google_failed", { replace: true });
    }
  };

  return { processToken };
};

export const useLogin = () => {
  const navigate = useNavigate();
  const loginAction = useAuthStore((state) => state.login);

  return useMutation<LoginResponse, AxiosError<{ message?: string; error?: string }>, LoginInput>({
    mutationFn: async (credentials) => {
      const { data } = await api.post<LoginResponse>("/auth/login", {
        login: credentials.login.trim(),
        password: credentials.password,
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
      toast.success("Login realizado com sucesso! Entrando em campo...");
      navigate("/");
    },
    onError: (error) => {
      let message = "Erro ao tentar fazer login.";

      if (error.response?.status === 401) {
        message = "Credenciais inválidas. Verifique seu usuário e senha.";
      } else if (error.response?.status === 429) {
        message = "Muitas tentativas de login. Aguarde alguns minutos antes de tentar novamente.";
      } else if (error.response?.data?.message) {
        message = error.response.data.message;
      } else if (error.response?.data?.error) {
        message = error.response.data.error;
      } else if (error.code === "ERR_NETWORK" || !error.response) {
        message = "Erro de conexão com o servidor. Verifique sua conexão com a internet.";
      }

      toast.error(message);
    },
  });
};
