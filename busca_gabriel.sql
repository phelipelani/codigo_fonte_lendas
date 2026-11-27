SELECT u.id, u.username, r.pontos_total, r.rodadas_jogadas 
FROM usuarios u 
LEFT JOIN cartolendas_ranking r ON u.id = r.usuario_id 
WHERE u.username LIKE '%gabriel santana%' OR u.username LIKE '%santana%';
