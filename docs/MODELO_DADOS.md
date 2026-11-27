# FUTLENDAS — MODELO DE DADOS & PERSISTÊNCIA (FASE 2)

Este documento descreve a modelagem relacional de dados para o FutLendas, o desacoplamento de entidades e o plano de migrações versionadas para o MariaDB/MySQL.

---

## 1. Princípios da Modelagem de Dados

1. **Desacoplamento de Identidade e Papéis**:
   - A pessoa física possui um único registro em `usuarios`.
   - As credenciais de acesso (senha, OAuth) ficam isoladas em `credenciais`.
   - O vínculo com grupos de futebol, rachões e quadras é estabelecido através de `organizacao_membros`.
2. **Multi-Tenancy Lógico (Isolamento por Organização)**:
   - Toda entidade operacional (partidas, mensalidades, convocações, configurações) conterá obrigatoriamente a chave estrangeira `organizacao_id`.
   - Nenhuma query de negócio é executada sem o escopo de `organizacao_id`.
3. **Imutabilidade e Rastreabilidade**:
   - Campos de auditoria universais: `criado_em`, `atualizado_em` e `deletado_em` (soft delete quando aplicável).
   - Log explícito de auditoria para ações sensíveis de segurança em `auditoria_acessos`.

---

## 2. Diagrama Entidade-Relacionamento (ER)

```mermaid
erDiagram
    USUARIOS ||--o{ CREDENCIAIS : possui
    USUARIOS ||--o| PERFIS_ATLETAS : possui
    USUARIOS ||--o{ ORGANIZACAO_MEMBROS : participa
    USUARIOS ||--o{ SESSOES_TOKENS : mantem
    USUARIOS ||--o{ AUDITORIA_ACESSOS : registra
    
    ORGANIZACOES ||--o{ ORGANIZACAO_MEMBROS : contem
    ORGANIZACOES ||--o{ SESSOES_TOKENS : contextualiza
    
    USUARIOS {
        varchar id PK "UUID / Identificador Global"
        varchar nome "Nome completo do usuário"
        varchar email UK "E-mail normalizado único"
        varchar telefone "Telefone / WhatsApp"
        enum status "ATIVO, PENDENTE, SUSPENSO"
        enum papel_global "SUPERADMIN, SUPORTE, USUARIO"
        datetime criado_em
        datetime atualizado_em
    }

    CREDENCIAIS {
        varchar id PK "UUID"
        varchar usuario_id FK "Chave estrangeira para USUARIOS"
        enum tipo "PASSWORD, GOOGLE_OAUTH"
        varchar identificador "E-mail ou ID do provedor"
        varchar hash_segredo "Hash Argon2id ou token do provedor"
        int tentativas_falhas "Contador para rate limit / lockout"
        datetime bloqueado_ate "Timestamp de expiração do bloqueio temporário"
        datetime criado_em
        datetime atualizado_em
    }

    PERFIS_ATLETAS {
        varchar id PK "UUID"
        varchar usuario_id FK "1:1 com USUARIOS"
        varchar apelido "Nome na camisa / apelido"
        varchar posicao_principal "ATACANTE, MEIA, ZAGUEIRO, GOLEIRO, LATERAL"
        varchar numero_camisa "Número preferido"
        varchar perna_boa "DESTRO, CANHOTO, AMBIDESTRO"
        int rating_geral "Over da carta (ex: 94)"
        varchar foto_url "Caminho seguro da foto"
        datetime criado_em
        datetime atualizado_em
    }

    ORGANIZACOES {
        varchar id PK "UUID"
        varchar criador_id FK "Referência ao USUARIOS criador"
        varchar nome "Nome da organização (Rachão ou Arena)"
        varchar slug UK "Identificador na URL (ex: rachao-amigos)"
        enum tipo "RACHAO, ARENA_QUADRA, LIGA_INDEPENDENTE"
        enum visibilidade "PUBLICO, PRIVADO, CONVITE"
        varchar logo_url
        datetime criado_em
        datetime atualizado_em
    }

    ORGANIZACAO_MEMBROS {
        varchar id PK "UUID"
        varchar organizacao_id FK
        varchar usuario_id FK
        enum papel_contextual "ORGANIZADOR, GESTOR_QUADRA, MENSALISTA, AVULSO, CONVIDADO"
        enum status_membro "ATIVO, PENDENTE_APROVACAO, INATIVO, EXPULSO"
        datetime ingressou_em
        datetime atualizado_em
    }

    SESSOES_TOKENS {
        varchar id PK "UUID / JTI"
        varchar usuario_id FK
        varchar organizacao_ativa_id FK "Contexto ativo (opcional)"
        varchar token_hash "Hash SHA-256 do Refresh Token"
        varchar ip_origem
        varchar user_agent
        boolean revogado
        datetime expira_em
        datetime criado_em
    }

    AUDITORIA_ACESSOS {
        bigint id PK "Auto Increment"
        varchar usuario_id FK "Nullable"
        varchar email_tentativa
        enum evento "LOGIN_SUCESSO, LOGIN_FALHA, SENHA_ALTERADA, LOGOUT"
        varchar ip_origem
        varchar user_agent
        datetime criado_em
    }
```

---

## 3. Especificação DDL Conceitual das Tabelas

> [!NOTE]
> Estes esquemas DDL representam o desenho estrutural planejado para as migrações da Fase 2. Nenhuma migration foi executada ou aplicada no banco nesta etapa de planejamento.

