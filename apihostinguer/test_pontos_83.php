<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/RodadaController.php";

$rc = new RodadaController();
$db = Database::getInstance()->getConnection();

$rodadaId = 83;

$jogadoresComEvento = $db->query("
    SELECT DISTINCT ev.jogador_id
    FROM campeonato_eventos_partida ev
    JOIN campeonato_partidas cp ON cp.id = ev.partida_id
    WHERE cp.rodada_id = 83 AND cp.status = 'finalizada'
")->fetchAll(PDO::FETCH_ASSOC);

$jogadoresComStats = $db->query("
    SELECT DISTINCT ep.jogador_id
    FROM campeonato_estatisticas_partida ep
    JOIN campeonato_partidas cp ON cp.id = ep.partida_id
    WHERE cp.rodada_id = 83 AND cp.status = 'finalizada'
")->fetchAll(PDO::FETCH_ASSOC);

$jogadoresQueJogaram = [];
foreach ($jogadoresComEvento as $jr) { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }
foreach ($jogadoresComStats as $jr)  { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }

echo "Jogadores Que Jogaram: " . count($jogadoresQueJogaram) . "\n";

$partidas = $db->query("
    SELECT id, timeA_id, timeB_id, placar_timeA, placar_timeB, goleiro_timeA_id, goleiro_timeB_id
    FROM campeonato_partidas
    WHERE rodada_id = 83 AND status = 'finalizada'
")->fetchAll(PDO::FETCH_ASSOC);

$pontosReais = [];
foreach ($partidas as $p) {
    $partidaId = (int)$p['id'];
    $estatisticas = $db->query("
        SELECT ep.jogador_id, ep.time_id, ep.gols, ep.assistencias, COALESCE(ep.gols_contra, 0) AS gols_contra, j.joga_recuado
        FROM campeonato_estatisticas_partida ep
        JOIN jogadores j ON j.id = ep.jogador_id
        WHERE ep.partida_id = $partidaId
    ")->fetchAll(PDO::FETCH_ASSOC);

    foreach ($estatisticas as $ep) {
        $jid = (int)$ep['jogador_id'];
        if (!isset($jogadoresQueJogaram[$jid])) {
            continue;
        }
        $pontosReais[$jid] = 1;
    }
}

echo "Pontos Reais: " . count($pontosReais) . "\n";
