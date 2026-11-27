<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

use Exception;

class DomainException extends Exception
{
    protected string $errorCode;

    public function __construct(string $message, string $errorCode = 'DOMAIN_ERROR', int $code = 400, ?Exception $previous = null)
    {
        $this->errorCode = $errorCode;
        parent::__construct($message, $code, $previous);
    }

    public function getErrorCode(): string
    {
        return $this->errorCode;
    }
}
