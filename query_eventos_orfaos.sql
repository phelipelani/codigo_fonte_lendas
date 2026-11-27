SELECT e.jogador_id, COUNT(*) as qtd_gols 
FROM campeonato_eventos_partida e 
LEFT JOIN jogadores j ON e.jogador_id = j.id 
WHERE j.id IS NULL AND e.tipo = 'gol' 
GROUP BY e.jogador_id;

SELECT e.assist_por_jogador_id, COUNT(*) as qtd_assistencias 
FROM campeonato_eventos_partida e 
LEFT JOIN jogadores j ON e.assist_por_jogador_id = j.id 
WHERE j.id IS NULL AND e.assist_por_jogador_id IS NOT NULL 
GROUP BY e.assist_por_jogador_id;
