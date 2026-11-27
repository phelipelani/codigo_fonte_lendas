const fs = require('fs');

let sqlOutput = fs.readFileSync('restaurar_dados.sql', 'utf8');

sqlOutput += `
-- Restaurar Estatisticas PARCIAIS do Luis (78 -> 135) baseadas nos eventos que sobraram
-- (Como o Luis foi apagado antes do backup, os jogos onde ele nao fez gol/assistencia foram perdidos para sempre)
INSERT IGNORE INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra)
SELECT 
    e.partida_id, 
    135 as jogador_id, 
    MAX(e.time_id) as time_id,
    SUM(CASE WHEN e.jogador_id = 78 AND e.tipo = 'gol' THEN 1 ELSE 0 END) as gols,
    SUM(CASE WHEN e.assist_por_jogador_id = 78 THEN 1 ELSE 0 END) as assistencias,
    0 as clean_sheet,
    0 as gols_contra
FROM campeonato_eventos_partida e
WHERE e.jogador_id = 78 OR e.assist_por_jogador_id = 78
GROUP BY e.partida_id;

-- Por fim, transferir os eventos do Luis (78 -> 135)
UPDATE campeonato_eventos_partida SET jogador_id = 135 WHERE jogador_id = 78;
UPDATE campeonato_eventos_partida SET assist_por_jogador_id = 135 WHERE assist_por_jogador_id = 78;
`;

fs.writeFileSync('restaurar_dados.sql', sqlOutput);
console.log("Arquivo atualizado.");
