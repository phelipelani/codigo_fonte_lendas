<?php
declare(strict_types=1);

namespace FutLendas\Application\UseCases;

use FutLendas\Application\DTOs\TokenPairDTO;
use FutLendas\Domain\Entities\SessionToken;
use FutLendas\Domain\Exceptions\UnauthorizedException;
use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use FutLendas\Infrastructure\Security\TokenService;
use DateTimeImmutable;

class RefreshTokenUseCase
{
    public function __construct(
        private SessionRepositoryInterface $sessionRepository,
        private TokenService $tokenService
    ) {}

    public function execute(string $rawRefreshToken, string $ipAddress = '127.0.0.1', string $userAgent = ''): TokenPairDTO
    {
        $hash = $this->tokenService->hashToken($rawRefreshToken);
        $token = $this->sessionRepository->findTokenByHash($hash);

        if ($token === null) {
            throw new UnauthorizedException('Sessão expirada ou inválida.');
        }

        // Detecção de Reutilização de Token (Possível Roubo de Token)
        if ($token->isRevoked()) {
            // Invalida todas as sessões do usuário imediatamente por segurança
            $this->sessionRepository->revokeAllUserTokens($token->getUserId());
            throw new UnauthorizedException('Token de atualização revogado. Por segurança, faça login novamente.');
        }

        if ($token->isExpired()) {
            $this->sessionRepository->revokeToken($token->getId());
            throw new UnauthorizedException('Sessão expirada. Faça login novamente.');
        }

        // Rotação Estrita do Refresh Token: revoga o token anterior
        $this->sessionRepository->revokeToken($token->getId());

        // Emite novo par de tokens
        $newAccessToken = $this->tokenService->generateToken();
        $newRefreshToken = $this->tokenService->generateToken();

        $accessExpiry = (new DateTimeImmutable())->modify('+15 minutes');
        $refreshExpiry = (new DateTimeImmutable())->modify('+7 days');

        $sessionAccess = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $token->getUserId(),
            tokenHash: $this->tokenService->hashToken($newAccessToken),
            type: 'ACCESS',
            ipAddress: $ipAddress,
            userAgent: substr($userAgent, 0, 255),
            revoked: false,
            expiresAt: $accessExpiry
        );

        $sessionRefresh = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $token->getUserId(),
            tokenHash: $this->tokenService->hashToken($newRefreshToken),
            type: 'REFRESH',
            ipAddress: $ipAddress,
            userAgent: substr($userAgent, 0, 255),
            revoked: false,
            expiresAt: $refreshExpiry
        );

        $this->sessionRepository->saveToken($sessionAccess);
        $this->sessionRepository->saveToken($sessionRefresh);

        return new TokenPairDTO(
            accessToken: $newAccessToken,
            expiresIn: 900,
            refreshToken: $newRefreshToken,
            refreshExpiresIn: 604800
        );
    }
}
