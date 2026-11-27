<?php
declare(strict_types=1);

namespace FutLendas\Domain\Repositories;

use FutLendas\Domain\Entities\SessionToken;

interface SessionRepositoryInterface
{
    public function saveToken(SessionToken $token): void;
    public function findTokenByHash(string $tokenHash): ?SessionToken;
    public function revokeToken(string $tokenId): void;
    public function revokeAllUserTokens(string $userId): void;
}
