<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/RodadaController.php";

$rc = new RodadaController();
// Make method public temporarily using reflection
$ref = new ReflectionMethod('RodadaController', 'atualizarPrecosCartolendas');
$ref->setAccessible(true);
$ref->invoke($rc, 83);

echo "Done\n";
