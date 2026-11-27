SELECT j.id, j.nome, j.foto_url as jogador_foto, j.avatar_url, u.foto_url as usuario_foto 
FROM jogadores j
LEFT JOIN usuarios u ON j.usuario_id = u.id
WHERE j.nome LIKE '%Afranio%' OR j.nome LIKE '%Anderson%' OR j.nome LIKE '%Luiz%' OR j.nome LIKE '%Santana%' OR j.nome LIKE '%Iago%';
