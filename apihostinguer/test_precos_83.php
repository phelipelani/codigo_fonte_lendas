<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/RodadaController.php";
try {
    $rc = new RodadaController();
    $ref = new ReflectionMethod('RodadaController', 'atualizarPrecosCartolendas');
    $ref->setAccessible(true);
    $ref->invoke($rc, 83);
    $pdo = Database::getInstance()->getConnection();
    $precos = $pdo->query("SELECT COUNT(*) FROM cartolendas_precos WHERE rodada_id = 83")->fetchColumn();
    echo "COUNT_PRECOS: $precos\n";
} catch (\Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
