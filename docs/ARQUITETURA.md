# FUTLENDAS — ARQUITETURA DE SOFTWARE (ATUALIZADO FASE 2)

## 1. Visão Arquitetural Global

O FutLendas adota o modelo de aplicação desacoplada em duas grandes frentes:
1. **Frontend**: Single Page Application (SPA) reativa desenvolvida em React 18, TypeScript e Vite, com design tokens e componentes acessíveis.
2. **Backend**: API RESTful stateless desenvolvida em PHP moderno (8.2+), estruturada em camadas bem definidas (Clean Architecture), preparada para evolução como SaaS multi-tenant.

```mermaid
graph TD
    subgraph Frontend ["Frontend SPA (React 18 + TS + Vite)"]
        UI["UI / Design System (Neon & Anime Tokens)"]
        LoginForm["LoginForm.tsx (Preservado e Desacoplado)"]
        AuthService["AuthService (Camada HTTP Desacoplada)"]
        Router["Roteamento & Guards (React Router)"]
    end

    subgraph Backend ["Backend API REST (PHP 8.2+ em Camadas)"]
        Middlewares["Middlewares (RateLimit, CORS, Auth, TenantContext)"]
        Controllers["Controllers (HTTP Request/Response)"]
        UseCases["Application Services / Casos de Uso (Login, Refresh, SwitchContext)"]
        Domain["Domain Entities (User, Org, Member) & Regras de Negócio"]
        Repositories["Data Access / Repositories (PDO Prepared Statements)"]
        Security["Segurança (Argon2id, JWT, AuditLog)"]
    end

    subgraph Database ["Persistência de Dados"]
        MariaDB[("MariaDB Local / futlendas_dev")]
        Migrations["Migrations Versionadas (CLI Runner)"]
    end

    LoginForm --> AuthService
    AuthService -->|JSON / HTTPS| Middlewares
    Middlewares --> Controllers
    Controllers --> UseCases
    UseCases --> Domain
    UseCases --> Repositories
    UseCases --> Security
    Repositories --> MariaDB
    Migrations -.->|Aplica DDL| MariaDB
```

---

## 2. Arquitetura do Frontend e Camada de Serviços

O código do frontend segue o padrão por recursos verticais (*feature-based*), preservando rigorosamente os componentes visuais já validados e testados na Fase 1:

```
src/
├── design-system/          # Tokens universais (cores neon, tipografia, bordas, sombras)
├── components/
│   └── ui/                 # Componentes visuais atômicos (Button, Input, PasswordInput, Card, Badge)
├── features/
│   └── auth/               # Módulo de Autenticação
│       ├── components/     # Formulários e elementos específicos (LoginForm, AthleteCardPreview)
│       ├── routes/         # Páginas da rota (LoginPage, RegisterPage)
│       ├── schemas/        # Esquemas declarativos Zod (login.schema.ts)
│       └── services/       # Camada de comunicação HTTP desacoplada (auth.service.ts)
├── hooks/                  # Hooks customizados utilitários
├── lib/                    # Utilitários de classes CSS, formatadores
├── routes/                 # Definição e proteção de rotas
├── test/                   # Configuração e utilitários de testes automatizados (Vitest)
└── styles/                 # Estilos globais e injeção de temas
```

### Princípio de Preservação e Desacoplamento da UI:
- O componente `LoginForm.tsx` é estritamente de apresentação e validação de interface. Ele não conterá regras de negócio, lógica de armazenamento de token ou chamadas diretas a bibliotecas de requisição HTTP.
- Toda comunicação com os endpoints do backend será encapsulada no serviço desacoplado `auth.service.ts`, que implementa uma interface tipada:
  ```ts
  export interface IAuthService {
    login(credentials: LoginFormData): Promise<AuthResponse>;
    logout(): Promise<void>;
    refreshToken(): Promise<string>;
    getProfile(): Promise<UserProfile>;
    switchOrganization(orgId: string): Promise<ContextualAuthResponse>;
  }
  ```

