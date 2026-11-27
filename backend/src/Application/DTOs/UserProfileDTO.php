<?php
declare(strict_types=1);

namespace FutLendas\Application\DTOs;

final readonly class UserProfileDTO
{
    public function __construct(
        public string $id,
        public string $name,
        public string $email,
        public string $globalRole,
        public string $status,
        public array $organizations = []
    ) {}

    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email,
            'globalRole' => $this->globalRole,
            'status' => $this->status,
            'organizations' => $this->organizations,
        ];
    }
}
