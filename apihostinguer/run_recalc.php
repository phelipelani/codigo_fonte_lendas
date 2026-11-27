<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/Pontos.php";
require_once "/var/www/api/src/controllers/RodadaController.php";
$rc = new RodadaController();
$rc->recalcularCartolendas();
echo "DONE\n";
