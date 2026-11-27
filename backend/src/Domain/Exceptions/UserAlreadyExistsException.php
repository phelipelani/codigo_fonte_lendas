<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

class UserAlreadyExistsException extends DomainException
{
    public function __construct(string $message = 'Já existe um cadastro com este e-mail.', string $errorCode = 'USER_ALREADY_EXISTS', int $code = 409)
    {
        parent::__construct($message, $errorCode, $code);
    }
}
