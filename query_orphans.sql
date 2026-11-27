SELECT ep.jogador_id, SUM(ep.gols) as gols, SUM(ep.assistencias) as assistencias 
FROM campeonato_estatisticas_partida ep 
LEFT JOIN jogadores j ON ep.jogador_id = j.id 
WHERE j.id IS NULL 
GROUP BY ep.jogador_id;
