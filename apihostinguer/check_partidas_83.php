<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
$pdo = Database::getInstance()->getConnection();
$partidas = $pdo->query("SELECT id, status FROM campeonato_partidas WHERE rodada_id = 83")->fetchAll(PDO::FETCH_ASSOC);
print_r($partidas);
