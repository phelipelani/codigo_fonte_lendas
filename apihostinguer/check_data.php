<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$count = $pdo->query("SELECT COUNT(*) FROM campeonato_elencos")->fetchColumn();
echo "Elencos: $count\n";
$count2 = $pdo->query("SELECT COUNT(*) FROM time_jogadores")->fetchColumn();
echo "Time Jogadores: $count2\n";
