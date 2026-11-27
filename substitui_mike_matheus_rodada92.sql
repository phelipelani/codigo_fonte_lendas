UPDATE campeonato_rodada_elencos 
SET jogador_id = 173 
WHERE rodada_id = 92 AND jogador_id = 51;

UPDATE campeonato_partidas 
SET goleiro_timeA_id = 173 
WHERE rodada_id = 92 AND goleiro_timeA_id = 51;

UPDATE campeonato_partidas 
SET goleiro_timeB_id = 173 
WHERE rodada_id = 92 AND goleiro_timeB_id = 51;

UPDATE campeonato_estatisticas_partida 
SET jogador_id = 173 
WHERE jogador_id = 51 AND partida_id IN (SELECT id FROM campeonato_partidas WHERE rodada_id = 92);

UPDATE campeonato_eventos_partida 
SET jogador_id = 173 
WHERE jogador_id = 51 AND partida_id IN (SELECT id FROM campeonato_partidas WHERE rodada_id = 92);

UPDATE campeonato_eventos_partida 
SET assist_por_jogador_id = 173 
WHERE assist_por_jogador_id = 51 AND partida_id IN (SELECT id FROM campeonato_partidas WHERE rodada_id = 92);
