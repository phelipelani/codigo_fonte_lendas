<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Repositories;

use FutLendas\Domain\Entities\Organization;
use FutLendas\Domain\Entities\OrganizationMember;
use FutLendas\Domain\Enums\MembershipStatus;
use FutLendas\Domain\Enums\OrganizationRole;
use FutLendas\Domain\Repositories\OrganizationRepositoryInterface;
use DateTimeImmutable;
use PDO;

class PdoOrganizationRepository implements OrganizationRepositoryInterface
{
    public function __construct(private PDO $pdo) {}

    public function findById(string $id): ?Organization
    {
        $stmt = $this->pdo->prepare('SELECT * FROM organizacoes WHERE id = :id LIMIT 1');
        $stmt->execute([':id' => $id]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        return new Organization(
            id: $row['id'],
            creatorId: $row['criador_id'],
            name: $row['nome'],
            slug: $row['slug'],
            type: $row['tipo'],
            visibility: $row['visibilidade'],
            logoUrl: $row['logo_url'],
            createdAt: new DateTimeImmutable($row['criado_em'])
        );
    }

    public function findMember(string $organizationId, string $userId): ?OrganizationMember
    {
        $stmt = $this->pdo->prepare('
            SELECT * FROM organizacao_membros 
            WHERE organizacao_id = :org_id AND usuario_id = :user_id 
            LIMIT 1
        ');
        $stmt->execute([
            ':org_id' => $organizationId,
            ':user_id' => $userId,
        ]);
        $row = $stmt->fetch();

        if (!$row) {
            return null;
        }

        return new OrganizationMember(
            id: $row['id'],
            organizationId: $row['organizacao_id'],
            userId: $row['usuario_id'],
            role: OrganizationRole::from($row['papel_contextual']),
            status: MembershipStatus::from($row['status_membro']),
            joinedAt: new DateTimeImmutable($row['ingressou_em'])
        );
    }

    public function listUserOrganizations(string $userId): array
    {
        $stmt = $this->pdo->prepare('
            SELECT o.id, o.nome, o.slug, o.tipo, om.papel_contextual, om.status_membro
            FROM organizacoes o
            INNER JOIN organizacao_membros om ON om.organizacao_id = o.id
            WHERE om.usuario_id = :user_id AND om.status_membro = "ATIVO"
            ORDER BY o.nome ASC
        ');
        $stmt->execute([':user_id' => $userId]);
        return $stmt->fetchAll();
    }

    public function saveOrganization(Organization $organization): void
    {
        $stmt = $this->pdo->prepare('
            INSERT INTO organizacoes (id, criador_id, nome, slug, tipo, visibilidade, logo_url, criado_em, atualizado_em)
            VALUES (:id, :criador_id, :nome, :slug, :tipo, :visibilidade, :logo_url, :criado_em, :atualizado_em)
        ');
        $stmt->execute([
            ':id' => $organization->getId(),
            ':criador_id' => $organization->getCreatorId(),
            ':nome' => $organization->getName(),
            ':slug' => $organization->getSlug(),
            ':tipo' => $organization->getType(),
            ':visibilidade' => $organization->getVisibility(),
            ':logo_url' => $organization->getLogoUrl(),
            ':criado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
            ':atualizado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
        ]);
    }

    public function saveMember(OrganizationMember $member): void
    {
        $stmt = $this->pdo->prepare('
            INSERT INTO organizacao_membros (id, organizacao_id, usuario_id, papel_contextual, status_membro, ingressou_em, atualizado_em)
            VALUES (:id, :org_id, :user_id, :papel, :status, :ingressou_em, :atualizado_em)
        ');
        $stmt->execute([
            ':id' => $member->getId(),
            ':org_id' => $member->getOrganizationId(),
            ':user_id' => $member->getUserId(),
            ':papel' => $member->getRole()->value,
            ':status' => $member->getStatus()->value,
            ':ingressou_em' => $member->getJoinedAt()->format('Y-m-d H:i:s'),
            ':atualizado_em' => (new DateTimeImmutable())->format('Y-m-d H:i:s'),
        ]);
    }
}
