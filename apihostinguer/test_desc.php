<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$stmt = $pdo->query("DESCRIBE cartolendas_historico_precos");
print_r($stmt->fetchAll(PDO::FETCH_ASSOC));
