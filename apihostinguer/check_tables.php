<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$tables = $pdo->query("SHOW TABLES LIKE '%time%'")->fetchAll(PDO::FETCH_COLUMN);
print_r($tables);
$tables2 = $pdo->query("SHOW TABLES LIKE '%campeonato%'")->fetchAll(PDO::FETCH_COLUMN);
print_r($tables2);
