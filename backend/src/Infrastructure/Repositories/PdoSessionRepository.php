<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Repositories;

use FutLendas\Domain\Entities\SessionToken;
use FutLendas\Domain\Repositories\SessionRepositoryInterface;
use DateTimeImmutable;
use PDO;

class PdoSessionRepository implements SessionRepositoryInterface
{
    public function __construct(private PDO $pdo) {}

    public function saveToken(SessionToken $token): void
    {
        $stmt = $this->pdo->prepare('
            INSERT INTO sessoes_tokens (id, usuario_id, token_hash, tipo, ip_origem, user_agent, revogado, expira_em, criado_em)
            VALUES (:id, :usuario_id, :token_hash, :tipo, :ip_origem, :user_agent, :revogado, :expira_em, :criado_em)
        ');

        $stmt->execute([
            ':id' => $token->getId(),
            ':usuario_id' => $token->getUserId(),
            ':token_hash' => $token->getTokenHash(),
            ':tipo' => $token->getType(),
            ':ip_origem' => '127.0.0.1',
            ':user_agent' => substr($_SERVER['HTTP_USER_AGENT'] ?? 'Unknown', 0, 255),
            ':revogado' => $token->isRevoked() ? 1 : 0,
            ':expira_em' => $token->getExpiresAt()->format('Y-m-d H:i:s'),
            ':criado_em' => $token->getCreatedAt()->format('Y-m-d H:i:s'),
        ]);
    }

    public function findTokenByHash(string $tokenHash): ?SessionToken
    {
        $stmt = $this->pdo->prepare('SELECT * FROM sessoes_tokens WHERE token_hash = :hash LIMIT 1');
        $stmt->execute([':hash' => $tokenHash]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        return new SessionToken(
            id: $row['id'],
            userId: $row['usuario_id'],
            tokenHash: $row['token_hash'],
            type: $row['tipo'] ?? 'ACCESS',
            ipAddress: $row['ip_origem'] ?? '',
            userAgent: $row['user_agent'] ?? '',
            revoked: (bool) $row['revogado'],
            expiresAt: new DateTimeImmutable($row['expira_em']),
            createdAt: new DateTimeImmutable($row['criado_em'])
        );
    }

    public function revokeToken(string $tokenId): void
    {
        $stmt = $this->pdo->prepare('UPDATE sessoes_tokens SET revogado = 1 WHERE id = :id');
        $stmt->execute([':id' => $tokenId]);
    }

    public function revokeAllUserTokens(string $userId): void
    {
        $stmt = $this->pdo->prepare('UPDATE sessoes_tokens SET revogado = 1 WHERE usuario_id = :user_id');
        $stmt->execute([':user_id' => $userId]);
    }
}
