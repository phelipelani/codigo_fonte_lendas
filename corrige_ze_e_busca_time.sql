UPDATE jogadores SET usuario_id = 45 WHERE id = 47;
SELECT * FROM times WHERE nome LIKE '%apend%';
SELECT * FROM campeonato_elencos ce JOIN times t ON ce.time_id = t.id WHERE t.nome LIKE '%apend%';
SELECT id, nome FROM campeonatos WHERE status = 'em_andamento';
