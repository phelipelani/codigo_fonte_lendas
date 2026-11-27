<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$rods = $pdo->query("SELECT id, campeonato_id, status FROM rodadas WHERE status != 'finalizada' ORDER BY id DESC LIMIT 5")->fetchAll(PDO::FETCH_ASSOC);
print_r($rods);
