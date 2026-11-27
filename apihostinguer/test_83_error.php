<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/RodadaController.php";

try {
    $rc = new RodadaController();
    $ref = new ReflectionMethod('RodadaController', 'atualizarPrecosCartolendas');
    $ref->setAccessible(true);
    $ref->invoke($rc, 83);
    echo "Done without exception\n";
} catch (\Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n" . $e->getTraceAsString() . "\n";
}
