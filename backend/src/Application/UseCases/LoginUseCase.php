<?php
declare(strict_types=1);

namespace FutLendas\Application\UseCases;

use FutLendas\Application\DTOs\LoginInputDTO;
use FutLendas\Application\DTOs\TokenPairDTO;
use FutLendas\Domain\Entities\SessionToken;
use FutLendas\Domain\Enums\UserStatus;
use FutLendas\Domain\Exceptions\AccountLockedException;
use FutLendas\Domain\Exceptions\InvalidCredentialsException;
use FutLendas\Domain\Repositories\OrganizationRepositoryInterface;
use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use FutLendas\Domain\Repositories\UserRepositoryInterface;
use FutLendas\Domain\ValueObjects\Email;
use FutLendas\Domain\ValueObjects\Password;
use FutLendas\Infrastructure\Security\Argon2idPasswordHasher;
use FutLendas\Infrastructure\Security\RateLimiter;
use FutLendas\Infrastructure\Security\TokenService;
use DateTimeImmutable;

class LoginUseCase
{
    public function __construct(
        private UserRepositoryInterface $userRepository,
        private SessionRepositoryInterface $sessionRepository,
        private OrganizationRepositoryInterface $organizationRepository,
        private Argon2idPasswordHasher $hasher,
        private TokenService $tokenService,
        private RateLimiter $rateLimiter
    ) {}

    public function execute(LoginInputDTO $input): array
    {
        $rateLimitKey = "login:{$input->ipAddress}:" . strtolower(trim($input->email));

        // 1. Verificação de Força Bruta por Rate Limiter (5 tentativas / 15 min)
        if ($this->rateLimiter->isTooManyAttempts($rateLimitKey, 5, 900)) {
            $remaining = $this->rateLimiter->remainingSeconds($rateLimitKey);
            throw new AccountLockedException("Muitas tentativas de login. Aguarde {$remaining} segundos antes de tentar novamente.", $remaining);
        }

        try {
            $email = new Email($input->email);
            $password = new Password($input->password);
        } catch (\Throwable) {
            $this->rateLimiter->hit($rateLimitKey);
            $this->hasher->dummyVerify();
            throw new InvalidCredentialsException();
        }

        // 2. Busca do Usuário
        $user = $this->userRepository->findByEmail($email);
        if ($user === null || $user->getStatus() !== UserStatus::ATIVO) {
            $this->rateLimiter->hit($rateLimitKey);
            $this->hasher->dummyVerify(); // Mantém tempo uniforme
            throw new InvalidCredentialsException();
        }

        // 3. Busca da Credencial
        $credential = $this->userRepository->findCredential($user->getId(), 'PASSWORD');
        if ($credential === null) {
            $this->rateLimiter->hit($rateLimitKey);
            $this->hasher->dummyVerify();
            throw new InvalidCredentialsException();
        }

        // 4. Verificação de Bloqueio da Conta
        if ($credential->isLocked()) {
            throw new AccountLockedException();
        }

        // 5. Validação da Senha
        $isValid = $this->hasher->verify($password->getValue(), $credential->getPasswordHash());
        if (!$isValid) {
            $this->rateLimiter->hit($rateLimitKey);
            $credential->recordFailedAttempt(5, 15);
            $this->userRepository->updateCredential($credential);
            throw new InvalidCredentialsException();
        }

        // Sucesso: reseta tentativas falhas e rate limit
        $this->rateLimiter->reset($rateLimitKey);
        if ($credential->getFailedAttempts() > 0) {
            $credential->resetFailedAttempts();
            $this->userRepository->updateCredential($credential);
        }

        // Rehash dinâmico se os custos mudaram
        if ($this->hasher->needsRehash($credential->getPasswordHash())) {
            $newHash = $this->hasher->hash($password->getValue());
            $updatedCred = new \FutLendas\Domain\Entities\Credential(
                id: $credential->getId(),
                userId: $credential->getUserId(),
                type: $credential->getType(),
                identifier: $credential->getIdentifier(),
                passwordHash: $newHash,
                failedAttempts: 0
            );
            $this->userRepository->updateCredential($updatedCred);
        }

        // 6. Emissão de Tokens (Access 15m / Refresh 7d)
        $accessTokenString = $this->tokenService->generateToken();
        $refreshTokenString = $this->tokenService->generateToken();

        $accessExpiry = (new DateTimeImmutable())->modify('+15 minutes');
        $refreshExpiry = (new DateTimeImmutable())->modify('+7 days');

        $sessionAccess = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $user->getId(),
            tokenHash: $this->tokenService->hashToken($accessTokenString),
            type: 'ACCESS',
            ipAddress: $input->ipAddress,
            userAgent: substr($input->userAgent, 0, 255),
            revoked: false,
            expiresAt: $accessExpiry
        );

        $sessionRefresh = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $user->getId(),
            tokenHash: $this->tokenService->hashToken($refreshTokenString),
            type: 'REFRESH',
            ipAddress: $input->ipAddress,
            userAgent: substr($input->userAgent, 0, 255),
            revoked: false,
            expiresAt: $refreshExpiry
        );

        $this->sessionRepository->saveToken($sessionAccess);
        $this->sessionRepository->saveToken($sessionRefresh);

        $tokens = new TokenPairDTO(
            accessToken: $accessTokenString,
            expiresIn: 900,
            refreshToken: $refreshTokenString,
            refreshExpiresIn: 604800
        );

        $organizations = $this->organizationRepository->listUserOrganizations($user->getId());

        $userData = $user->toArray();
        $userData['organizations'] = $organizations;

        return [
            'user' => $userData,
            'tokens' => $tokens,
        ];
    }
}
