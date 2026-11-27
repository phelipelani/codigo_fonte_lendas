<?php
declare(strict_types=1);

namespace FutLendas\Infrastructure\Security;

class RateLimiter
{
    private static array $memoryStore = [];
    private string $storageDir;

    public function __construct(?string $storageDir = null)
    {
        $this->storageDir = $storageDir ?? sys_get_temp_dir() . '/futlendas_ratelimit';
        if (!is_dir($this->storageDir)) {
            @mkdir($this->storageDir, 0777, true);
        }
    }

    public function isTooManyAttempts(string $key, int $maxAttempts = 5, int $decaySeconds = 900): bool
    {
        $attempts = $this->getAttempts($key, $decaySeconds);
        return $attempts >= $maxAttempts;
    }

    public function hit(string $key, int $decaySeconds = 900): int
    {
        $file = $this->getFilePath($key);
        $now = time();
        $data = $this->readData($file);

        if ($data === null || $now > $data['expiresAt']) {
            $data = [
                'attempts' => 1,
                'expiresAt' => $now + $decaySeconds,
            ];
        } else {
            $data['attempts']++;
        }

        $this->writeData($file, $data);
        self::$memoryStore[$key] = $data;

        return $data['attempts'];
    }

    public function reset(string $key): void
    {
        $file = $this->getFilePath($key);
        if (file_exists($file)) {
            @unlink($file);
        }
        unset(self::$memoryStore[$key]);
    }

    public function remainingSeconds(string $key): int
    {
        $file = $this->getFilePath($key);
        $data = $this->readData($file);

        if ($data === null) {
            return 0;
        }

        $remaining = $data['expiresAt'] - time();
        return max(0, $remaining);
    }

    private function getAttempts(string $key, int $decaySeconds): int
    {
        if (isset(self::$memoryStore[$key])) {
            $mem = self::$memoryStore[$key];
            if (time() <= $mem['expiresAt']) {
                return $mem['attempts'];
            }
            unset(self::$memoryStore[$key]);
        }

        $file = $this->getFilePath($key);
        $data = $this->readData($file);

        if ($data === null || time() > $data['expiresAt']) {
            return 0;
        }

        return $data['attempts'];
    }

    private function getFilePath(string $key): string
    {
        $safeKey = hash('sha256', $key);
        return $this->storageDir . '/' . $safeKey . '.json';
    }

    private function readData(string $file): ?array
    {
        if (!file_exists($file)) {
            return null;
        }

        $content = @file_get_contents($file);
        if ($content === false) {
            return null;
        }

        $data = json_decode($content, true);
        return is_array($data) ? $data : null;
    }

    private function writeData(string $file, array $data): void
    {
        @file_put_contents($file, json_encode($data), LOCK_EX);
    }
}
