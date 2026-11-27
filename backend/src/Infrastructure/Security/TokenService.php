<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Security;

class TokenService
{
    public function generateToken(): string
    {
        return bin2hex(random_bytes(32)); // 64 caracteres hexadecimais (256 bits de entropia)
    }

    public function hashToken(string $token): string
    {
        return hash('sha256', $token);
    }

    public function generateUuid(): string
    {
        $data = random_bytes(16);
        $data[6] = chr(ord($data[6]) & 0x0f | 0x40); // UUID versão 4
        $data[8] = chr(ord($data[8]) & 0x3f | 0x80); // RFC 4122 variante
        return vsprintf('%s%s-%s-%s-%s-%s%s%s', str_split(bin2hex($data), 4));
    }
}
