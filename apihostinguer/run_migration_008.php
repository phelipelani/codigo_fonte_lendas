<?php
require_once __DIR__ . '/src/core/Database.php';

try {
    $db = Database::getInstance();
    $sql = file_get_contents(__DIR__ . '/migrations/008_configuracoes_app.sql');
    $db->getPdo()->exec($sql);
    echo "Migration 008 aplicada com sucesso!\n";
} catch (Exception $e) {
    echo "Erro: " . $e->getMessage() . "\n";
}
