<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Database;

use FutLendas\Infrastructure\Config;
use PDO;
use PDOException;
use RuntimeException;

class DatabaseConnection
{
    private static ?PDO $instance = null;

    public static function getConnection(?PDO $override = null): PDO
    {
        if ($override !== null) {
            self::$instance = $override;
            return self::$instance;
        }

        if (self::$instance !== null) {
            return self::$instance;
        }

        $driver = (string) Config::get('DB_CONNECTION', 'mysql');
        
        if ($driver === 'sqlite') {
            $path = (string) Config::get('DB_DATABASE', ':memory:');
            self::$instance = new PDO("sqlite:{$path}", null, null, [
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
            ]);
            return self::$instance;
        }

        $host = (string) Config::get('DB_HOST', '127.0.0.1');
        $port = (int) Config::get('DB_PORT', 3306);
        $database = (string) Config::get('DB_DATABASE', 'futlendas_dev');
        $username = (string) Config::get('DB_USERNAME', 'root');
        $password = (string) Config::get('DB_PASSWORD', '');

        $dsn = "mysql:host={$host};port={$port};dbname={$database};charset=utf8mb4";

        try {
            self::$instance = new PDO($dsn, $username, $password, [
                PDO::ATTR_EMULATE_PREPARES => false,
                PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
                PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
                PDO::MYSQL_ATTR_INIT_COMMAND => "SET NAMES utf8mb4 COLLATE utf8mb4_unicode_ci",
            ]);
        } catch (PDOException $e) {
            throw new RuntimeException("Falha na conexão com o banco de desenvolvimento: {$e->getMessage()}", (int) $e->getCode(), $e);
        }

        return self::$instance;
    }

    public static function setInstance(?PDO $pdo): void
    {
        self::$instance = $pdo;
    }
}
