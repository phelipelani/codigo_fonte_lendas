<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$stats = $pdo->query("SELECT COUNT(*) FROM campeonato_estatisticas_partida ep JOIN campeonato_partidas cp ON cp.id = ep.partida_id WHERE cp.rodada_id = 83")->fetchColumn();
echo "Stats: $stats\n";
$eventos = $pdo->query("SELECT COUNT(*) FROM campeonato_eventos_partida ev JOIN campeonato_partidas cp ON cp.id = ev.partida_id WHERE cp.rodada_id = 83")->fetchColumn();
echo "Eventos: $eventos\n";
