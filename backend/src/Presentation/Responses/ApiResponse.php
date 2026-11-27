<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Responses;

class ApiResponse
{
    public static function json(int $statusCode, bool $success, mixed $data = null, ?array $error = null): void
    {
        http_response_code($statusCode);
        header('Content-Type: application/json; charset=utf-8');

        $response = [
            'success' => $success,
            'data' => $data,
            'error' => $error,
        ];

        echo json_encode($response, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
        exit;
    }

    public static function success(mixed $data = null, int $statusCode = 200): void
    {
        self::json($statusCode, true, $data, null);
    }

    public static function error(string $message, string $code = 'ERROR', int $statusCode = 400, mixed $details = null): void
    {
        $errorPayload = [
            'code' => $code,
            'message' => $message,
        ];

        if ($details !== null) {
            $errorPayload['details'] = $details;
        }

        self::json($statusCode, false, null, $errorPayload);
    }
}
