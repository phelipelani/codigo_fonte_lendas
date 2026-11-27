<?php 
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$tables = $pdo->query("SHOW TABLES LIKE '%cartolendas%'")->fetchAll(PDO::FETCH_COLUMN);
print_r($tables);
