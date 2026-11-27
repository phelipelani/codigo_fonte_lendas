<?php
declare(strict_types=1);

namespace FutLendas\Domain\Enums;

enum CredentialType: string
{
    case PASSWORD = 'PASSWORD';
    case GOOGLE_OAUTH = 'GOOGLE_OAUTH';
}
