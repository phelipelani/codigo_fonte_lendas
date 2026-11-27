-- Migração 009: Fotografia histórica de Overall e marcações de Craque / Pé de Rato por evento
-- FutLendas - Módulo Rachões

ALTER TABLE rodada_times 
  ADD COLUMN IF NOT EXISTS is_craque TINYINT(1) NOT NULL DEFAULT 0 AFTER nome_time,
  ADD COLUMN IF NOT EXISTS is_pe_de_rato TINYINT(1) NOT NULL DEFAULT 0 AFTER is_craque,
  ADD COLUMN IF NOT EXISTS overall_snapshot INT(11) DEFAULT NULL AFTER is_pe_de_rato;

ALTER TABLE rodada_jogadores
  ADD COLUMN IF NOT EXISTS is_craque TINYINT(1) NOT NULL DEFAULT 0 AFTER jogador_id,
  ADD COLUMN IF NOT EXISTS is_pe_de_rato TINYINT(1) NOT NULL DEFAULT 0 AFTER is_craque,
  ADD COLUMN IF NOT EXISTS overall_snapshot INT(11) DEFAULT NULL AFTER is_pe_de_rato;
