<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Repositories;

use FutLendas\Domain\Entities\Credential;
use FutLendas\Domain\Entities\User;
use FutLendas\Domain\Enums\CredentialType;
use FutLendas\Domain\Enums\GlobalRole;
use FutLendas\Domain\Enums\UserStatus;
use FutLendas\Domain\Repositories\UserRepositoryInterface;
use FutLendas\Domain\ValueObjects\Email;
use DateTimeImmutable;
use PDO;

class PdoUserRepository implements UserRepositoryInterface
{
    public function __construct(private PDO $pdo) {}

    public function findById(string $id): ?User
    {
        $stmt = $this->pdo->prepare('SELECT * FROM usuarios WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        return $this->mapUser($row);
    }

    public function findByEmail(Email $email): ?User
    {
        $stmt = $this->pdo->prepare('SELECT * FROM usuarios WHERE email = :email LIMIT 1');
        $stmt->execute([':email' => $email->getValue()]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        return $this->mapUser($row);
    }

    public function findCredential(string $userId, string $type = 'PASSWORD'): ?Credential
    {
        $stmt = $this->pdo->prepare('SELECT * FROM credenciais WHERE usuario_id = :user_id AND tipo = :tipo LIMIT 1');
        $stmt->execute([
            ':user_id' => $userId,
            ':tipo' => $type,
        ]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        $lockedUntil = !empty($row['bloqueado_ate']) ? new DateTimeImmutable($row['bloqueado_ate']) : null;

        return new Credential(
            id: $row['id'],
            userId: $row['usuario_id'],
            type: CredentialType::from($row['tipo']),
            identifier: $row['identificador'],
            passwordHash: $row['hash_segredo'],
            failedAttempts: (int) $row['tentativas_falhas'],
            lockedUntil: $lockedUntil
        );
    }

    public function saveUserAndCredential(User $user, Credential $credential): void
    {
        $this->pdo->beginTransaction();
        try {
            // Insere usuário
            $stmtUser = $this->pdo->prepare('
                INSERT INTO usuarios (id, nome, email, status, papel_global, criado_em, atualizado_em)
                VALUES (:id, :nome, :email, :status, :papel_global, :criado_em, :atualizado_em)
            ');
            $stmtUser->execute([
                ':id' => $user->getId(),
                ':nome' => $user->getName(),
                ':email' => $user->getEmail()->getValue(),
                ':status' => $user->getStatus()->value,
                ':papel_global' => $user->getGlobalRole()->value,
                ':criado_em' => $user->getCreatedAt()->format('Y-m-d H:i:s'),
                ':atualizado_em' => $user->getUpdatedAt()->format('Y-m-d H:i:s'),
            ]);

            // Insere credencial
            $stmtCred = $this->pdo->prepare('
                INSERT INTO credenciais (id, usuario_id, tipo, identificador, hash_segredo, tentativas_falhas, bloqueado_ate, criado_em, atualizado_em)
                VALUES (:id, :usuario_id, :tipo, :identificador, :hash_segredo, :tentativas_falhas, :bloqueado_ate, :criado_em, :atualizado_em)
            ');
            $stmtCred->execute([
                ':id' => $credential->getId(),
                ':usuario_id' => $credential->getUserId(),
                ':tipo' => $credential->getType()->value,
                ':identificador' => $credential->getIdentifier(),
                ':hash_segredo' => $credential->getPasswordHash(),
                ':tentativas_falhas' => $credential->getFailedAttempts(),
                ':bloqueado_ate' => $credential->getLockedUntil()?->format('Y-m-d H:i:s'),
                ':criado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
                ':atualizado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
            ]);

            $this->pdo->commit();
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            throw $e;
        }
    }

    public function updateCredential(Credential $credential): void
    {
        $stmt = $this->pdo->prepare('
            UPDATE credenciais 
            SET tentativas_falhas = :tentativas,
                bloqueado_ate = :bloqueado_ate,
                hash_segredo = :hash,
                atualizado_em = :atualizado_em
            WHERE id = :id
        ');

        $stmt->execute([
            ':tentativas' => $credential->getFailedAttempts(),
            ':bloqueado_ate' => $credential->getLockedUntil()?->format('Y-m-d H:i:s'),
            ':hash' => $credential->getPasswordHash(),
            ':atualizado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
            ':id' => $credential->getId(),
        ]);
    }

    private function mapUser(array $row): User
    {
        return new User(
            id: $row['id'],
            name: $row['nome'],
            email: new Email($row['email']),
            globalRole: GlobalRole::from($row['papel_global']),
            status: UserStatus::from($row['status']),
            createdAt: new DateTimeImmutable($row['criado_em']),
            updatedAt: new DateTimeImmutable($row['atualizado_em'])
        );
    }
}
