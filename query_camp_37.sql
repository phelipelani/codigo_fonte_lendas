SELECT j.id, j.nome, SUM(ep.gols) as gols, SUM(ep.assistencias) as assistencias 
FROM campeonato_estatisticas_partida ep 
JOIN jogadores j ON ep.jogador_id = j.id 
JOIN campeonato_partidas cp ON ep.partida_id = cp.id 
WHERE cp.campeonato_id = 37 
GROUP BY j.id, j.nome
ORDER BY j.nome ASC;
