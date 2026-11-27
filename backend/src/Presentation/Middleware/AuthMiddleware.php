<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Middleware;

use FutLendas\Domain\Exceptions\UnauthorizedException;
use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use FutLendas\Infrastructure\Security\TokenService;

class AuthMiddleware
{
    public function __construct(
        private SessionRepositoryInterface $sessionRepository,
        private TokenService $tokenService
    ) {}

    public function handle(): string
    {
        $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';

        if (!preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches)) {
            throw new UnauthorizedException('Token de autenticação não fornecido no cabeçalho Authorization.');
        }

        $tokenString = trim($matches[1]);
        if ($tokenString === '') {
            throw new UnauthorizedException('Token de acesso vazio.');
        }

        $hash = $this->tokenService->hashToken($tokenString);
        $token = $this->sessionRepository->findTokenByHash($hash);

        if ($token === null || !$token->isValid()) {
            throw new UnauthorizedException('Sessão inválida, expirada ou revogada.');
        }

        return $token->getUserId();
    }
}
