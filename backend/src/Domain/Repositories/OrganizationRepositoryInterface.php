<?php
declare(strict_types=1);

namespace FutLendas\Domain\Repositories;

use FutLendas\Domain\Entities\Organization;
use FutLendas\Domain\Entities\OrganizationMember;

interface OrganizationRepositoryInterface
{
    public function findById(string $id): ?Organization;
    public function findMember(string $organizationId, string $userId): ?OrganizationMember;
    public function listUserOrganizations(string $userId): array;
    public function saveOrganization(Organization $organization): void;
    public function saveMember(OrganizationMember $member): void;
}
