<?php
declare(strict_types=1);

namespace FutLendas\Application\UseCases;

use FutLendas\Application\DTOs\UserProfileDTO;
use FutLendas\Domain\Exceptions\UnauthorizedException;
use FutLendas\Domain\Repositories\OrganizationRepositoryInterface;
use FutLendas\Domain\Repositories\UserRepositoryInterface;

class GetMeUseCase
{
    public function __construct(
        private UserRepositoryInterface $userRepository,
        private OrganizationRepositoryInterface $organizationRepository
    ) {}

    public function execute(string $userId): UserProfileDTO
    {
        $user = $this->userRepository->findById($userId);
        if ($user === null) {
            throw new UnauthorizedException('Usuário não localizado ou inativo.');
        }

        $organizations = $this->organizationRepository->listUserOrganizations($userId);

        return new UserProfileDTO(
            id: $user->getId(),
            name: $user->getName(),
            email: $user->getEmail()->getValue(),
            globalRole: $user->getGlobalRole()->value,
            status: $user->getStatus()->value,
            organizations: $organizations
        );
    }
}
