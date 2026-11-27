<?php
require_once '/var/www/api/config/env.php';
require_once '/var/www/api/config/database.php';
$db = Database::getInstance();
$partidas = $db->fetchAll("SELECT * FROM campeonato_partidas ORDER BY id DESC LIMIT 5");
echo "=== PARTIDAS ===\n";
print_r($partidas);

if (!empty($partidas)) {
    $ids = implode(',', array_column($partidas, 'id'));
    echo "=== EVENTOS ===\n";
    $ev = $db->fetchAll("SELECT * FROM campeonato_eventos_partida WHERE partida_id IN ($ids) ORDER BY id ASC");
    print_r($ev);

    echo "=== ESTATISTICAS ===\n";
    $st = $db->fetchAll("SELECT * FROM campeonato_estatisticas_partida WHERE partida_id IN ($ids) AND (gols > 0 OR assistencias > 0)");
    print_r($st);
}
