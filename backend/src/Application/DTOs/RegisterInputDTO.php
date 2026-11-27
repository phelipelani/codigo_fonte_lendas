<?php
declare(strict_types=1);

namespace FutLendas\Application\DTOs;

final readonly class RegisterInputDTO
{
    public function __construct(
        public string $name,
        public string $email,
        public string $password,
        public ?string $phone = null
    ) {}
}
