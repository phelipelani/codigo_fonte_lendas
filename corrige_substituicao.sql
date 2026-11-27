-- Corrigir a substituição na escalação da rodada 84
UPDATE campeonato_rodada_elencos 
SET jogador_id = 171 
WHERE rodada_id = 84 AND jogador_id = 85;

-- Transferir as estatísticas das partidas (vitórias, derrotas, etc)
UPDATE campeonato_estatisticas_partida 
SET jogador_id = 171 
WHERE jogador_id = 85 AND partida_id IN (319, 321, 323, 325, 327);

-- Transferir a autoria dos gols
UPDATE campeonato_eventos_partida 
SET jogador_id = 171 
WHERE jogador_id = 85 AND partida_id IN (319, 321, 323, 325, 327);

-- Transferir a autoria das assistências
UPDATE campeonato_eventos_partida 
SET assist_por_jogador_id = 171 
WHERE assist_por_jogador_id = 85 AND partida_id IN (319, 321, 323, 325, 327);
