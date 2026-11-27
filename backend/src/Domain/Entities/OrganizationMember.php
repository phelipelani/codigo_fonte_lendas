<?php
declare(strict_types=1);

namespace FutLendas\Domain\Entities;

use FutLendas\Domain\Enums\MembershipStatus;
use FutLendas\Domain\Enums\OrganizationRole;
use DateTimeImmutable;

class OrganizationMember
{
    private string $id;
    private string $organizationId;
    private string $userId;
    private OrganizationRole $role;
    private MembershipStatus $status;
    private DateTimeImmutable $joinedAt;

    public function __construct(
        string $id,
        string $organizationId,
        string $userId,
        OrganizationRole $role = OrganizationRole::CONVIDADO,
        MembershipStatus $status = MembershipStatus::ATIVO,
        ?DateTimeImmutable $joinedAt = null
    ) {
        $this->id = $id;
        $this->organizationId = $organizationId;
        $this->userId = $userId;
        $this->role = $role;
        $this->status = $status;
        $this->joinedAt = $joinedAt ?? new DateTimeImmutable();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getOrganizationId(): string
    {
        return $this->organizationId;
    }

    public function getUserId(): string
    {
        return $this->userId;
    }

    public function getRole(): OrganizationRole
    {
        return $this->role;
    }

    public function getStatus(): MembershipStatus
    {
        return $this->status;
    }

    public function getJoinedAt(): DateTimeImmutable
    {
        return $this->joinedAt;
    }

    public function isPrincipalOrganizer(): bool
    {
        return $this->role === OrganizationRole::ORGANIZADOR_PRINCIPAL;
    }

    public function isAuxiliaryOrganizer(): bool
    {
        return $this->role === OrganizationRole::ORGANIZADOR_AUXILIAR;
    }

    public function isOrganizer(): bool
    {
        return $this->isPrincipalOrganizer() || $this->isAuxiliaryOrganizer();
    }

    public function isActive(): bool
    {
        return $this->status === MembershipStatus::ATIVO;
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'organizationId' => $this->organizationId,
            'userId' => $this->userId,
            'role' => $this->role->value,
            'status' => $this->status->value,
            'joinedAt' => $this->joinedAt->format(DateTimeImmutable::ATOM),
        ];
    }
}
