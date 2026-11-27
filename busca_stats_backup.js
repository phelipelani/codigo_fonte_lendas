const fs = require('fs');

const sql = fs.readFileSync('db_futlendas.sql', 'utf8');

const statsRegex = /INSERT INTO `campeonato_estatisticas_partida` \([^)]+\) VALUES\s*([\s\S]*?);/g;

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

let match;
while ((match = statsRegex.exec(sql)) !== null) {
    const statsData = parseValues(match[1]);
    statsData.forEach(row => {
        if (row.length > 2) {
            const jogador_id = row[1];
            if (jogador_id === '78' || jogador_id === '127') {
                console.log(`Stats (Backup): partida_id=${row[0]}, jogador_id=${row[1]}, time_id=${row[2]}, gols=${row[3]}, assist=${row[4]}, clean=${row[5]}, gols_contra=${row[6]}`);
            }
        }
    });
}
