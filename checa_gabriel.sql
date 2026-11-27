SELECT id, username FROM usuarios WHERE username LIKE '%gabriel%santana%' OR username LIKE '%santana%';
SELECT id, nome, usuario_id FROM jogadores WHERE nome LIKE '%gabriel%santana%' OR nome LIKE '%santana%';
SELECT r.usuario_id, r.pontos_total, u.username FROM cartolendas_ranking r JOIN usuarios u ON u.id = r.usuario_id WHERE u.username LIKE '%gabriel%santana%' OR u.username LIKE '%santana%';
SELECT m.liga_id, m.usuario_id, u.username FROM cartolendas_liga_membros m JOIN usuarios u ON u.id = m.usuario_id WHERE u.username LIKE '%gabriel%santana%' OR u.username LIKE '%santana%';
