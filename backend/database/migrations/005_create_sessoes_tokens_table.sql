-- Migration 005: Sessões e hashes de tokens (Access e Refresh)
CREATE TABLE IF NOT EXISTS sessoes_tokens (
    id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    organizacao_ativa_id VARCHAR(36) DEFAULT NULL,
    token_hash CHAR(64) NOT NULL,
    tipo VARCHAR(10) NOT NULL DEFAULT 'ACCESS',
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
