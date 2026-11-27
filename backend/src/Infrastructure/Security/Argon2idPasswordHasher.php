<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Security;

class Argon2idPasswordHasher
{
    private array $options;
    private string $algorithm;

    public function __construct(array $options = [])
    {
        if (defined('PASSWORD_ARGON2ID')) {
            $this->algorithm = PASSWORD_ARGON2ID;
            $this->options = array_merge([
                'memory_cost' => 65536, // 64 MB
                'time_cost'   => 4,     // 4 iterações
                'threads'     => 1,
            ], $options);
        } else {
            $this->algorithm = PASSWORD_BCRYPT;
            $this->options = ['cost' => 12];
        }
    }

    public function hash(string $plainPassword): string
    {
        return password_hash($plainPassword, $this->algorithm, $this->options);
    }

    public function verify(string $plainPassword, string $hash): bool
    {
        return password_verify($plainPassword, $hash);
    }

    public function needsRehash(string $hash): bool
    {
        return password_needs_rehash($hash, $this->algorithm, $this->options);
    }

    /**
     * Executa um hash e verificação dummy para manter o tempo constante
     * mesmo quando o e-mail não existe no banco, impedindo enumeração por timing attacks.
     */
    public function dummyVerify(): void
    {
        $dummyHash = '$argon2id$v=19$m=65536,t=4,p=1$ZHVtbXlzYWx0MTIzNDU2Nw$dummyhashdummyhashdummyhashdummyhash';
        password_verify('invalid_dummy_password', $dummyHash);
    }
}
