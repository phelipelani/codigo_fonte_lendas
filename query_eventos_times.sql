SELECT e.partida_id, e.jogador_id, e.time_id, e.tipo, cp.campeonato_id
FROM campeonato_eventos_partida e
JOIN campeonato_partidas cp ON e.partida_id = cp.id
WHERE e.jogador_id IN (78, 127) OR e.assist_por_jogador_id IN (78, 127);
