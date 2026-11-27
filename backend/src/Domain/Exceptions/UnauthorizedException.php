<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

class UnauthorizedException extends DomainException
{
    public function __construct(string $message = 'Acesso não autorizado.', string $errorCode = 'UNAUTHORIZED', int $code = 401)
    {
        parent::__construct($message, $errorCode, $code);
    }
}
