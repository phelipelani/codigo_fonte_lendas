<?php
declare(strict_types=1);

// Ponto de Entrada da API REST FutLendas
require_once dirname(__DIR__) . '/src/autoload.php';

use FutLendas\Application\UseCases\GetMeUseCase;
use FutLendas\Application\UseCases\LoginUseCase;
use FutLendas\Application\UseCases\LogoutUseCase;
use FutLendas\Application\UseCases\RefreshTokenUseCase;
use FutLendas\Application\UseCases\RegisterUseCase;
use FutLendas\Infrastructure\Config;
use FutLendas\Infrastructure\Database\DatabaseConnection;
use FutLendas\Infrastructure\Repositories\PdoOrganizationRepository;
use FutLendas\Infrastructure\Repositories\PdoSessionRepository;
use FutLendas\Infrastructure\Repositories\PdoUserRepository;
use FutLendas\Infrastructure\Security\Argon2idPasswordHasher;
use FutLendas\Infrastructure\Security\RateLimiter;
use FutLendas\Infrastructure\Security\TokenService;
use FutLendas\Presentation\Controllers\AuthController;
use FutLendas\Presentation\Middleware\AuthMiddleware;
use FutLendas\Presentation\Middleware\CorsMiddleware;
use FutLendas\Presentation\Router;

// Carrega variáveis de ambiente
Config::load(dirname(__DIR__) . '/.env');

// Trata CORS e Preflight imediatamente
CorsMiddleware::handle();

// Injeção de Dependências
$pdo = DatabaseConnection::getConnection();

$userRepository = new PdoUserRepository($pdo);
$sessionRepository = new PdoSessionRepository($pdo);
$organizationRepository = new PdoOrganizationRepository($pdo);

$passwordHasher = new Argon2idPasswordHasher();
$tokenService = new TokenService();
$rateLimiter = new RateLimiter();

$registerUseCase = new RegisterUseCase($userRepository, $sessionRepository, $passwordHasher, $tokenService);
$loginUseCase = new LoginUseCase($userRepository, $sessionRepository, $organizationRepository, $passwordHasher, $tokenService, $rateLimiter);
$refreshTokenUseCase = new RefreshTokenUseCase($sessionRepository, $tokenService);
$logoutUseCase = new LogoutUseCase($sessionRepository, $tokenService);
$getMeUseCase = new GetMeUseCase($userRepository, $organizationRepository);

$authMiddleware = new AuthMiddleware($sessionRepository, $tokenService);

$authController = new AuthController(
    $registerUseCase,
    $loginUseCase,
    $refreshTokenUseCase,
    $logoutUseCase,
    $getMeUseCase,
    $authMiddleware
);

// Definição de Rotas
$router = new Router();

$router->post('/api/v1/auth/register', [$authController, 'register']);
$router->post('/api/v1/auth/login', [$authController, 'login']);
$router->post('/api/v1/auth/refresh', [$authController, 'refresh']);
$router->post('/api/v1/auth/logout', [$authController, 'logout']);
$router->get('/api/v1/auth/me', [$authController, 'me']);

// Despacho da Requisição
$method = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$uri = $_SERVER['REQUEST_URI'] ?? '/';

$router->dispatch($method, $uri);
