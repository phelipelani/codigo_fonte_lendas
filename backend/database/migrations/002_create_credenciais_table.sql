-- Migration 002: Criação da tabela de credenciais de autenticação
CREATE TABLE IF NOT EXISTS credenciais (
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
