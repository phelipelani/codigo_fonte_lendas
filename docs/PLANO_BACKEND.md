# FUTLENDAS — PLANO DE ARQUITETURA DO BACKEND (FASE 2)

Este documento estabelece o desenho técnico, a organização de pastas, o fluxo de dados e o plano de implementação do backend REST do FutLendas em PHP 8.2+.

---

## 1. Visão Geral e Princípios Arquiteturais

O backend do FutLendas será construído do zero como uma API REST stateless, desacoplada e preparada para escalabilidade horizontal e multi-tenant (múltiplas organizações independentes).

### Princípios Norteadores:
1. **Clean Architecture / Separação em Camadas**:
   - As regras de negócio não dependem do banco de dados, do protocolo HTTP ou de bibliotecas externas.
2. **Segurança por Padrão (Security by Default)**:
   - Toda autorização é verificada no servidor.
   - Nenhuma permissão é concedida por inferência no cliente.
3. **Simplicidade e Performance**:
   - PHP 8.2+ moderno com tipagem forte, classes *readonly*, enums nativos e atributos.
   - Sem frameworks monolíticos pesados ou dependências desnecessárias; uso de componentes minimalistas e limpos.
4. **Persistência Confiável**:
   - MariaDB/MySQL com conexões PDO estritas (`ATTR_EMULATE_PREPARES => false`).
   - Migrations versionadas e rastreáveis.

---

## 2. Estrutura de Diretórios Proposta

O backend ficará organizado em uma pasta dedicada na raiz do projeto (`backend/`), mantendo isolamento absoluto em relação ao frontend:

```
backend/
├── bin/
│   └── migrate.php            # CLI Runner para aplicar e reverter migrations
├── config/
│   ├── app.php                # Configurações gerais (ambiente, debug, timezone)
│   ├── cors.php               # Origens autorizadas, headers e credenciais
│   ├── database.php           # Parâmetros de conexão PDO (lidos de variáveis de ambiente)
│   └── security.php           # Custos de hash (Argon2id), expiração de tokens e rate limiting
├── database/
│   ├── migrations/            # Arquivos SQL ordenados cronologicamente
│   │   ├── 001_create_usuarios_table.sql
│   │   ├── 002_create_credenciais_table.sql
│   │   ├── 003_create_organizacoes_table.sql
│   │   ├── 004_create_organizacao_membros_table.sql
│   │   └── 005_create_sessoes_tokens_table.sql
│   └── seeds/                 # Dados de demonstração (claramente identificados como demo)
├── public/
│   ├── .htaccess              # Regras de rewrite para rotear requisições para index.php
│   └── index.php              # Front Controller / Ponto de entrada único da API REST
├── src/
│   ├── Presentation/          # Camada de Apresentação (HTTP)
│   │   ├── Controllers/       # AuthController, MeController, OrganizationController
│   │   ├── Middlewares/       # CorsMiddleware, AuthMiddleware, RateLimitMiddleware, TenantContextMiddleware
│   │   ├── Requests/          # Validadores de entrada (LoginRequest, RegisterRequest)
│   │   └── Responses/         # Formatadores de resposta JSON padronizada (ApiResponse)
│   ├── Application/           # Camada de Casos de Uso (Application Services)
│   │   ├── UseCases/Auth/     # LoginUseCase, RegisterUseCase, RefreshTokenUseCase, LogoutUseCase
│   │   ├── UseCases/Org/      # SwitchOrganizationContextUseCase, ListUserOrganizationsUseCase
│   │   └── DTOs/              # LoginInputDTO, AuthResultDTO, UserProfileDTO
│   ├── Domain/                # Camada de Domínio Puro
│   │   ├── Entities/          # Usuario, Credencial, Organizacao, MembroOrganizacao
│   │   ├── Enums/             # GlobalRole, OrganizationRole, MembershipStatus, CredentialType
│   │   ├── ValueObjects/      # Email, PasswordHash, Cpf, OrganizationSlug
│   │   └── Exceptions/        # InvalidCredentialsException, AccountLockedException, UnauthorizedException
│   └── Infrastructure/        # Camada de Infraestrutura e Implementações Concretas
│       ├── Database/          # DatabaseConnection (PDO Singleton com reconexão resiliente)
│       ├── Repositories/      # PdoUserRepository, PdoCredentialRepository, PdoOrganizationRepository
│       ├── Security/          # Argon2idPasswordHasher, JwtTokenService, RateLimiter
│       └── Logging/           # SecurityAuditLogger
└── tests/
    ├── Unit/                  # Testes de ValueObjects, Entities e UseCases com mocks
    └── Integration/           # Testes de Repositórios PDO e Endpoints HTTP
```

