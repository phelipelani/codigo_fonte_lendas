<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

class ValidationException extends DomainException
{
    private array $errors;

    public function __construct(string $message, array $errors = [], string $errorCode = 'VALIDATION_FAILED', int $code = 422)
    {
        $this->errors = $errors;
        parent::__construct($message, $errorCode, $code);
    }

    public function getErrors(): array
    {
        return $this->errors;
    }
}
