-- =============================================================================
-- Migration 011: Cadastro Publico + Vinculacao Bidirecional de Jogadores
-- Data: 2026-12-03
-- Segura, aditiva e idempotente (nao remove nem altera dados existentes).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Garantir coluna `nome` e default seguro em `usuarios.password_hash`
-- -----------------------------------------------------------------------------
SET @has_col_nome := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'nome'
);
SET @sql_add_nome := IF(@has_col_nome = 0,
  'ALTER TABLE `usuarios` ADD COLUMN `nome` VARCHAR(255) DEFAULT NULL AFTER `username`',
  'SELECT 1'
);
PREPARE stmt_nome FROM @sql_add_nome;
EXECUTE stmt_nome;
DEALLOCATE PREPARE stmt_nome;

-- Se existir coluna legada `nome_completo`, aproveita valor como fallback inicial em `nome`
SET @has_col_nome_completo := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'nome_completo'
);
SET @sql_sync_nome := IF(@has_col_nome_completo > 0,
  'UPDATE `usuarios` SET `nome` = COALESCE(`nome`, `nome_completo`) WHERE `nome` IS NULL AND `nome_completo` IS NOT NULL',
  'SELECT 1'
);
PREPARE stmt_sync_nome FROM @sql_sync_nome;
EXECUTE stmt_sync_nome;
DEALLOCATE PREPARE stmt_sync_nome;

ALTER TABLE `usuarios`
  MODIFY COLUMN `password_hash` VARCHAR(255) NOT NULL DEFAULT '';

-- Colunas de comprovacao de posse de contato (nao preenche retroativamente: exige verificacao explicita)
SET @has_col_email_verif := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'email_verificado_em'
);
SET @sql_add_email_verif := IF(@has_col_email_verif = 0,
  'ALTER TABLE `usuarios` ADD COLUMN `email_verificado_em` DATETIME DEFAULT NULL AFTER `email`',
  'SELECT 1'
);
PREPARE stmt_email_verif FROM @sql_add_email_verif;
EXECUTE stmt_email_verif;
DEALLOCATE PREPARE stmt_email_verif;

SET @has_col_wpp_verif := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.COLUMNS
  WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'whatsapp_verificado_em'
);
SET @sql_add_wpp_verif := IF(@has_col_wpp_verif = 0,
  'ALTER TABLE `usuarios` ADD COLUMN `whatsapp_verificado_em` DATETIME DEFAULT NULL AFTER `whatsapp`',
  'SELECT 1'
);
PREPARE stmt_wpp_verif FROM @sql_add_wpp_verif;
EXECUTE stmt_wpp_verif;
DEALLOCATE PREPARE stmt_wpp_verif;

-- Garante unicidade de e-mail se nao existir indice e nao houver duplicatas
SET @has_uk_email := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'usuarios'
    AND NON_UNIQUE = 0
    AND COLUMN_NAME = 'email'
);
SET @dup_emails := (
  SELECT COUNT(*) FROM (
    SELECT LOWER(email) AS em
    FROM `usuarios`
    WHERE email IS NOT NULL AND email <> ''
    GROUP BY LOWER(email)
    HAVING COUNT(*) > 1
  ) d
);
SET @sql_add_uk_email := IF(@has_uk_email = 0 AND @dup_emails = 0,
  'ALTER TABLE `usuarios` ADD UNIQUE KEY `uk_usuarios_email` (`email`)',
  'SELECT 1'
);
PREPARE stmt_uk_email FROM @sql_add_uk_email;
EXECUTE stmt_uk_email;
DEALLOCATE PREPARE stmt_uk_email;

-- -----------------------------------------------------------------------------
-- 2. Garantir relacao 1:1 no banco (`jogadores.usuario_id` UNIQUE)
--    Em MySQL/MariaDB, UNIQUE permite multiplos NULLs (jogadores sem conta).
-- -----------------------------------------------------------------------------
SET @has_uk_jog_user := (
  SELECT COUNT(*) FROM INFORMATION_SCHEMA.STATISTICS
  WHERE TABLE_SCHEMA = DATABASE()
    AND TABLE_NAME = 'jogadores'
    AND NON_UNIQUE = 0
    AND COLUMN_NAME = 'usuario_id'
);
SET @dup_jog_user := (
  SELECT COUNT(*) FROM (
    SELECT usuario_id
    FROM `jogadores`
    WHERE usuario_id IS NOT NULL
    GROUP BY usuario_id
    HAVING COUNT(*) > 1
  ) dj
);
SET @sql_add_uk_jog_user := IF(@has_uk_jog_user = 0 AND @dup_jog_user = 0,
  'ALTER TABLE `jogadores` ADD UNIQUE KEY `uk_jogadores_usuario_id` (`usuario_id`)',
  'SELECT 1'
);
PREPARE stmt_uk_jog FROM @sql_add_uk_jog_user;
EXECUTE stmt_uk_jog;
DEALLOCATE PREPARE stmt_uk_jog;

