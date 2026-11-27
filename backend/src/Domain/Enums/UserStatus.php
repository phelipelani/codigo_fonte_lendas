<?php
declare(strict_types=1);

namespace FutLendas\Domain\Enums;

enum UserStatus: string
{
    case ATIVO = 'ATIVO';
    case PENDENTE = 'PENDENTE';
    case SUSPENSO = 'SUSPENSO';
}