### 3.1. Tabela `usuarios`
```sql
CREATE TABLE usuarios (
    id VARCHAR(36) NOT NULL,
    nome VARCHAR(120) NOT NULL,
    email VARCHAR(191) NOT NULL,
    telefone VARCHAR(20) DEFAULT NULL,
    status ENUM('ATIVO', 'PENDENTE', 'SUSPENSO') NOT NULL DEFAULT 'PENDENTE',
    papel_global ENUM('SUPERADMIN', 'SUPORTE', 'USUARIO') NOT NULL DEFAULT 'USUARIO',
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    deletado_em DATETIME DEFAULT NULL,
    PRIMARY KEY (id),
    UNIQUE KEY uk_usuarios_email (email)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3.2. Tabela `credenciais`
```sql
CREATE TABLE credenciais (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    tipo ENUM('PASSWORD', 'GOOGLE_OAUTH') NOT NULL DEFAULT 'PASSWORD',
    identificador VARCHAR(191) NOT NULL,
    hash_segredo VARCHAR(255) NOT NULL,
    tentativas_falhas TINYINT UNSIGNED NOT NULL DEFAULT 0,
    bloqueado_ate DATETIME DEFAULT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_credenciais_usuario_tipo (usuario_id, tipo),
    KEY idx_credenciais_identificador (identificador),
    CONSTRAINT fk_credenciais_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3.3. Tabela `perfis_atletas`
```sql
CREATE TABLE perfis_atletas (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    apelido VARCHAR(60) NOT NULL,
    posicao_principal ENUM('GOLEIRO', 'ZAGUEIRO', 'LATERAL', 'VOLANTE', 'MEIA', 'ATACANTE') NOT NULL,
    numero_camisa VARCHAR(4) DEFAULT NULL,
    perna_boa ENUM('DESTRO', 'CANHOTO', 'AMBIDESTRO') NOT NULL DEFAULT 'DESTRO',
    rating_geral SMALLINT UNSIGNED NOT NULL DEFAULT 60,
    foto_url VARCHAR(255) DEFAULT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_perfis_usuario (usuario_id),
    CONSTRAINT fk_perfis_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3.4. Tabela `organizacoes`
```sql
CREATE TABLE organizacoes (
    id VARCHAR(36) NOT NULL,
    criador_id VARCHAR(36) NOT NULL,
    nome VARCHAR(100) NOT NULL,
    slug VARCHAR(120) NOT NULL,
    tipo ENUM('RACHAO', 'ARENA_QUADRA', 'LIGA_INDEPENDENTE') NOT NULL DEFAULT 'RACHAO',
    visibilidade ENUM('PUBLICO', 'PRIVADO', 'CONVITE') NOT NULL DEFAULT 'CONVITE',
    logo_url VARCHAR(255) DEFAULT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_organizacoes_slug (slug),
    CONSTRAINT fk_organizacoes_criador FOREIGN KEY (criador_id) REFERENCES usuarios (id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3.5. Tabela `organizacao_membros`
```sql
CREATE TABLE organizacao_membros (
    id VARCHAR(36) NOT NULL,
    organizacao_id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    papel_contextual ENUM('ORGANIZADOR', 'GESTOR_QUADRA', 'MENSALISTA', 'AVULSO', 'CONVIDADO') NOT NULL DEFAULT 'CONVIDADO',
    status_membro ENUM('ATIVO', 'PENDENTE_APROVACAO', 'INATIVO', 'EXPULSO') NOT NULL DEFAULT 'PENDENTE_APROVACAO',
    ingressou_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_organizacao_usuario (organizacao_id, usuario_id),
    CONSTRAINT fk_membros_organizacao FOREIGN KEY (organizacao_id) REFERENCES organizacoes (id) ON DELETE CASCADE,
    CONSTRAINT fk_membros_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

### 3.6. Tabela `sessoes_tokens`
```sql
CREATE TABLE sessoes_tokens (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    organizacao_ativa_id VARCHAR(36) DEFAULT NULL,
    token_hash CHAR(64) NOT NULL,
    ip_origem VARCHAR(45) NOT NULL,
    user_agent VARCHAR(255) NOT NULL,
    revogado TINYINT(1) NOT NULL DEFAULT 0,
    expira_em DATETIME NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_sessoes_hash (token_hash),
    KEY idx_sessoes_usuario (usuario_id),
    CONSTRAINT fk_sessoes_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
```

---

## 4. Estratégia de Migrações Versionadas

Para garantir rastreabilidade, independência e reprodutibilidade entre ambientes de desenvolvimento, homologação e produção, o sistema utilizará um runner CLI próprio em PHP (`backend/bin/migrate.php`):

1. **Convenção de Nomes dos Arquivos de Migração**:
   - `001_create_usuarios_table.sql`
   - `002_create_credenciais_table.sql`
   - `003_create_perfis_atletas_table.sql`
   - `004_create_organizacoes_table.sql`
   - `005_create_organizacao_membros_table.sql`
   - `006_create_sessoes_tokens_table.sql`
   - `007_create_auditoria_acessos_table.sql`
2. **Tabela de Controle (`migrations_log`)**:
   ```sql
   CREATE TABLE IF NOT EXISTS migrations_log (
       id INT AUTO_INCREMENT PRIMARY KEY,
       migration VARCHAR(191) NOT NULL UNIQUE,
       executado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
       lote INT NOT NULL
   ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
   ```
3. **Comandos Suportados**:
   - `php backend/bin/migrate.php up`: Executa todas as migrações pendentes em uma transação segura.
   - `php backend/bin/migrate.php down`: Reverte o último lote aplicado.
   - `php backend/bin/migrate.php status`: Exibe as migrações aplicadas e pendentes.
