<?php
declare(strict_types=1);

// CLI Runner de Migrações do FutLendas
require_once dirname(__DIR__) . '/src/autoload.php';

use FutLendas\Infrastructure\Config;
use FutLendas\Infrastructure\Database\DatabaseConnection;

Config::load(dirname(__DIR__) . '/.env');

$action = $argv[1] ?? 'up';

echo "========================================================\n";
echo "FUTLENDAS — RUNNER DE MIGRAÇÕES VERSIONADAS\n";
echo "========================================================\n\n";

$targetDb = (string) Config::get('DB_DATABASE', 'futlendas_dev');
$targetHost = (string) Config::get('DB_HOST', '127.0.0.1');
$targetPort = (int) Config::get('DB_PORT', 3306);

echo "Alvo da Operação:\n";
echo "  Host: {$targetHost}:{$targetPort}\n";
echo "  Banco de Dados: {$targetDb}\n\n";

// Verificação de Segurança Absoluta de Ambiente
$isDevOrTest = str_contains($targetDb, '_dev') || str_contains($targetDb, '_test') || Config::get('DB_CONNECTION') === 'sqlite';

if (!$isDevOrTest) {
    echo "ERRO DE SEGURANÇA: A base de destino '{$targetDb}' não parece ser um banco de desenvolvimento (_dev ou _test).\n";
    echo "Operação abortada para proteger os dados.\n";
    exit(1);
}

try {
    $pdo = DatabaseConnection::getConnection();
} catch (\Throwable $e) {
    echo "FALHA DE CONEXÃO COM O BANCO DE DADOS:\n";
    echo "  {$e->getMessage()}\n\n";
    echo "Diagnóstico: O serviço MySQL/MariaDB não está ativo na porta informada ({$targetPort}).\n";
    echo "Inicie o serviço pelo Painel do XAMPP antes de aplicar as migrações.\n";
    exit(1);
}

// Cria tabela de log de migrações
$pdo->exec("
    CREATE TABLE IF NOT EXISTS migrations_log (
        id INT AUTO_INCREMENT PRIMARY KEY,
        migration VARCHAR(191) NOT NULL UNIQUE,
        executado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
        lote INT NOT NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
");

$migrationsDir = dirname(__DIR__) . '/database/migrations';
$files = glob("{$migrationsDir}/*.sql");
sort($files);

$appliedStmt = $pdo->query("SELECT migration FROM migrations_log");
$appliedMigrations = $appliedStmt->fetchAll(PDO::FETCH_COLUMN);

if ($action === 'status') {
    echo "Status das Migrações:\n";
    foreach ($files as $file) {
        $basename = basename($file);
        $status = in_array($basename, $appliedMigrations, true) ? "[APLICADA]" : "[PENDENTE]";
        echo "  {$status} {$basename}\n";
    }
    exit(0);
}

if ($action === 'up') {
    $pending = [];
    foreach ($files as $file) {
        $basename = basename($file);
        if (!in_array($basename, $appliedMigrations, true)) {
            $pending[] = $file;
        }
    }

    if (empty($pending)) {
        echo "Nenhuma migração pendente. O banco está atualizado!\n";
        exit(0);
    }

    $batchStmt = $pdo->query("SELECT COALESCE(MAX(lote), 0) + 1 FROM migrations_log");
    $currentBatch = (int) $batchStmt->fetchColumn();

    echo "Aplicando migrações pendentes (Lote {$currentBatch})...\n";

    foreach ($pending as $filePath) {
        $filename = basename($filePath);
        echo "  -> Executando: {$filename}... ";

        $sql = file_get_contents($filePath);
        
        try {
            $pdo->beginTransaction();
            $pdo->exec($sql);

            $logStmt = $pdo->prepare("INSERT INTO migrations_log (migration, lote) VALUES (:migration, :lote)");
            $logStmt->execute([':migration' => $filename, ':lote' => $currentBatch]);

            $pdo->commit();
            echo "OK!\n";
        } catch (\Throwable $e) {
            if ($pdo->inTransaction()) {
                $pdo->rollBack();
            }
            echo "FALHOU!\n";
            echo "Erro na migração {$filename}: " . $e->getMessage() . "\n";
            exit(1);
        }
    }

    echo "\nTodas as migrações foram aplicadas com sucesso!\n";
    exit(0);
}

echo "Comando desconhecido. Use 'up' ou 'status'.\n";
exit(1);
