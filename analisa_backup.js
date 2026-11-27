const fs = require('fs');

const sql = fs.readFileSync('db_futlendas.sql', 'utf8');

// Função rudimentar para extrair as tuplas do VALUES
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
            // start of tuple
            currentRow = [];
            currentVal = '';
        } else if (char === ')' && !inString) {
            // end of tuple
            currentRow.push(currentVal.trim());
            rows.push(currentRow);
            currentVal = '';
        } else {
            currentVal += char;
        }
    }
    return rows;
};

// 1. Extrair os jogadores
const jogadoresRegex = /INSERT INTO `jogadores` \([^)]+\) VALUES\s*([\s\S]*?);/g;
const jogadores = {};
let jMatch;
while ((jMatch = jogadoresRegex.exec(sql)) !== null) {
    const jogadoresData = parseValues(jMatch[1]);
    jogadoresData.forEach(row => {
        if (row.length > 1) {
            const id = row[0];
            const nome = row[1].replace(/'/g, '');
            jogadores[id] = nome;
        }
    });
}

// 2. Extrair as estatisticas
const statsRegex = /INSERT INTO `campeonato_estatisticas_partida` \([^)]+\) VALUES\s*([\s\S]*?);/g;
let match;
const estatisticas = {};

while ((match = statsRegex.exec(sql)) !== null) {
    const statsData = parseValues(match[1]);
    statsData.forEach(row => {
        if (row.length > 4) {
            const jogador_id = row[1];
            const gols = parseInt(row[3]);
            const assist = parseInt(row[4]);
            if (!estatisticas[jogador_id]) {
                estatisticas[jogador_id] = { gols: 0, assist: 0, nome: jogadores[jogador_id] || 'DESCONHECIDO' };
            }
            estatisticas[jogador_id].gols += gols;
            estatisticas[jogador_id].assist += assist;
        }
    });
}

// 3. Imprimir jogadores Luis e Caio/Modelo
console.log("=== JOGADORES RELEVANTES ===");
Object.keys(jogadores).forEach(id => {
    const nome = jogadores[id].toLowerCase();
    if (nome.includes('luiz') || nome.includes('luis') || nome.includes('caio') || nome.includes('modelo')) {
        console.log(`ID: ${id} | Nome: ${jogadores[id]} | Stats:`, estatisticas[id] || 'SEM STATS');
    }
});
