<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$c = $pdo->query("SELECT COUNT(*) FROM cartolendas_precos WHERE rodada_id = 83")->fetchColumn();
echo "PRECOS ROUND 83: " . $c . "\n";