---

## 3. Especificação dos Endpoints de Autenticação (Fase 2)

Todos os endpoints respondem sob o prefixo `/api/v1/auth/` com cabeçalho `Content-Type: application/json`.

### 3.1. `POST /api/v1/auth/login`
- **Objetivo**: Autenticar o usuário via e-mail e senha.
- **Proteções**: Rate Limiting (máx. 5 tentativas por IP/e-mail a cada 15 min), mitigação de enumeração de contas (tempo de resposta equilibrado com hash dummy se usuário não existir).
- **Request Body**:
  ```json
  {
    "email": "camisa10@futlendas.com",
    "password": "senhaForte@123",
    "rememberMe": false
  }
  ```
- **Response Sucesso (HTTP 200 OK)**:
  - Define Cookie `refreshToken`: `HttpOnly; SameSite=Strict; Path=/api/v1/auth; Secure` (em HTTPS).
  - Body:
    ```json
    {
      "success": true,
      "data": {
        "accessToken": "eyJhbGciOi...",
        "expiresIn": 900,
        "user": {
          "id": "usr_9b1deb4d3b7d4...",
          "name": "Diones Silva",
          "email": "camisa10@futlendas.com",
          "globalRole": "USER",
          "athleteProfile": {
            "nickname": "Diones",
            "position": "ATACANTE",
            "shirtNumber": "11",
            "overall": 94
          },
          "organizations": [
            {
              "id": "org_550e8400e29b...",
              "name": "Rachão dos Amigos",
              "role": "ORGANIZADOR",
              "status": "ATIVO"
            },
            {
              "id": "org_771f9511f30c...",
              "name": "Arena Gol de Placa",
              "role": "JOGADOR_MENSALISTA",
              "status": "ATIVO"
            }
          ]
        }
      },
      "error": null
    }
    ```
- **Response Erro (HTTP 401 Unauthorized)**:
  ```json
  {
    "success": false,
    "data": null,
    "error": {
      "code": "AUTH_INVALID_CREDENTIALS",
      "message": "E-mail ou senha incorretos."
    }
  }
  ```

---

