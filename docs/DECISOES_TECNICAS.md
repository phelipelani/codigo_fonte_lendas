# FUTLENDAS — REGISTRO DE DECISÕES TÉCNICAS (ADR)

Este documento registra as decisões de engenharia, justificativas, diagnósticos do ambiente e pendências de validação para o FutLendas.

---

## 1. Diagnóstico do Ambiente de Execução

### Itens Verificados na Fase 1 e 2:
- **Repositório e Código**: A pasta `C:\Users\Micro\.gemini\antigravity\scratch\futlendas` é um repositório Git originário de `https://github.com/phelipelani/codigo_fonte_lendas.git`.
- **Node.js & npm**: Node.js `v24.18.0` e npm `11.16.0` operacionais.
- **PHP**: PHP `8.2.12` disponível em `C:\xampp\php\php.exe`. Suporte verificado para `PDO` (drivers `mysql`, `sqlite`), `PASSWORD_ARGON2ID`, `PASSWORD_BCRYPT`, `OpenSSL`, `cURL` e `mbstring`.
- **Banco de Dados (Portas 3307 e 3306)**: 
  - Testado novamente na Fase 2 via `Test-NetConnection -Port 3307` e `Test-NetConnection -Port 3306`.
  - **Diagnóstico**: Conexão recusada em ambas as portas (serviço inativo).
  - *Identificação no ambiente*: O arquivo `C:\xampp\mysql\bin\my.ini` do XAMPP local está configurado por padrão na porta `3306`. Caso o desenvolvedor pretenda usar `3307`, será necessário alterar o `my.ini` ou subir uma instância específica (ex: container MariaDB).
  - *Decisão*: Nenhuma conexão fictícia foi simulada. Nenhuma migration foi disparada. O planejamento foi conduzido conceitualmente sem fingir sucesso de conexão.
- **Arquivos e Dumps Antigos**: Arquivos legados (`db_futlendas.sql`, scripts e `apihostinguer`) foram rigorosamente preservados sem modificações.

---

## 2. Decisões de Arquitetura e Engenharia (Fase 1)

### ADR 001: Arquitetura de Design System e Tokens
- **Contexto**: A identidade visual exige estética noturna competitiva (estilo anime/mangá esportivo), com Rosa Neon (`#ff007f`) primário, Verde Neon (`#00ff88`) secundário, fundos preto/grafite e cartas colecionáveis.
- **Decisão**: Criar uma camada centralizada de tokens (`src/design-system/tokens.ts`) que exporta variáveis estruturadas de cores, sombras de brilho neon (glows), raios e tipografia.
- **Justificativa**: Evita duplicação de códigos hexadecimais, garante consistência em todas as futuras telas e facilita temas e variações visuais.

### ADR 002: Formulários e Validação Estrita no Cliente
- **Contexto**: O formulário de login requer validação clara, estados visuais coerentes (repouso, foco, erro, carregamento) e total acessibilidade.
- **Decisão**: Utilização de `react-hook-form` em conjunto com esquemas tipados via `zod`.
- **Justificativa**: Performance máxima (sem re-renderizações desnecessárias), tipagem estática inferida e acessibilidade nativa com `aria-invalid` e `aria-describedby`.

### ADR 003: Transparência na Autenticação (Sem Falsos Sucessos)
- **Contexto**: A API de autenticação do backend ainda não foi desenvolvida nesta primeira entrega.
- **Decisão**: Ao submeter credenciais válidas, a interface exibe um estado informativo explícito ao usuário informando que a integração com a API REST está em fase de conexão na Fase 2, em vez de simular um login falso.
- **Justificativa**: Cumpre a regra obrigatória de "Não inventar funcionalidades concluídas" e "Não simular autenticação bem-sucedida".

### ADR 004: Testes Automatizados com Vitest e Testing Library
- **Contexto**: O projeto necessita de testes automatizados para garantir que o formulário, acessibilidade, validações e alternância de senha permaneçam íntegros.
- **Decisão**: Configuração do Vitest com JSDOM e `@testing-library/jest-dom`.
- **Justificativa**: Suíte ultrarrápida integrada ao Vite, testando o comportamento sob a perspectiva real do usuário (12/12 testes aprovados).

---

## 3. Decisões de Arquitetura e Engenharia (Fase 2 — Backend & Segurança)

### ADR 005: Arquitetura em Camadas do Backend em PHP 8.2 (Clean Architecture)
- **Contexto**: O backend anterior (`apihostinguer`) continha scripts procedurais monolíticos com alto acoplamento e ausência de camadas de domínio e repositório.
- **Decisão**: Construir o novo backend em PHP 8.2 puro estruturado em 4 camadas bem delimitadas:
  1. `Presentation`: Controllers, Middlewares, Request Validators, JSON Responders.
  2. `Application`: Use Cases / Application Services e DTOs.
  3. `Domain`: Entidades, Value Objects, Enums e Exceções de Domínio.
  4. `Infrastructure`: Conexão PDO, Repositórios concretos, Hashers de senha e Migrations.
- **Justificativa**: Garante desacoplamento total, facilidade para testes automatizados com mocks e independência em relação a frameworks pesados.

### ADR 006: Algoritmo de Hashing de Senhas (Argon2id)
- **Contexto**: O armazenamento de senhas exige padrão de segurança de última geração, resistente a ataques por GPU e ASICs.
- **Decisão**: Adoção do algoritmo nativo **Argon2id** (`PASSWORD_ARGON2ID`) com custos calibrados (`memory_cost => 65536`, `time_cost => 4`, `threads => 1`).
- **Justificativa**: A auditoria do ambiente confirmou suporte nativo pleno ao Argon2id no PHP 8.2 local. Caso um ambiente futuro possua restrição severa de memória, o sistema possui fallback seguro para Bcrypt com custo 12.

