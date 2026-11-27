<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$counts = $pdo->query("SELECT campeonato_id, COUNT(*) as c FROM campeonato_elencos GROUP BY campeonato_id")->fetchAll(PDO::FETCH_ASSOC);
print_r($counts);
