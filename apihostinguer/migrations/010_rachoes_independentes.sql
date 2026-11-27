-- Migration 010: Rachões Independentes (Desvinculação de Ligas e Campeonatos)
-- Data: 2026-10-28
-- Autor: FutLendas Core Team

-- 1. Permitir que partidas em campeonato_partidas pertençam a rachões independentes sem campeonato_id obrigatório
ALTER TABLE campeonato_partidas MODIFY campeonato_id INT(11) NULL;

-- 2. Adicionar configurações estruturais das equipes aos eventos/rachões em rodadas
ALTER TABLE rodadas 
  ADD COLUMN IF NOT EXISTS num_times INT DEFAULT 4,
  ADD COLUMN IF NOT EXISTS jogadores_por_time INT DEFAULT 5,
  ADD COLUMN IF NOT EXISTS config_times LONGTEXT DEFAULT NULL;

-- Rollback:
-- ALTER TABLE rodadas DROP COLUMN IF EXISTS num_times, DROP COLUMN IF EXISTS jogadores_por_time, DROP COLUMN IF EXISTS config_times;
-- UPDATE campeonato_partidas SET campeonato_id = (SELECT MIN(id) FROM campeonatos) WHERE campeonato_id IS NULL;
-- ALTER TABLE campeonato_partidas MODIFY campeonato_id INT(11) NOT NULL;
