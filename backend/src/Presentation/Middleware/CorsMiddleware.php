<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Middleware;

use FutLendas\Infrastructure\Config;

class CorsMiddleware
{
    public static function handle(): void
    {
        $allowedOrigin = (string) Config::get('FRONTEND_URL', 'http://localhost:5173');
        $origin = $_SERVER['HTTP_ORIGIN'] ?? '';

        // Se a requisição veio da origem permitida ou local dev
        if ($origin === $allowedOrigin || $allowedOrigin === '*' || preg_match('/^http:\/\/localhost(:\d+)?$/', $origin)) {
            header("Access-Control-Allow-Origin: {$origin}");
            header('Access-Control-Allow-Credentials: true');
        }

        header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
        header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');
        header('Access-Control-Max-Age: 86400');

        // Tratamento de Preflight (OPTIONS)
        if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
            http_response_code(204);
            exit;
        }
    }
}
