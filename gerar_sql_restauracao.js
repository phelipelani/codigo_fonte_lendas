const fs = require('fs');

const sqlBackup = fs.readFileSync('db_futlendas.sql', 'utf8');

const parseValues = (str) => {
    const rows = [];
    let currentRow = [];
    let currentVal = '';
    let inString = false;
    let escape = false;

    for (let i = 0; i < str.length; i++) {
        const char = str[i];
        if (escape) {
            currentVal += char;
            escape = false;
        } else if (char === '\\') {
            escape = true;
        } else if (char === "'") {
            inString = !inString;
            currentVal += char;
        } else if (char === ',' && !inString) {
            currentRow.push(currentVal.trim());
            currentVal = '';
        } else if (char === '(' && !inString) {
            currentRow = [];
            currentVal = '';
        } else if (char === ')' && !inString) {
            currentRow.push(currentVal.trim());
            rows.push(currentRow);
            currentVal = '';
        } else {
            currentVal += char;
        }
    }
    return rows;
};

const caioModeloRows = [];
const statsRegex = /INSERT INTO `campeonato_estatisticas_partida` \([^)]+\) VALUES\s*([\s\S]*?);/g;
let match;
while ((match = statsRegex.exec(sqlBackup)) !== null) {
    const statsData = parseValues(match[1]);
    statsData.forEach(row => {
        if (row.length > 2 && row[1] === '127') {
            caioModeloRows.push(`(${row[0]}, 171, ${row[2]}, ${row[3]}, ${row[4]}, ${row[5]}, ${row[6]})`);
        }
    });
}

let sqlOutput = `-- Restaurar Estatisticas de Partida do Caio Modelo (127 -> 171) restaurando todos os jogos dele (vitorias, derrotas, etc)\n`;
if (caioModeloRows.length > 0) {
    sqlOutput += `INSERT IGNORE INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra) VALUES\n`;
    sqlOutput += caioModeloRows.join(',\n') + ';\n';
}

sqlOutput += `\n-- Restaurar Estatisticas PARCIAIS do Luis (78 -> 135) baseadas apenas nos eventos que sobraram
-- (Como ele foi apagado muito tempo atras, perdemos os jogos que ele participou mas nao fez gol/assistencia)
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
`;

sqlOutput += `\n-- Transferir os Eventos de Gols e Assistencias para manter historico real de lances\n`;
sqlOutput += `UPDATE campeonato_eventos_partida SET jogador_id = 171 WHERE jogador_id = 127;\n`;
sqlOutput += `UPDATE campeonato_eventos_partida SET assist_por_jogador_id = 171 WHERE assist_por_jogador_id = 127;\n`;
sqlOutput += `UPDATE campeonato_eventos_partida SET jogador_id = 135 WHERE jogador_id = 78;\n`;
sqlOutput += `UPDATE campeonato_eventos_partida SET assist_por_jogador_id = 135 WHERE assist_por_jogador_id = 78;\n`;

fs.writeFileSync('restaurar_dados.sql', sqlOutput);
console.log("Arquivo restaurar_dados.sql (CORRIGIDO) gerado com sucesso.");
