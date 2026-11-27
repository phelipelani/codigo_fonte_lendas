<?php
declare(strict_types=1);

namespace FutLendas\Domain\Repositories;

use FutLendas\Domain\Entities\Credential;
use FutLendas\Domain\Entities\User;
use FutLendas\Domain\ValueObjects\Email;

interface UserRepositoryInterface
{
    public function findById(string $id): ?User;
    public function findByEmail(Email $email): ?User;
    public function findCredential(string $userId, string $type = 'PASSWORD'): ?Credential;
    public function saveUserAndCredential(User $user, Credential $credential): void;
    public function updateCredential(Credential $credential): void;
}
