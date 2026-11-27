<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$c = $pdo->query("SELECT COUNT(*) FROM campeonato_elencos WHERE campeonato_id = 4")->fetchColumn();
echo "COUNT ELENCOS CAMP 4: " . $c . "\n";
