<?php
declare(strict_types=1);

namespace FutLendas\Domain\Enums;

enum MembershipStatus: string
{
    case ATIVO = 'ATIVO';
    case PENDENTE_APROVACAO = 'PENDENTE_APROVACAO';
    case INATIVO = 'INATIVO';
    case EXPULSO = 'EXPULSO';
}
