<?php
declare(strict_types=1);

namespace FutLendas\Application\DTOs;

final readonly class TokenPairDTO
{
    public function __construct(
        public string $accessToken,
        public int $expiresIn,
        public string $refreshToken,
        public int $refreshExpiresIn
    ) {}
}
