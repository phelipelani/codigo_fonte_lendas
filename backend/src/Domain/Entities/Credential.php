<?php
declare(strict_types=1);

namespace FutLendas\Domain\Entities;

use FutLendas\Domain\Enums\CredentialType;
use DateTimeImmutable;

class Credential
{
    private string $id;
    private string $userId;
    private CredentialType $type;
    private string $identifier;
    private string $passwordHash;
    private int $failedAttempts;
    private ?DateTimeImmutable $lockedUntil;

    public function __construct(
        string $id,
        string $userId,
        CredentialType $type,
        string $identifier,
        string $passwordHash,
        int $failedAttempts = 0,
        ?DateTimeImmutable $lockedUntil = null
    ) {
        $this->id = $id;
        $this->userId = $userId;
        $this->type = $type;
        $this->identifier = $identifier;
        $this->passwordHash = $passwordHash;
        $this->failedAttempts = $failedAttempts;
        $this->lockedUntil = $lockedUntil;
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getUserId(): string
    {
        return $this->userId;
    }

    public function getType(): CredentialType
    {
        return $this->type;
    }

    public function getIdentifier(): string
    {
        return $this->identifier;
    }

    public function getPasswordHash(): string
    {
        return $this->passwordHash;
    }

    public function getFailedAttempts(): int
    {
        return $this->failedAttempts;
    }

    public function getLockedUntil(): ?DateTimeImmutable
    {
        return $this->lockedUntil;
    }

    public function isLocked(): bool
    {
        if ($this->lockedUntil === null) {
            return false;
        }

        return $this->lockedUntil > new DateTimeImmutable();
    }

    public function recordFailedAttempt(int $maxAttempts = 5, int $lockoutMinutes = 15): void
    {
        $this->failedAttempts++;
        if ($this->failedAttempts >= $maxAttempts) {
            $this->lockedUntil = (new DateTimeImmutable())->modify("+{$lockoutMinutes} minutes");
        }
    }

    public function resetFailedAttempts(): void
    {
        $this->failedAttempts = 0;
        $this->lockedUntil = null;
    }
}
