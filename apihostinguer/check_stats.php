<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$precos = $pdo->query("SELECT COUNT(*) FROM cartolendas_precos")->fetchColumn();
echo "Precos: $precos\n";
$stats = $pdo->query("SELECT COUNT(*) FROM campeonato_estatisticas_partida")->fetchColumn();
echo "Stats: $stats\n";
$eventos = $pdo->query("SELECT COUNT(*) FROM campeonato_eventos_partida")->fetchColumn();
echo "Eventos: $eventos\n";
