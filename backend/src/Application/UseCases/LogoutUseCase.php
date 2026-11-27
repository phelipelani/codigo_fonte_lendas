<?php
declare(strict_types=1);

namespace FutLendas\Application\UseCases;

use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use FutLendas\Infrastructure\Security\TokenService;

class LogoutUseCase
{
    public function __construct(
        private SessionRepositoryInterface $sessionRepository,
        private TokenService $tokenService
    ) {}

    public function execute(?string $accessToken, ?string $refreshToken): void
    {
        if ($accessToken !== null && trim($accessToken) !== '') {
            $hash = $this->tokenService->hashToken($accessToken);
            $token = $this->sessionRepository->findTokenByHash($hash);
            if ($token !== null) {
                $this->sessionRepository->revokeToken($token->getId());
            }
        }

        if ($refreshToken !== null && trim($refreshToken) !== '') {
            $hash = $this->tokenService->hashToken($refreshToken);
            $token = $this->sessionRepository->findTokenByHash($hash);
            if ($token !== null) {
                $this->sessionRepository->revokeToken($token->getId());
            }
        }
    }
}
