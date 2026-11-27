-- Restaurar Estatisticas de Partida do Caio Modelo (127 -> 171) restaurando todos os jogos dele (vitorias, derrotas, etc)
INSERT IGNORE INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra) VALUES
(171, 171, 14, 1, 0, 0, 0),
(176, 171, 14, 0, 0, 1, 0),
(178, 171, 14, 0, 0, 1, 0),
(179, 171, 14, 0, 0, 0, 0),
(181, 171, 14, 0, 0, 0, 0),
(185, 171, 13, 1, 0, 0, 0),
(188, 171, 13, 1, 0, 0, 0),
(189, 171, 13, 0, 0, 0, 0),
(190, 171, 13, 0, 0, 0, 0),
(192, 171, 13, 0, 0, 0, 0),
(194, 171, 13, 0, 0, 0, 0),
(218, 171, 5, 0, 0, 1, 0),
(219, 171, 5, 1, 0, 1, 0),
(220, 171, 5, 0, 0, 0, 0),
(222, 171, 5, 0, 0, 0, 0),
(224, 171, 5, 0, 0, 0, 0),
(227, 171, 5, 0, 0, 0, 0),
(229, 171, 5, 1, 0, 1, 0),
(235, 171, 5, 0, 0, 0, 0),
(238, 171, 5, 1, 0, 0, 0),
(241, 171, 5, 0, 0, 1, 0),
(243, 171, 5, 0, 0, 0, 0),
(245, 171, 5, 0, 0, 0, 0),
(247, 171, 5, 0, 0, 0, 0),
(250, 171, 5, 0, 0, 1, 0),
(251, 171, 5, 0, 0, 0, 0),
(254, 171, 5, 0, 0, 0, 0),
(256, 171, 6, 1, 0, 0, 0);

-- Restaurar Estatisticas PARCIAIS do Luis (78 -> 135) baseadas apenas nos eventos que sobraram
-- (Como ele foi apagado muito tempo atras, perdemos os jogos que ele participou mas nao fez gol/assistencia)
INSERT IGNORE INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra)
SELECT 
    e.partida_id, 
    135 as jogador_id, 
    MAX(e.time_id) as time_id,
    SUM(CASE WHEN e.jogador_id = 78 AND e.tipo = 'gol' THEN 1 ELSE 0 END) as gols,
    SUM(CASE WHEN e.assist_por_jogador_id = 78 THEN 1 ELSE 0 END) as assistencias,
    0 as clean_sheet,
    0 as gols_contra
FROM campeonato_eventos_partida e
WHERE e.jogador_id = 78 OR e.assist_por_jogador_id = 78
GROUP BY e.partida_id;

-- Transferir os Eventos de Gols e Assistencias para manter historico real de lances
UPDATE campeonato_eventos_partida SET jogador_id = 171 WHERE jogador_id = 127;
UPDATE campeonato_eventos_partida SET assist_por_jogador_id = 171 WHERE assist_por_jogador_id = 127;
UPDATE campeonato_eventos_partida SET jogador_id = 135 WHERE jogador_id = 78;
UPDATE campeonato_eventos_partida SET assist_por_jogador_id = 135 WHERE assist_por_jogador_id = 78;
