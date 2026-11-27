const { execSync } = require('child_process');
const keyPath = "C:/Users/Micro/OneDrive/Documentos/chaveoracle.key";
const sshCmd = `ssh -i "${keyPath}" -o StrictHostKeyChecking=no ubuntu@147.15.104.131`;

function run(q) {
  return execSync(`${sshCmd} "sudo mysql -e \\"${q.replace(/"/g, '\\"')}\\""`).toString();
}

console.log("=== Checking orphaned rodada_id in cartolendas_precos ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_precos WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in cartolendas_historico_precos ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_historico_precos WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in cartolendas_times ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_times WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in cartolendas_ranking ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_ranking WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in cartolendas_ranking_historico ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_ranking_historico WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in cartolendas_capitao ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.cartolendas_capitao WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in premios_rodada ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.premios_rodada WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in campeonato_partidas ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.campeonato_partidas WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));

console.log("=== Checking orphaned rodada_id in campeonato_rodada_elencos ===");
console.log(run("SELECT DISTINCT rodada_id FROM db_futlendas.campeonato_rodada_elencos WHERE rodada_id NOT IN (SELECT id FROM db_futlendas.rodadas);"));
