// Arquivo: src/features/auth/services/auth.service.ts
import axios from 'axios';
import { LoginFormData } from '../schemas/login.schema';

export interface UserOrganization {
  id: string;
  nome: string;
  slug: string;
  tipo: string;
  papel_contextual: string;
  status_membro: string;
}

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  globalRole: string;
  status: string;
  organizations?: UserOrganization[];
}

export interface AuthSuccessResponse {
  user: UserProfile;
  accessToken: string;
  expiresIn: number;
}

export interface ApiResponseEnvelope<T> {
  success: boolean;
  data: T | null;
  error: {
    code: string;
    message: string;
    details?: any;
  } | null;
}

class AuthService {
  // Token de curta duração mantido EXCLUSIVAMENTE em memória privada
  // NUNCA armazenado em localStorage ou sessionStorage
  private inMemoryAccessToken: string | null = null;
  private refreshPromise: Promise<string | null> | null = null;

  private httpClient = axios.create({
    baseURL: import.meta.env.VITE_API_URL || '/api',
    withCredentials: true, // Garante tráfego de cookies HttpOnly (refreshToken)
    headers: {
      'Content-Type': 'application/json',
    },
  });

  constructor() {
    // Interceptor para injetar o accessToken em memória nas requisições
    this.httpClient.interceptors.request.use((config) => {
      if (this.inMemoryAccessToken) {
        config.headers.Authorization = `Bearer ${this.inMemoryAccessToken}`;
      }
      return config;
    });

    // Interceptor para renovação transparente em caso de 401
    this.httpClient.interceptors.response.use(
      (response) => response,
      async (error) => {
        const originalRequest = error.config;
        if (
          error.response?.status === 401 &&
          !originalRequest._retry &&
          !originalRequest.url?.includes('/v1/auth/login') &&
          !originalRequest.url?.includes('/v1/auth/register') &&
          !originalRequest.url?.includes('/v1/auth/refresh')
        ) {
          originalRequest._retry = true;
          try {
            const newToken = await this.refreshToken();
            if (newToken) {
              originalRequest.headers.Authorization = `Bearer ${newToken}`;
              return this.httpClient(originalRequest);
            }
          } catch {
            this.clearSession();
          }
        }
        return Promise.reject(error);
      }
    );
  }

  public getAccessToken(): string | null {
    return this.inMemoryAccessToken;
  }

  public setAccessToken(token: string | null): void {
    this.inMemoryAccessToken = token;
  }

  public isAuthenticated(): boolean {
    return this.inMemoryAccessToken !== null;
  }

  public clearSession(): void {
    this.inMemoryAccessToken = null;
  }

  public async login(credentials: LoginFormData): Promise<AuthSuccessResponse> {
    const response = await this.httpClient.post<ApiResponseEnvelope<AuthSuccessResponse>>(
      '/v1/auth/login',
      {
        email: credentials.email,
        password: credentials.password,
        rememberMe: credentials.rememberMe,
      }
    );

    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Falha ao autenticar.');
    }

    const authData = response.data.data;
    this.setAccessToken(authData.accessToken);

    return authData;
  }

  public async register(payload: { name: string; email: string; password: string }): Promise<AuthSuccessResponse> {
    const response = await this.httpClient.post<ApiResponseEnvelope<AuthSuccessResponse>>(
      '/v1/auth/register',
      payload
    );

    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Falha ao realizar cadastro.');
    }

    const authData = response.data.data;
    this.setAccessToken(authData.accessToken);

    return authData;
  }

  public async refreshToken(): Promise<string | null> {
    // Evita múltiplas chamadas concorrentes de refresh
    if (this.refreshPromise) {
      return this.refreshPromise;
    }

    this.refreshPromise = (async () => {
      try {
        const response = await this.httpClient.post<ApiResponseEnvelope<{ accessToken: string; expiresIn: number }>>(
          '/v1/auth/refresh'
        );

        if (response.data.success && response.data.data) {
          const token = response.data.data.accessToken;
          this.setAccessToken(token);
          return token;
        }

        this.clearSession();
        return null;
      } catch {
        this.clearSession();
        return null;
      } finally {
        this.refreshPromise = null;
      }
    })();

    return this.refreshPromise;
  }

  public async logout(): Promise<void> {
    try {
      await this.httpClient.post('/v1/auth/logout');
    } finally {
      this.clearSession();
    }
  }

  public async getMe(): Promise<UserProfile> {
    const response = await this.httpClient.get<ApiResponseEnvelope<UserProfile>>('/v1/auth/me');

    if (!response.data.success || !response.data.data) {
      throw new Error(response.data.error?.message || 'Não autorizado.');
    }

    return response.data.data;
  }
}

export const authService = new AuthService();
