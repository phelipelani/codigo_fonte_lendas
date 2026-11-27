<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Requests;

use FutLendas\Application\DTOs\RegisterInputDTO;
use FutLendas\Domain\Exceptions\ValidationException;

class RegisterRequest
{
    public static function fromJson(array $body): RegisterInputDTO
    {
        $errors = [];

        $name = trim($body['name'] ?? '');
        if ($name === '') {
            $errors['name'] = 'O nome completo é obrigatório.';
        } elseif (strlen($name) < 3) {
            $errors['name'] = 'O nome deve ter pelo menos 3 caracteres.';
        }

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
            throw new ValidationException('Dados de cadastro inválidos.', $errors);
        }

        return new RegisterInputDTO(
            name: $name,
            email: $email,
            password: $password,
            phone: isset($body['phone']) ? trim((string)$body['phone']) : null
        );
    }
}
