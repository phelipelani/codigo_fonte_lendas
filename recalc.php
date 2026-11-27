<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/src/controllers/RodadaController.php';

$db = Database::getInstance();
$rc = new RodadaController($db);
$log = $rc->recalcularCartolendas();
print_r($log);
