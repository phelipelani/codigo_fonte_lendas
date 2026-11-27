<?php
declare(strict_types=1);

namespace FutLendas\Domain\Entities;

use DateTimeImmutable;

class SessionToken
{
    private string $id;
    private string $userId;
    private string $tokenHash;
    private string $type; // 'ACCESS' ou 'REFRESH'
    private string $ipAddress;
    private string $userAgent;
    private bool $revoked;
    private DateTimeImmutable $expiresAt;
    private DateTimeImmutable $createdAt;

    public function __construct(
        string $id,
        string $userId,
        string $tokenHash,
        string $type,
        string $ipAddress,
        string $userAgent,
        bool $revoked,
        DateTimeImmutable $expiresAt,
        ?DateTimeImmutable $createdAt = null
    ) {
        $this->id = $id;
        $this->userId = $userId;
        $this->tokenHash = $tokenHash;
        $this->type = strtoupper($type);
        $this->ipAddress = $ipAddress;
        $this->userAgent = $userAgent;
        $this->revoked = $revoked;
        $this->expiresAt = $expiresAt;
        $this->createdAt = $createdAt ?? new DateTimeImmutable();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getUserId(): string
    {
        return $this->userId;
    }

    public function getTokenHash(): string
    {
        return $this->tokenHash;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function isRevoked(): bool
    {
        return $this->revoked;
    }

    public function isExpired(): bool
    {
        return $this->expiresAt < new DateTimeImmutable();
    }

    public function isValid(): bool
    {
        return !$this->revoked && !$this->isExpired();
    }

    public function revoke(): void
    {
        $this->revoked = true;
    }

    public function getExpiresAt(): DateTimeImmutable
    {
        return $this->expiresAt;
    }

    public function getCreatedAt(): DateTimeImmutable
    {
        return $this->createdAt;
    }
}