### 3.2. `POST /api/v1/auth/refresh`
- **Objetivo**: Renovar o `accessToken` de 15 minutos utilizando o `refreshToken` válido presente no cookie `HttpOnly`.
- **Response Sucesso (HTTP 200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "accessToken": "eyJhbGciOi...",
      "expiresIn": 900
    },
    "error": null
  }
  ```

---

### 3.3. `POST /api/v1/auth/logout`
- **Objetivo**: Encerrar a sessão do usuário, revogar o token no banco de dados e limpar o cookie `refreshToken`.
- **Response Sucesso (HTTP 200 OK)**:
  ```json
  {
    "success": true,
    "data": {
      "message": "Sessão encerrada com sucesso."
    },
    "error": null
  }
  ```

---

### 3.4. `GET /api/v1/auth/me`
- **Objetivo**: Retornar os dados do usuário autenticado a partir do `accessToken` Bearer enviado no header `Authorization`.
- **Response Sucesso (HTTP 200 OK)**: Dados do perfil e organizações vinculadas.

---

### 3.5. `POST /api/v1/auth/select-context`
- **Objetivo**: Alterar o contexto operacional do usuário para uma organização específica (ex: atuar como Organizador no Rachão X).
- **Request Body**:
  ```json
  {
    "organizationId": "org_550e8400e29b..."
  }
  ```
- **Validação no Servidor**: O backend consulta a tabela `organizacao_membros` e verifica se o usuário autenticado realmente possui vínculo ativo com aquela organização.
- **Response Sucesso (HTTP 200 OK)**: Retorna um `contextToken` contendo os claims e permissões específicas daquela organização.

---

## 4. Diagrama de Sequência do Fluxo de Login

```mermaid
sequenceDiagram
    autonumber
    actor Cliente as Frontend (LoginForm)
    participant RateLimit as RateLimitMiddleware
    participant Controller as AuthController
    participant Validator as LoginRequestValidator
    participant UseCase as LoginUseCase
    participant RepoUser as PdoUserRepository
    participant RepoCred as PdoCredentialRepository
    participant Hasher as Argon2idHasher
    participant TokenSvc as JwtTokenService
    participant DB as MariaDB (futlendas_dev)

    Cliente->>RateLimit: POST /api/v1/auth/login {email, password}
    RateLimit->>RateLimit: Verifica tentativas recentes por IP/Email
    alt Tentativas excedidas
        RateLimit-->>Cliente: HTTP 429 Too Many Requests
    end
    RateLimit->>Controller: Encaminha Requisição
    Controller->>Validator: Valida formato do payload
    alt Payload inválido
        Validator-->>Cliente: HTTP 422 Unprocessable Entity
    end
    Controller->>UseCase: execute(LoginInputDTO)
    UseCase->>RepoUser: findByNormalizedEmail(email)
    RepoUser->>DB: SELECT * FROM usuarios WHERE email = :email
    DB-->>RepoUser: Registro do Usuário
    
    UseCase->>RepoCred: findActivePasswordCredential(userId)
    RepoCred->>DB: SELECT * FROM credenciais WHERE usuario_id = :id AND tipo = 'PASSWORD'
    DB-->>RepoCred: Hash Argon2id
    
    UseCase->>Hasher: verify(password, password_hash)
    alt Senha incorreta ou usuário inexistente
        Hasher-->>UseCase: False (com verificação constant-time)
        UseCase-->>Cliente: HTTP 401 "E-mail ou senha incorretos."
    end
    
    UseCase->>TokenSvc: generateTokens(user)
    TokenSvc-->>UseCase: accessToken (15m) + refreshToken (7d)
    UseCase->>DB: INSERT INTO sessoes_tokens (jti, user_id, hash, expira_em)
    UseCase-->>Controller: AuthResultDTO
    Controller-->>Cliente: HTTP 200 OK + Set-Cookie (refreshToken) + JSON (accessToken, user)
```

---

## 5. Plano de Testes Automatizados do Backend

A estratégia de testes do backend seguirá a pirâmide de testes para garantir cobertura ampla e execução rápida:

1. **Testes Unitários (Domain & Application)**:
   - Validação de regras puras do `Email` (rejeição de sintaxe inválida, normalização lowercase e trim).
   - Validação de integridade do `Argon2idPasswordHasher` (geração de hash, verificação positiva e rejeição de senhas incorretas).
   - Teste do `LoginUseCase` com mocks de repositório (cenários: sucesso, credenciais incorretas, conta bloqueada, usuário desativado).
2. **Testes de Integração (Infrastructure & Database)**:
   - Teste das migrations (aplicação de DDL e rollback garantindo integridade de chaves estrangeiras).
   - Teste dos repositórios PDO executando queries parametrizadas reais contra o banco de teste.
3. **Testes End-to-End de API (HTTP)**:
   - Requisições reais simuladas para `POST /api/v1/auth/login`.
   - Teste de bloqueio de força bruta após 5 tentativas consecutivas com senha errada.
   - Teste de proteção de rotas privadas sem header `Authorization` (HTTP 401).
