# FUTLENDAS — ROADMAP DE DESENVOLVIMENTO

Este documento estabelece as fases de entrega do FutLendas, indicando dependências, entregáveis e critérios de avanço entre etapas.

```mermaid
flowchart LR
    Fase1["Fase 1: Frontend & Design System (Concluída)"] --> Fase2["Fase 2: Auditoria & Planejamento (Concluída)"]
    Fase2 --> Fase3["Fase 3: Backend PHP, DB & Auth Real (Concluída)"]
    Fase3 --> Fase4["Fase 4: Multi-Organizações & Gestão de Quadras"]
    Fase4 --> Fase5["Fase 5: Partidas, Presença & Estatísticas"]
    Fase5 --> Fase6["Fase 6: Monetização SaaS & Financeiro"]
```

---

## Detalhamento das Fases

### Fase 1: Fundação do Frontend e Identidade de Login (Concluída)
- **Objetivo**: Estabelecer a fundação tecnológica do cliente web, tokens de design system, componentes atômicos acessíveis, tela de login fiel à direção artística e suíte de testes unitários.
- **Entregáveis**:
  - Documentação em `/docs`.
  - Design Tokens (paleta neon pink, neon green, grafite e preto).
  - Componentes atômicos reutilizáveis (`Button`, `Input`, `Card`, `Badge`).
  - Tela de login com estética anime/mangá e visualização da Carta de Atleta Colecionável.
  - Testes automatizados de validação de formulário e acessibilidade via Vitest.
  - Build de produção verificado sem erros.
- **Status**: Concluído (100% dos testes aprovados).

---

### Fase 2: Auditoria Técnica e Planejamento da Arquitetura (Concluída)
- **Objetivo**: Realizar o diagnóstico aprofundado do ambiente local, auditoria de segurança dos arquivos legados, planejamento das camadas do backend PHP e modelagem conceitual do banco de dados relacional.
- **Entregáveis**:
  - Auditoria completa dos componentes React, rotas, dependências e do runtime PHP 8.2.12.
  - Definição da arquitetura limpa em 4 camadas (Presentation, Application, Domain, Infrastructure).
  - Documento de modelo de dados relacional (`docs/MODELO_DADOS.md`).
  - Documento de plano de backend (`docs/PLANO_BACKEND.md`).
  - Diagnóstico de portas do MariaDB/MySQL (portas 3306 e 3307 inativas).
- **Status**: Concluído e aprovado.

---

### Fase 3: Backend PHP, Banco de Dados e Autenticação Real (Concluída)
- **Objetivo**: Implementação do backend limpo em PHP 8.2, migrações de dados versionadas, autenticação real com criptografia Argon2id, tokens com rotação e controle multi-tenant, e conexão transparente com o frontend React.
- **Entregáveis**:
  - Camadas estruturadas em `backend/src/` (Presentation, Application, Domain, Infrastructure).
  - Runner CLI de migrações com validação de ambiente seguro (`backend/bin/migrate.php`).
  - 6 Migrations versionadas: `usuarios`, `credenciais_auth`, `sessoes_ativas`, `organizacoes`, `organizacao_membros`, `auditoria_acessos`.
  - Hashing seguro via Argon2id (com fallback Bcrypt).
  - Rotação de refresh token com detecção de reuso (RFC 6819) e rate limiting contra força bruta.
  - Endpoints REST `/api/v1/auth/register`, `/login`, `/refresh`, `/logout`, `/me`.
  - Serviços de autenticação desacoplados no frontend (`src/features/auth/services/auth.service.ts`).
  - 18 testes automatizados do backend aprovados e 94 testes do frontend aprovados.
- **Status**: Concluído.

---

### Fase 4: Gestão de Multi-Organizações no Frontend, Quadras e Presença (Próxima)
- **Dependências**: Fase 3 concluída.
- **Objetivo**: Automatizar o fluxo operacional do dia da pelada.
- **Entregáveis**:
  - Cadastro de quadras e regras de agendamento.
  - Lista de presença: mensalistas automáticos, confirmação de avulsos e fila de espera.
  - Algoritmo de sorteio de equipes equilibradas baseado em notas dos atletas.
- **Critério de Saída**: Realização de uma rodada completa com lista de presença confirmada e times sorteados.

---

### Fase 5: Sumula Digital, Estatísticas e Cartas Colecionáveis
- **Dependências**: Fase 4 concluída.
- **Objetivo**: Alimentar a gamificação esportiva e o histórico dos atletas.
- **Entregáveis**:
  - Painel de cronômetro e registro de gols, assistências e cartões.
  - Atualização dinâmica de atributos da Carta do Atleta (over, vitórias, gols).
  - Rankings gerais e murais de premiações ("Craque da Rodada", "Artilheiro").
- **Critério de Saída**: Atletas visualizando a evolução de suas cartas e estatísticas em tempo real após o fechamento da súmula.

---

### Fase 6: Módulo Financeiro e Planos Comerciais (SaaS)
- **Dependências**: Fase 5 concluída e regras comerciais homologadas pelo PO.
- **Objetivo**: Monetização da plataforma e gestão de caixa das peladas.
- **Entregáveis**:
  - Controle de mensalidades de jogadores por PIX/cartão.
  - Planos de assinatura do FutLendas para organizadores e donos de arena.
  - Relatórios de inadimplência e fluxo de caixa.
