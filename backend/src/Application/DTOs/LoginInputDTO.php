<?php
declare(strict_types=1);

namespace FutLendas\Application\DTOs;

final readonly class LoginInputDTO
{
    public function __construct(
        public string $email,
        public string $password,
        public string $ipAddress,
        public string $userAgent,
        public bool $rememberMe = false
    ) {}
}
