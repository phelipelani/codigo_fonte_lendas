<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';
require_once __DIR__ . '/src/controllers/RodadaController.php';

$db = Database::getInstance();
$rodadas = $db->fetchAll("SELECT id FROM rodadas WHERE status = 'finalizada'");

$controller = new RodadaController();
$reflection = new ReflectionClass(RodadaController::class);
$method = $reflection->getMethod('salvarPremiosRodada');
$method->setAccessible(true);

foreach ($rodadas as $r) {
    echo "Recalculando prêmios da rodada {$r['id']}...\n";
    $method->invoke($controller, (int)$r['id']);
}
echo "Todos os prêmios foram recalculados!\n";