---

## 3. Arquitetura do Backend em Camadas (PHP 8.2+)

O backend será desenvolvido em PHP 8.2+, sem introduzir frameworks pesados sem justificativa prévia, mantendo um design orientado a objetos rigoroso e limpo:

### 3.1. Camada de Apresentação (Presentation Layer):
- **Middlewares**:
  - `RateLimitMiddleware`: Bloqueia abusos e tentativas de força bruta (máx. 5 falhas / 15 min).
  - `CorsMiddleware`: Restringe origens ao frontend homologado com suporte seguro a credenciais.
  - `AuthMiddleware`: Extrai e valida o `accessToken` do header `Authorization: Bearer <token>`.
  - `TenantContextMiddleware`: Valida se o usuário tem permissão ativa na organização selecionada.
- **Request Validators**: Classes tipadas responsáveis por inspecionar e sanitizar a entrada antes que ela chegue aos controladores.
- **Controllers**: Recebem os dados validados, invocam os Casos de Uso e despacham a resposta via `ApiResponse`.

### 3.2. Camada de Aplicação (Application Layer):
- **Casos de Uso (Use Cases)**: Contêm a orquestração dos fluxos de negócio. Exemplos:
  - `LoginUseCase`: Valida credenciais via repositório, verifica hash Argon2id, gera tokens e registra auditoria.
  - `RefreshTokenUseCase`: Inspeciona o cookie `refreshToken`, valida o hash no banco, rotaciona o token e emite um novo `accessToken`.
  - `SwitchOrganizationContextUseCase`: Confere se o usuário autenticado pertence à organização solicitada e retorna o token contextual.
- **DTOs (Data Transfer Objects)**: Objetos imutáveis com tipagem estrita para transferir dados entre camadas.

### 3.3. Camada de Domínio (Domain Layer):
- **Entidades Puras**: `Usuario`, `Credencial`, `PerfilAtleta`, `Organizacao`, `MembroOrganizacao`.
- **Value Objects**: `Email` (com normalização e validação RFC), `PasswordHash`, `OrganizationSlug`.
- **Enums**: `GlobalRole`, `OrganizationRole`, `MembershipStatus`, `CredentialType`.
- **Exceções de Domínio**: `InvalidCredentialsException`, `AccountBlockedException`, `UnauthorizedException`.

### 3.4. Camada de Infraestrutura (Infrastructure Layer):
- **Database Connection**: Singleton/Factory PDO configurado para conexões seguras e parametrizadas.
- **Repositórios Concretos**: Implementações em PDO puro (`PdoUserRepository`, `PdoCredentialRepository`, `PdoOrganizationRepository`).
- **Segurança**:
  - `Argon2idPasswordHasher`: Implementação nativa de hashing seguro.
  - `JwtTokenService`: Emissão e verificação de tokens JWT.
- **Migrações Versionadas**: CLI Runner (`migrate.php`) para aplicar e reverter arquivos SQL ordenados.

---

## 4. Multi-Tenancy e Isolamento entre Organizações

O modelo multi-organização do FutLendas isola os dados de cada rachão ou arena sem exigir bancos de dados separados:

1. **Associação Explícita**: Todo acesso a dados operacionais (jogadores de um rachão, partidas, notas, caixa) exige que o usuário esteja ativo na tabela `organizacao_membros`.
2. **Autorização Contextual**: Um usuário pode ser `ORGANIZADOR` no "Rachão Quinta dos Amigos" e simultaneamente `JOGADOR_AVULSO` na "Liga Regional". Suas permissões são calculadas dinamicamente com base no contexto ativo.
3. **Escopo Obrigatório nas Queries**: Todas as instruções SQL que buscam ou alteram dados organizacionais contêm obrigatoriamente a cláusula `WHERE organizacao_id = :org_id`.
