<?php
declare(strict_types=1);

namespace FutLendas\Presentation;

use FutLendas\Presentation\Responses\ApiResponse;

class Router
{
    private array $routes = [];

    public function post(string $path, callable $handler): void
    {
        $this->addRoute('POST', $path, $handler);
    }

    public function get(string $path, callable $handler): void
    {
        $this->addRoute('GET', $path, $handler);
    }

    public function delete(string $path, callable $handler): void
    {
        $this->addRoute('DELETE', $path, $handler);
    }

    public function addRoute(string $method, string $path, callable $handler): void
    {
        $this->routes[strtoupper($method)][$path] = $handler;
    }

    public function dispatch(string $method, string $uri): void
    {
        $method = strtoupper($method);
        
        // Remove query strings
        $parsedUri = parse_url($uri, PHP_URL_PATH) ?? '/';

        // Normaliza barras repetidas ou finais
        $normalizedUri = rtrim($parsedUri, '/');
        if ($normalizedUri === '') {
            $normalizedUri = '/';
        }

        // Tenta matching exato com ou sem barra final
        if (isset($this->routes[$method][$normalizedUri])) {
            call_user_func($this->routes[$method][$normalizedUri]);
            return;
        }

        if (isset($this->routes[$method][$normalizedUri . '/'])) {
            call_user_func($this->routes[$method][$normalizedUri . '/']);
            return;
        }

        ApiResponse::error("Rota {$method} {$parsedUri} não encontrada.", 'NOT_FOUND', 404);
    }
}
