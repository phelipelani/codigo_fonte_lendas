SELECT id, nome, status FROM campeonatos ORDER BY id DESC LIMIT 5;
SELECT * FROM campeonato_elencos WHERE jogador_id = 42 AND campeonato_id = 37;
SELECT count(*) FROM campeonato_estatisticas_partida WHERE jogador_id = 42;
SELECT * FROM rodada_jogadores WHERE jogador_id = 42;
