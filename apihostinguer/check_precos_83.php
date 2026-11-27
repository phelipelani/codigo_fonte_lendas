<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$precos = $pdo->query("SELECT * FROM cartolendas_precos WHERE rodada_id = 83")->fetchAll(PDO::FETCH_ASSOC);
print_r($precos);
