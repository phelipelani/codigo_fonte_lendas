const fs = require('fs');

const sql = fs.readFileSync('db_futlendas.sql', 'utf8');

// Extrair os jogadores
const jogadoresRegex = /INSERT INTO `jogadores` \([^)]+\) VALUES\s*([\s\S]*?);/g;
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

let jMatch;
while ((jMatch = jogadoresRegex.exec(sql)) !== null) {
    const jogadoresData = parseValues(jMatch[1]);
    jogadoresData.forEach(row => {
        if (row.length > 1) {
            const id = row[0];
            if (id === '78' || id === '127') {
                console.log(`BINGO! Encontrei no backup: ID=${id}, Dados=${row.join(' | ')}`);
            }
        }
    });
}
