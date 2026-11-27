<?php
declare(strict_types=1);

namespace FutLendas\Domain\ValueObjects;

use FutLendas\Domain\Exceptions\ValidationException;

final readonly class Email
{
    private string $value;

    public function __construct(string $rawEmail)
    {
        $normalized = strtolower(trim($rawEmail));

        if ($normalized === '') {
            throw new ValidationException('O e-mail é obrigatório.', ['email' => 'O e-mail não pode estar vazio.']);
        }

        if (strlen($normalized) > 191) {
            throw new ValidationException('O e-mail excede o limite máximo de caracteres.', ['email' => 'E-mail muito longo.']);
        }

        if (!filter_var($normalized, FILTER_VALIDATE_EMAIL)) {
            throw new ValidationException('O e-mail informado é inválido.', ['email' => 'Formato de e-mail inválido.']);
        }

        $this->value = $normalized;
    }

    public function getValue(): string
    {
        return $this->value;
    }

    public function equals(Email $other): bool
    {
        return $this->value === $other->value;
    }

    public function __toString(): string
    {
        return $this->value;
    }
}
