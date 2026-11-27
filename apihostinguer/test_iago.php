<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/src/Database.php';
$db = Database::getInstance();
var_dump($db->fetchAll("SELECT id, username, email FROM usuarios WHERE username LIKE '%Iago%' OR email = 'yago.decastilho.9@gmail.com'"));
