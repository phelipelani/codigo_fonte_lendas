<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Requests;

use FutLendas\Application\DTOs\LoginInputDTO;
use FutLendas\Domain\Exceptions\ValidationException;

class LoginRequest
{
    public static function fromJson(array $body, string $ipAddress, string $userAgent): LoginInputDTO
    {
        $errors = [];

        $email = strtolower(trim($body['email'] ?? ''));
        if ($email === '') {
            $errors['email'] = 'O e-mail é obrigatório.';
        } elseif (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
            $errors['email'] = 'Informe um endereço de e-mail válido.';
        }

        $password = (string) ($body['password'] ?? '');
        if ($password === '') {
            $errors['password'] = 'A senha é obrigatória.';
        } elseif (strlen($password) < 6) {
            $errors['password'] = 'A senha deve possuir pelo menos 6 caracteres.';
        }

        if (!empty($errors)) {
            throw new ValidationException('Dados de login inválidos.', $errors);
        }

        return new LoginInputDTO(
            email: $email,
            password: $password,
            ipAddress: $ipAddress,
            userAgent: $userAgent,
            rememberMe: (bool) ($body['rememberMe'] ?? false)
        );
    }
}
