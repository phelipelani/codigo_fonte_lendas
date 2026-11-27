<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';
$db = Database::getInstance();
var_dump($db->fetchAll('SHOW TABLES'));
