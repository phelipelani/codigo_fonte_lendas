<?php
declare(strict_types=1);

/**
 * Autoloader PSR-4 Nativo do FutLendas.
 * Garante carregamento das classes mesmo em ambientes sem Composer instalado globalmente.
 */
spl_autoload_register(function (string $class): void {
    $prefix = 'FutLendas\\';
    $baseDir = __DIR__ . '/';

    $len = strlen($prefix);
    if (strncmp($prefix, $class, $len) !== 0) {
        return;
    }

    $relativeClass = substr($class, $len);
    $file = $baseDir . str_replace('\\', '/', $relativeClass) . '.php';

    if (file_exists($file)) {
        require_once $file;
    }
});
