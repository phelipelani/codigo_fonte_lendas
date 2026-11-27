-- Substituir Xan (5) por Modelo (171) no elenco da rodada 91
UPDATE campeonato_rodada_elencos SET jogador_id = 171 WHERE rodada_id = 91 AND jogador_id = 5 AND time_id = 4;

-- Atualizar o goleiro do timeA na partida 364
UPDATE campeonato_partidas SET goleiro_timeA_id = 171 WHERE id = 364 AND goleiro_timeA_id = 5;

-- Transferir o gol (e quaisquer outros eventos) do Xan para o Modelo na partida 364
UPDATE campeonato_eventos_partida SET jogador_id = 171 WHERE partida_id = 364 AND jogador_id = 5;

-- Transferir as estatísticas (como gols, cleansheet, etc) da partida 364 para o Modelo
UPDATE campeonato_estatisticas_partida SET jogador_id = 171 WHERE partida_id = 364 AND jogador_id = 5;
