-- =============================================================================
-- Migration 012: Modulo Financeiro LendaCoins + Integracao Mercado Pago (Orders Pix)
-- Data: 2026-12-05
-- Segura, aditiva e idempotente (nao remove nem altera saldos/historicos existentes).
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Garantir existencia da carteira oficial unica (`bets_carteira`)
--    Em producao ja existe com saldos DECIMAL(10,2); em dev garante criacao.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `bets_carteira` (
  `usuario_id` INT(11) NOT NULL,
  `saldo` DECIMAL(10,2) DEFAULT 0.00,
  `lucro_prejuizo_total` DECIMAL(10,2) DEFAULT 0.00,
  PRIMARY KEY (`usuario_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 2. Extrato oficial imutavel de movimentacoes da carteira (`carteira_movimentacoes`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `carteira_movimentacoes` (
  `id` BIGINT(20) NOT NULL AUTO_INCREMENT,
  `usuario_id` INT(11) NOT NULL,
  `tipo` ENUM(
    'saldo_inicial',
    'recarga_pix',
    'compra_pacote',
    'aposta_debito',
    'aposta_premio',
    'estorno_aposta',
    'aposta_reversao_debito',
    'ajuste_admin_credito',
    'ajuste_admin_debito',
    'reembolso_recarga',
    'contestacao_recarga'
  ) NOT NULL,
  `direcao` ENUM('credito', 'debito') NOT NULL,
  `valor_lendacoins` DECIMAL(10,2) NOT NULL,
  `saldo_anterior` DECIMAL(10,2) NOT NULL,
  `saldo_posterior` DECIMAL(10,2) NOT NULL,
  `referencia_tipo` VARCHAR(50) DEFAULT NULL,
  `referencia_id` VARCHAR(100) DEFAULT NULL,
  `idempotency_key` VARCHAR(120) DEFAULT NULL,
  `descricao` VARCHAR(255) NOT NULL,
  `executado_por_usuario_id` INT(11) DEFAULT NULL,
  `meta_json` LONGTEXT DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_cm_idempotency` (`idempotency_key`),
  KEY `idx_cm_usuario_data` (`usuario_id`, `criado_em`),
  KEY `idx_cm_tipo` (`tipo`),
  KEY `idx_cm_ref` (`referencia_tipo`, `referencia_id`),
  CONSTRAINT `fk_cm_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- Garante ENUM completo mesmo se carteira_movimentacoes tiver sido criada em versao anterior da 012
ALTER TABLE `carteira_movimentacoes`
  MODIFY COLUMN `tipo` ENUM(
    'saldo_inicial',
    'recarga_pix',
    'compra_pacote',
    'aposta_debito',
    'aposta_premio',
    'estorno_aposta',
    'aposta_reversao_debito',
    'ajuste_admin_credito',
    'ajuste_admin_debito',
    'reembolso_recarga',
    'contestacao_recarga'
  ) NOT NULL;

-- -----------------------------------------------------------------------------
-- 3. Controle completo de recargas Pix (`financeiro_recargas`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `financeiro_recargas` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `codigo_recarga` VARCHAR(40) NOT NULL,
  `usuario_id` INT(11) NOT NULL,
  `pacote_codigo` VARCHAR(32) NOT NULL,
  `pacote_nome` VARCHAR(80) NOT NULL,
  `quantidade_lendacoins` INT(11) NOT NULL,
  `valor_base_centavos` INT(11) NOT NULL,
  `taxa_bps_snapshot` INT(11) NOT NULL DEFAULT 0,
  `taxa_fixa_centavos_snapshot` INT(11) NOT NULL DEFAULT 0,
  `taxa_cliente_centavos` INT(11) NOT NULL DEFAULT 0,
  `total_centavos` INT(11) NOT NULL,
  `moeda` CHAR(3) NOT NULL DEFAULT 'BRL',
  `tarifa_gateway_centavos` INT(11) DEFAULT NULL,
  `valor_liquido_centavos` INT(11) DEFAULT NULL,
  `gateway` VARCHAR(32) NOT NULL DEFAULT 'mercadopago',
  `ambiente` VARCHAR(16) NOT NULL DEFAULT 'sandbox',
  `mp_order_id` VARCHAR(100) DEFAULT NULL,
  `mp_payment_id` VARCHAR(100) DEFAULT NULL,
  `external_reference` VARCHAR(100) NOT NULL,
  `idempotency_key` VARCHAR(100) NOT NULL,
  `status` ENUM(
    'criada',
    'pendente',
    'aprovada',
    'expirada',
    'cancelada',
    'rejeitada',
    'reembolsada',
    'contestada',
    'erro_criacao'
  ) NOT NULL DEFAULT 'criada',
  `status_gateway` VARCHAR(60) DEFAULT NULL,
  `status_detail_gateway` VARCHAR(100) DEFAULT NULL,
  `qr_code` TEXT DEFAULT NULL,
  `qr_code_base64` LONGTEXT DEFAULT NULL,
  `ticket_url` VARCHAR(500) DEFAULT NULL,
  `creditado` TINYINT(1) NOT NULL DEFAULT 0,
  `creditado_em` DATETIME DEFAULT NULL,
  `movimentacao_id` BIGINT(20) DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `atualizado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP() ON UPDATE CURRENT_TIMESTAMP(),
  `aprovado_em` DATETIME DEFAULT NULL,
  `expira_em` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_fr_codigo` (`codigo_recarga`),
  UNIQUE KEY `uk_fr_mp_order` (`mp_order_id`),
  UNIQUE KEY `uk_fr_ext_ref` (`external_reference`),
  UNIQUE KEY `uk_fr_idempotency` (`idempotency_key`),
  UNIQUE KEY `uk_fr_movimentacao` (`movimentacao_id`),
  KEY `idx_fr_usuario_status` (`usuario_id`, `status`, `criado_em`),
  KEY `idx_fr_status_data` (`status`, `criado_em`),
  KEY `idx_fr_mp_payment` (`mp_payment_id`),
  CONSTRAINT `fk_fr_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 4. Log idempotente e auditoria de Webhooks (`financeiro_webhook_eventos`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `financeiro_webhook_eventos` (
  `id` BIGINT(20) NOT NULL AUTO_INCREMENT,
  `gateway` VARCHAR(32) NOT NULL DEFAULT 'mercadopago',
  `event_key` VARCHAR(160) NOT NULL,
  `request_id` VARCHAR(120) DEFAULT NULL,
  `action` VARCHAR(80) DEFAULT NULL,
  `topic` VARCHAR(80) DEFAULT NULL,
  `mp_order_id` VARCHAR(100) DEFAULT NULL,
  `recarga_id` INT(11) DEFAULT NULL,
  `assinatura_valida` TINYINT(1) NOT NULL DEFAULT 0,
  `status_processamento` ENUM(
    'recebido',
    'processado',
    'duplicado',
    'assinatura_invalida',
    'ignorado',
    'erro'
  ) NOT NULL DEFAULT 'recebido',
  `mensagem` VARCHAR(255) DEFAULT NULL,
  `payload_json` LONGTEXT DEFAULT NULL,
  `recebido_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  `processado_em` DATETIME DEFAULT NULL,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_fwe_event_key` (`event_key`),
  KEY `idx_fwe_order` (`mp_order_id`),
  KEY `idx_fwe_recarga` (`recarga_id`),
  KEY `idx_fwe_data` (`recebido_em`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 5. Auditoria administrativa financeira (`financeiro_auditoria_admin`)
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `financeiro_auditoria_admin` (
  `id` BIGINT(20) NOT NULL AUTO_INCREMENT,
  `admin_usuario_id` INT(11) NOT NULL,
  `acao` VARCHAR(80) NOT NULL,
  `alvo_usuario_id` INT(11) DEFAULT NULL,
  `recarga_id` INT(11) DEFAULT NULL,
  `detalhes_json` TEXT DEFAULT NULL,
  `ip_origem` VARCHAR(64) DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  KEY `idx_faa_admin` (`admin_usuario_id`, `criado_em`),
  KEY `idx_faa_recarga` (`recarga_id`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 6. Abertura idempotente de saldo anterior no extrato (`saldo_inicial`)
--    NAO altera nenhum saldo em `bets_carteira` nem inventa historico retroativo.
--    Garante ponto inicial conciliavel para todas as carteiras pre-existentes.
-- -----------------------------------------------------------------------------
INSERT IGNORE INTO `carteira_movimentacoes` (
  `usuario_id`,
  `tipo`,
  `direcao`,
  `valor_lendacoins`,
  `saldo_anterior`,
  `saldo_posterior`,
  `referencia_tipo`,
  `referencia_id`,
  `idempotency_key`,
  `descricao`,
  `executado_por_usuario_id`,
  `meta_json`
)
SELECT
  bc.`usuario_id`,
  'saldo_inicial',
  'credito',
  COALESCE(bc.`saldo`, 0.00),
  0.00,
  COALESCE(bc.`saldo`, 0.00),
  'migracao_012',
  CAST(bc.`usuario_id` AS CHAR),
  CONCAT('saldo_inicial:usuario:', bc.`usuario_id`),
  'Saldo inicial da carteira na implantacao do extrato oficial',
  NULL,
  JSON_OBJECT('origem', 'bets_carteira', 'migration', '012_modulo_financeiro_mercadopago')
FROM `bets_carteira` bc
INNER JOIN `usuarios` u ON u.`id` = bc.`usuario_id`
WHERE NOT EXISTS (
  SELECT 1
  FROM `carteira_movimentacoes` cm
  WHERE cm.`usuario_id` = bc.`usuario_id`
);
