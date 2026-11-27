SELECT count(*) FROM usuarios;
SELECT id, username FROM usuarios ORDER BY id DESC LIMIT 10;
SELECT r.id, r.campeonato_id FROM rodadas r WHERE r.campeonato_id = 46;
SELECT * FROM rodada_jogadores WHERE jogador_id = 42 AND rodada_id IN (SELECT id FROM rodadas WHERE campeonato_id = 46);
