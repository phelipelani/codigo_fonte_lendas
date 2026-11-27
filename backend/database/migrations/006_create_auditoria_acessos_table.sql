-- Migration 006: Auditoria de acessos e tentativas de autenticação
CREATE TABLE IF NOT EXISTS auditoria_acessos (
    id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
    usuario_id VARCHAR(36) DEFAULT NULL,
    email_tentativa VARCHAR(191) NOT NULL,
    evento VARCHAR(50) NOT NULL,
    ip_origem VARCHAR(45) NOT NULL,
    user_agent VARCHAR(255) NOT NULL,
    criado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    KEY idx_auditoria_email (email_tentativa),
    KEY idx_auditoria_data (criado_em)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
