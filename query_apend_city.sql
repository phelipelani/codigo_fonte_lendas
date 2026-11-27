SELECT cre.id, cre.jogador_id, j.nome, r.campeonato_id 
FROM campeonato_rodada_elencos cre
JOIN rodadas r ON cre.rodada_id = r.id
JOIN jogadores j ON cre.jogador_id = j.id
WHERE cre.time_id = 18;
