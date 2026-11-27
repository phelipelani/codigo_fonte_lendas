<?php
declare(strict_types=1);

namespace FutLendas\Domain\Exceptions;

class AccountLockedException extends DomainException
{
    private int $secondsRemaining;

    public function __construct(string $message = 'Muitas tentativas incorretas. Tente novamente mais tarde.', int $secondsRemaining = 900, string $errorCode = 'AUTH_RATE_LIMIT_EXCEEDED', int $code = 429)
    {
        $this->secondsRemaining = $secondsRemaining;
        parent::__construct($message, $errorCode, $code);
    }

    public function getSecondsRemaining(): int
    {
        return $this->secondsRemaining;
    }
}
