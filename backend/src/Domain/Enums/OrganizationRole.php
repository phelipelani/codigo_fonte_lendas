<?php
declare(strict_types=1);

namespace FutLendas\Domain\Enums;

enum OrganizationRole: string
{
    case ORGANIZADOR_PRINCIPAL = 'ORGANIZADOR_PRINCIPAL';
    case ORGANIZADOR_AUXILIAR = 'ORGANIZADOR_AUXILIAR';
    case GESTOR_QUADRA = 'GESTOR_QUADRA';
    case MENSALISTA = 'MENSALISTA';
    case AVULSO = 'AVULSO';
    case CONVIDADO = 'CONVIDADO';
}
