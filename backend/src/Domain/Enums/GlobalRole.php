<?php
declare(strict_types=1);

namespace FutLendas\Domain\Enums;

enum GlobalRole: string
{
    case SUPERADMIN = 'SUPERADMIN';
    case SUPPORT = 'SUPPORT';
    case USER = 'USER';
}
