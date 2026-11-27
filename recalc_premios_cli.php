<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/src/controllers/RodadaController.php';

$db = Database::getInstance();
$rodadas = $db->fetchAll("SELECT id FROM rodadas WHERE status = 'finalizada'");

$rc = new ReflectionClass('RodadaController');
$rcMethod = $rc->getMethod('salvarPremiosRodada');
$rcMethod->setAccessible(true);
$controller = new RodadaController();

foreach ($rodadas as $r) {
    $rcMethod->invoke($controller, (int)$r['id']);
}
echo "Recalculadas " . count($rodadas) . " rodadas com sucesso!\n";
