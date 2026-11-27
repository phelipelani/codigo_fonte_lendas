<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/RodadaController.php";

$rc = new RodadaController();
$db = Database::getInstance()->getConnection();

$rodadaId = 83;
$rodadaInfo = $db->query("SELECT campeonato_id FROM rodadas WHERE id = 83")->fetch(PDO::FETCH_ASSOC);
$campeonatoId = (int)$rodadaInfo['campeonato_id'];

$jogadoresComEvento = $db->query("
    SELECT DISTINCT ev.jogador_id
    FROM campeonato_eventos_partida ev
    JOIN campeonato_partidas cp ON cp.id = ev.partida_id
    WHERE cp.rodada_id = 83 AND cp.status = 'finalizada'
")->fetchAll(PDO::FETCH_ASSOC);

echo "jogadoresComEvento: " . count($jogadoresComEvento) . "\n";
print_r($jogadoresComEvento);