-- -----------------------------------------------------------------------------
-- 3. Tabela de codigos secretos individuais para auto-vinculacao (Etapa 3)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `jogador_codigos_vinculacao` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `jogador_id` INT(11) NOT NULL,
  `codigo_hash` VARCHAR(255) NOT NULL,
  `codigo_dica` VARCHAR(12) DEFAULT NULL,
  `criado_por` INT(11) DEFAULT NULL,
  `expira_em` DATETIME NOT NULL,
  `usado_em` DATETIME DEFAULT NULL,
  `usado_por_usuario_id` INT(11) DEFAULT NULL,
  `revogado_em` DATETIME DEFAULT NULL,
  `revogado_por` INT(11) DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  KEY `idx_jcv_ativo` (`jogador_id`, `usado_em`, `revogado_em`, `expira_em`),
  KEY `idx_jcv_criado_por` (`criado_por`),
  CONSTRAINT `fk_jcv_jogador` FOREIGN KEY (`jogador_id`) REFERENCES `jogadores` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_jcv_criado_por` FOREIGN KEY (`criado_por`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_jcv_usado_por` FOREIGN KEY (`usado_por_usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL,
  CONSTRAINT `fk_jcv_revogado_por` FOREIGN KEY (`revogado_por`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Tabela de solicitacoes de vinculacao pelo organizador (Etapa 4)
--    Suporta fluxo padrao (aprovacao no app) e fluxo assistido (codigo OTP)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `jogador_vinculacao_solicitacoes` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `jogador_id` INT(11) NOT NULL,
  `usuario_id` INT(11) NOT NULL,
  `solicitado_por_admin_id` INT(11) NOT NULL,
  `modo_autorizacao` ENUM('in_app', 'codigo_assistido') NOT NULL DEFAULT 'in_app',
  `canal_envio` ENUM('app', 'email', 'whatsapp') NOT NULL DEFAULT 'app',
  `destino_mascarado` VARCHAR(120) DEFAULT NULL,
  `codigo_autorizacao_hash` VARCHAR(255) DEFAULT NULL,
  `tentativas_falhas` INT(11) NOT NULL DEFAULT 0,
  `status` ENUM('pendente', 'aprovada', 'recusada', 'cancelada', 'expirada', 'falha_envio') NOT NULL DEFAULT 'pendente',
  `expira_em` DATETIME NOT NULL,
  `autorizado_em` DATETIME DEFAULT NULL,
  `autorizado_ip` VARCHAR(64) DEFAULT NULL,
  `observacao` VARCHAR(255) DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  KEY `idx_jvs_usuario_status` (`usuario_id`, `status`, `expira_em`),
  KEY `idx_jvs_jogador_status` (`jogador_id`, `status`, `expira_em`),
  KEY `idx_jvs_admin` (`solicitado_por_admin_id`),
  CONSTRAINT `fk_jvs_jogador` FOREIGN KEY (`jogador_id`) REFERENCES `jogadores` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_jvs_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_jvs_admin` FOREIGN KEY (`solicitado_por_admin_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Garante ENUM atualizado caso a tabela ja exista de execucao anterior da migration 011
ALTER TABLE `jogador_vinculacao_solicitacoes`
  MODIFY COLUMN `status` ENUM('pendente', 'aprovada', 'recusada', 'cancelada', 'expirada', 'falha_envio') NOT NULL DEFAULT 'pendente';

-- -----------------------------------------------------------------------------
-- 5. Tabela de verificacao de posse de contato (e-mail e WhatsApp)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `usuario_verificacao_contatos` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` INT(11) NOT NULL,
  `canal` ENUM('email', 'whatsapp') NOT NULL,
  `destino` VARCHAR(255) NOT NULL,
  `codigo_hash` VARCHAR(255) NOT NULL,
  `tentativas_falhas` INT(11) NOT NULL DEFAULT 0,
  `expira_em` DATETIME NOT NULL,
  `verificado_em` DATETIME DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  KEY `idx_uvc_ativo` (`usuario_id`, `canal`, `verificado_em`, `expira_em`),
  CONSTRAINT `fk_uvc_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Tabela de auditoria de vinculacoes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `vinculacao_auditoria` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `jogador_id` INT(11) NOT NULL,
  `usuario_id` INT(11) NOT NULL,
  `metodo` ENUM('auto_codigo', 'organizador_aprovacao', 'organizador_assistido', 'convite_legado', 'convite_google') NOT NULL,
  `executado_por_usuario_id` INT(11) DEFAULT NULL,
  `solicitacao_id` INT(11) DEFAULT NULL,
  `ip_origem` VARCHAR(64) DEFAULT NULL,
  `detalhes` TEXT DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  KEY `idx_va_jogador` (`jogador_id`),
  KEY `idx_va_usuario` (`usuario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