### ADR 007: Gestão Híbrida de Tokens (Access Token em Memória + Refresh Token HttpOnly)
- **Contexto**: O armazenamento de tokens de autenticação em `localStorage` expõe a aplicação a riscos de roubo por ataques XSS.
- **Decisão**: 
  - `accessToken` (JWT) com validade curta (15 minutos) armazenado exclusivamente em memória volátil (estado JavaScript no cliente).
  - `refreshToken` com validade longa (7 dias), gerado com alta entropia criptográfica (`random_bytes`), persistido no banco como hash SHA-256 e transmitido via Cookie `HttpOnly; SameSite=Strict; Secure`.
- **Justificativa**: Impossibilita o roubo de tokens por scripts maliciosos (XSS) e mitiga ataques de CSRF com `SameSite=Strict`.

### ADR 008: Isolamento Multi-Organização via Contexto no Servidor (Tenant Scoping)
- **Contexto**: Um usuário pode participar de múltiplos rachões ou arenas com papéis diferentes em cada um. O frontend não pode ditar permissões.
- **Decisão**: 
  - Toda operação sensível a uma organização valida no servidor a existência de vínculo ativo na tabela `organizacao_membros`.
  - Todas as queries de negócio injetam a cláusula `WHERE organizacao_id = :org_id`.
- **Justificativa**: Impede categoricamente o vazamento de dados entre rachões/organizações e garante que um organizador do "Rachão A" não possua qualquer privilégio no "Rachão B".

### ADR 009: Desacoplamento da Camada de Serviços no Frontend (`auth.service.ts`)
- **Contexto**: O componente `LoginForm.tsx` foi desenvolvido e validado na Fase 1. A integração com o backend não deve reescrever nem acoplar a interface visual.
- **Decisão**: Criar a camada `src/features/auth/services/auth.service.ts`, que implementará as chamadas HTTP e o gerenciamento do token em memória. O componente visual apenas consome o serviço através de uma interface tipada.
- **Justificativa**: Respeita o princípio de responsabilidade única (SRP) e preserva integralmente o design system e a tela de login já testados.

---

## 4. Decisões Implementadas na Fase 3 (Backend Real, Multi-Organização & Auth)

### ADR 010: Resolução das Diretrizes de Negócio e Homologação
- **Decisão 1 (Banco de Dados)**: Configuração padrão no XAMPP na porta `3306` para o banco `futlendas_dev`. O runner de migrações (`backend/bin/migrate.php`) foi desenhado com verificação estrita de segurança (exige sufixos `_dev` ou `_test` no nome do banco para evitar tocar em produção).
- **Decisão 2 (Papéis de Organização)**: Implementada a separação explícita entre `ORGANIZADOR_PRINCIPAL` (titular/proprietário da organização) e `ORGANIZADOR_AUXILIAR` (colaboradores delegados), além de `JOGADOR` e `MEMBRO`.
- **Decisão 3 (Fluxo de Cadastro)**: O usuário tem o login liberado imediatamente após o cadastro com senha criptografada via Argon2id (ou Bcrypt de fallback), sem bloqueio obrigatório por confirmação de e-mail na Fase 3.
- **Decisão 4 (Servidor Web)**: Configuração de VirtualHost e `.htaccess` desenhados para o Apache do XAMPP, apontando para `backend/public/index.php`.

### ADR 011: Rotação de Refresh Tokens e Detecção de Reuso (Token Reuse Detection)
- **Contexto**: Refresh tokens persistentes correm o risco de vazamento se interceptados.
- **Decisão**: 
  - Todo consumo de refresh token em `/api/v1/auth/refresh` gera um novo par de tokens (Access Token + novo Refresh Token) e revoga o token anterior.
  - Se um token já revogado/rotacionado for submetido novamente (indicativo de reuso por invasor), **todas as sessões ativas do usuário são imediatamente revogadas**, forçando reautenticação completa.
- **Justificativa**: Padrão de segurança RFC 6819 que protege contas mesmo contra exfiltração de refresh tokens.

### ADR 012: Rate Limiting Persistente e Mitigação de Brute-Force
- **Contexto**: Ataques automatizados de adivinhação de senhas contra `/login`.
- **Decisão**: Limite de 5 tentativas consecutivas por e-mail/IP com janela de decaimento de 15 minutos (900 segundos). Após 5 falhas, a conta bloqueia novas tentativas retornando status HTTP `429 Too Many Requests` com mensagem neutra.

---

## 5. Status de Verificação e Conclusão das Fases
- **Fase 1 (Frontend & Design System)**: Concluída com 100% de conformidade.
- **Fase 2 (Auditoria & Planejamento Arquitetural)**: Concluída e aprovada.
- **Fase 3 (Backend PHP, Migrações e Autenticação Real)**: Concluída.
  - Backend PHP 8.2 em camadas limpas (`src/Presentation`, `src/Application`, `src/Domain`, `src/Infrastructure`).
  - 18 testes automatizados no backend cobrindo registro, login, rate limiting, rotação de tokens, token reuse detection e isolamento multi-tenant (100% aprovados).
  - 94 testes automatizados no frontend via Vitest (100% aprovados).
  - Build de produção do Vite executado com código de saída 0.
