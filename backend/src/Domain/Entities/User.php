<?php
declare(strict_types=1);

namespace FutLendas\Domain\Entities;

use FutLendas\Domain\Enums\GlobalRole;
use FutLendas\Domain\Enums\UserStatus;
use FutLendas\Domain\ValueObjects\Email;
use DateTimeImmutable;

class User
{
    private string $id;
    private string $name;
    private Email $email;
    private GlobalRole $globalRole;
    private UserStatus $status;
    private DateTimeImmutable $createdAt;
    private DateTimeImmutable $updatedAt;

    public function __construct(
        string $id,
        string $name,
        Email $email,
        GlobalRole $globalRole = GlobalRole::USER,
        UserStatus $status = UserStatus::ATIVO,
        ?DateTimeImmutable $createdAt = null,
        ?DateTimeImmutable $updatedAt = null
    ) {
        $this->id = $id;
        $this->name = trim($name);
        $this->email = $email;
        $this->globalRole = $globalRole;
        $this->status = $status;
        $this->createdAt = $createdAt ?? new DateTimeImmutable();
        $this->updatedAt = $updatedAt ?? new DateTimeImmutable();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getEmail(): Email
    {
        return $this->email;
    }

    public function getGlobalRole(): GlobalRole
    {
        return $this->globalRole;
    }

    public function getStatus(): UserStatus
    {
        return $this->status;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }

    public function getUpdatedAt(): DateTimeImmutable
    {
        return $this->updatedAt;
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'email' => $this->email->getValue(),
            'globalRole' => $this->globalRole->value,
            'status' => $this->status->value,
            'createdAt' => $this->createdAt->format(DateTimeImmutable::ATOM),
        ];
    }
}
