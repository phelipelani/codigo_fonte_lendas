<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

class InvalidCredentialsException extends DomainException
{
    public function __construct(string $message = 'E-mail ou senha incorretos.', string $errorCode = 'AUTH_INVALID_CREDENTIALS', int $code = 401)
    {
        parent::__construct($message, $errorCode, $code);
    }
}
