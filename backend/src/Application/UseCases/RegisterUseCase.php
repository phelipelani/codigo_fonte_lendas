<?php
declare(strict_types=1);

namespace FutLendas\Application\UseCases;

use FutLendas\Application\DTOs\RegisterInputDTO;
use FutLendas\Application\DTOs\TokenPairDTO;
use FutLendas\Domain\Entities\Credential;
use FutLendas\Domain\Entities\SessionToken;
use FutLendas\Domain\Entities\User;
use FutLendas\Domain\Enums\CredentialType;
use FutLendas\Domain\Enums\GlobalRole;
use FutLendas\Domain\Enums\UserStatus;
use FutLendas\Domain\Exceptions\UserAlreadyExistsException;
use FutLendas\Domain\Exceptions\ValidationException;
use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use FutLendas\Domain\Repositories\UserRepositoryInterface;
use FutLendas\Domain\ValueObjects\Email;
use FutLendas\Domain\ValueObjects\Password;
use FutLendas\Infrastructure\Security\Argon2idPasswordHasher;
use FutLendas\Infrastructure\Security\TokenService;
use DateTimeImmutable;

class RegisterUseCase
{
    public function __construct(
        private UserRepositoryInterface $userRepository,
        private SessionRepositoryInterface $sessionRepository,
        private Argon2idPasswordHasher $hasher,
        private TokenService $tokenService
    ) {}

    public function execute(RegisterInputDTO $input): array
    {
        $name = trim($input->name);
        if ($name === '') {
            throw new ValidationException('O nome é obrigatório.', ['name' => 'O nome não pode estar em branco.']);
        }

        $email = new Email($input->email);
        $password = new Password($input->password);

        // Verifica unicidade do e-mail
        $existing = $this->userRepository->findByEmail($email);
        if ($existing !== null) {
            throw new UserAlreadyExistsException();
        }

        $userId = $this->tokenService->generateUuid();
        $credId = $this->tokenService->generateUuid();

        // Regra de Segurança: Papel sempre USER (nunca admin por cadastro público)
        $user = new User(
            id: $userId,
            name: $name,
            email: $email,
            globalRole: GlobalRole::USER,
            status: UserStatus::ATIVO
        );

        $passwordHash = $this->hasher->hash($password->getValue());

        $credential = new Credential(
            id: $credId,
            userId: $userId,
            type: CredentialType::PASSWORD,
            identifier: $email->getValue(),
            passwordHash: $passwordHash
        );

        // Salva atomicamente
        $this->userRepository->saveUserAndCredential($user, $credential);

        // Emite tokens para login imediato
        $accessTokenString = $this->tokenService->generateToken();
        $refreshTokenString = $this->tokenService->generateToken();

        $accessExpiry = (new DateTimeImmutable())->modify('+15 minutes');
        $refreshExpiry = (new DateTimeImmutable())->modify('+7 days');

        $sessionAccess = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $userId,
            tokenHash: $this->tokenService->hashToken($accessTokenString),
            type: 'ACCESS',
            ipAddress: '127.0.0.1',
            userAgent: substr($_SERVER['HTTP_USER_AGENT'] ?? 'Unknown', 0, 255),
            revoked: false,
            expiresAt: $accessExpiry
        );

        $sessionRefresh = new SessionToken(
            id: $this->tokenService->generateUuid(),
            userId: $userId,
            tokenHash: $this->tokenService->hashToken($refreshTokenString),
            type: 'REFRESH',
            ipAddress: '127.0.0.1',
            userAgent: substr($_SERVER['HTTP_USER_AGENT'] ?? 'Unknown', 0, 255),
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

        return [
            'user' => $user->toArray(),
            'tokens' => $tokens,
        ];
    }
}
