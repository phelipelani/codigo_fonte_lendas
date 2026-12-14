-- =============================================================================
-- Migration 013: Sistema Oficial de XP de Carreira, Níveis (Lv 1 a Lv 12+) e Recompensas
-- Data: 2026-12-11
-- Segura, aditiva e idempotente. Preserva integralmente jogadores.nivel (0..10)
-- para o balanceamento técnico de equipes nos Rachões e Campeonatos.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- 1. Adicionar tipo 'recompensa_nivel_xp' ao extrato imutável da carteira oficial
-- -----------------------------------------------------------------------------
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
    'contestacao_recarga',
    'recompensa_nivel_xp'
  ) NOT NULL;

-- -----------------------------------------------------------------------------
-- 2. Controle idempotente de recompensas por nível e exibição única do modal
--    Dupla proteção anti-abuso:
--    - uk_xrn_usuario_nivel: uma conta nunca recebe o mesmo nível duas vezes.
--    - uk_xrn_jogador_nivel: um perfil de atleta nunca gera prêmios duplicados
--      em caso de desvinculação/revinculação.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `xp_recompensas_nivel` (
  `id` INT(11) NOT NULL AUTO_INCREMENT,
  `usuario_id` INT(11) NOT NULL,
  `jogador_id` INT(11) NOT NULL,
  `nivel` INT(11) NOT NULL,
  `xp_no_momento` INT(11) NOT NULL DEFAULT 0,
  `origem` ENUM('retroativo', 'progressao') NOT NULL DEFAULT 'progressao',
  `lendacoins_concedidas` DECIMAL(10,2) NOT NULL DEFAULT 0.00,
  `pacotinhos_concedidos` INT(11) NOT NULL DEFAULT 0,
  `brasao_desbloqueado` VARCHAR(40) DEFAULT NULL,
  `movimentacao_id` BIGINT(20) DEFAULT NULL,
  `pacotes_ids_json` VARCHAR(255) DEFAULT NULL,
  `modal_visto_em` DATETIME DEFAULT NULL,
  `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP(),
  PRIMARY KEY (`id`),
  UNIQUE KEY `uk_xrn_usuario_nivel` (`usuario_id`, `nivel`),
  UNIQUE KEY `uk_xrn_jogador_nivel` (`jogador_id`, `nivel`),
  KEY `idx_xrn_usuario_visto` (`usuario_id`, `modal_visto_em`),
  CONSTRAINT `fk_xrn_usuario` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE CASCADE,
  CONSTRAINT `fk_xrn_jogador` FOREIGN KEY (`jogador_id`) REFERENCES `jogadores` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- -----------------------------------------------------------------------------
-- 3. Garantir existência idempotente de `jogador_vestiario_config` em todos os ambientes
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS `jogador_vestiario_config` (
  `jogador_id` INT(11) NOT NULL,
  `nome_exibicao` VARCHAR(30) DEFAULT NULL,
  `numero_camisa` INT(11) DEFAULT NULL,
  `brasao_id` VARCHAR(40) NOT NULL DEFAULT 'brasao_0',
  `moldura` VARCHAR(30) NOT NULL DEFAULT 'original',
  `fundo` VARCHAR(30) NOT NULL DEFAULT 'quadra_noturna',
  `foto_scale` DECIMAL(5,2) NOT NULL DEFAULT 1.00,
  `foto_offset_x` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `foto_offset_y` DECIMAL(6,2) NOT NULL DEFAULT 0.00,
  `foto_fundo_removido` TINYINT(1) NOT NULL DEFAULT 0,
  `foto_recortada_url` VARCHAR(500) DEFAULT NULL,
  `atualizado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP() ON UPDATE CURRENT_TIMESTAMP(),
  PRIMARY KEY (`jogador_id`),
  CONSTRAINT `fk_jvc_jogador` FOREIGN KEY (`jogador_id`) REFERENCES `jogadores` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
