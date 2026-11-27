<?php
declare(strict_types=1);

namespace FutLendas\Domain\Entities;

use DateTimeImmutable;

class Organization
{
    private string $id;
    private string $creatorId;
    private string $name;
    private string $slug;
    private string $type; // 'RACHAO', 'ARENA_QUADRA', 'LIGA'
    private string $visibility; // 'PUBLICO', 'PRIVADO', 'CONVITE'
    private ?string $logoUrl;
    private DateTimeImmutable $createdAt;

    public function __construct(
        string $id,
        string $creatorId,
        string $name,
        string $slug,
        string $type = 'RACHAO',
        string $visibility = 'CONVITE',
        ?string $logoUrl = null,
        ?DateTimeImmutable $createdAt = null
    ) {
        $this->id = $id;
        $this->creatorId = $creatorId;
        $this->name = trim($name);
        $this->slug = strtolower(trim($slug));
        $this->type = $type;
        $this->visibility = $visibility;
        $this->logoUrl = $logoUrl;
        $this->createdAt = $createdAt ?? new DateTimeImmutable();
    }

    public function getId(): string
    {
        return $this->id;
    }

    public function getCreatorId(): string
    {
        return $this->creatorId;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function getSlug(): string
    {
        return $this->slug;
    }

    public function getType(): string
    {
        return $this->type;
    }

    public function getVisibility(): string
    {
        return $this->visibility;
    }

    public function getLogoUrl(): ?string
    {
        return $this->logoUrl;
    }

    public function toArray(): array
    {
        return [
            'id' => $this->id,
            'name' => $this->name,
            'slug' => $this->slug,
            'type' => $this->type,
            'visibility' => $this->visibility,
            'logoUrl' => $this->logoUrl,
        ];
    }
}
