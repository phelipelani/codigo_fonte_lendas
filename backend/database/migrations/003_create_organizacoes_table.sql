-- Migration 003: Criação da tabela de organizações (Rachões e Arenas)
CREATE TABLE IF NOT EXISTS organizacoes (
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
