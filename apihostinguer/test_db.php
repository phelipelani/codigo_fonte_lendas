<?php
require_once __DIR__ . '/config/env.php';
require_once __DIR__ . '/config/database.php';
$db = Database::getInstance();
$users = $db->fetchAll("SELECT id, username, email FROM usuarios WHERE username LIKE '%Iago%' OR email = 'yago.decastilho.9@gmail.com'");
echo json_encode($users);
