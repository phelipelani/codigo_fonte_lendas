<?php
declare(strict_types=1);

namespace FutLendas\Domain\ValueObjects;

use FutLendas\Domain\Exceptions\ValidationException;

final readonly class Password
{
    private string $value;

    public function __construct(string $rawPassword)
    {
        if (trim($rawPassword) === '') {
            throw new ValidationException('A senha é obrigatória.', ['password' => 'A senha não pode estar em branco.']);
        }

        if (strlen($rawPassword) < 6) {
            throw new ValidationException('A senha deve conter no mínimo 6 caracteres.', ['password' => 'A senha deve possuir pelo menos 6 caracteres.']);
        }

        if (strlen($rawPassword) > 255) {
            throw new ValidationException('A senha excede o tamanho máximo permitido.', ['password' => 'Senha muito longa.']);
        }

        $this->value = $rawPassword;
    }

    public function getValue(): string
    {
        return $this->value;
    }
}
