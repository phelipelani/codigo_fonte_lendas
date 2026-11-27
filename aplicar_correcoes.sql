-- Remover Mike do elenco do time 17 na rodada 91
DELETE FROM campeonato_rodada_elencos WHERE rodada_id = 91 AND jogador_id = 51 AND time_id = 17;

-- O Rafael estava no time 18. Mudar para time 17 na rodada 91
UPDATE campeonato_rodada_elencos SET time_id = 17 WHERE rodada_id = 91 AND jogador_id = 42;

-- Atualizar o placar da partida 363
UPDATE campeonato_partidas SET placar_timeB = 1 WHERE id = 363;

-- Inserir o evento de gol do Rafael (com assistência do Goleiro 11)
INSERT INTO campeonato_eventos_partida (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id, criado_em)
VALUES (363, 42, 17, 'gol', 8, 11, NOW());

-- Remover a estatística do Mike na partida 363
DELETE FROM campeonato_estatisticas_partida WHERE partida_id = 363 AND jogador_id = 51;

-- Adicionar/Atualizar estatística do Rafael
INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra)
VALUES (363, 42, 17, 1, 0, 0, 0)
ON DUPLICATE KEY UPDATE gols = gols + 1;

-- Atualizar a estatística do Goleiro do time 17 (Adicionar 1 assistência)
UPDATE campeonato_estatisticas_partida SET assistencias = assistencias + 1 WHERE partida_id = 363 AND jogador_id = 11;

-- Atualizar clean_sheet do time A (time 4) para 0, já que tomaram 1 gol
UPDATE campeonato_estatisticas_partida SET clean_sheet = 0 WHERE partida_id = 363 AND time_id = 4;
