<?php
declare(strict_types=1);

namespace FutLendas\Presentation\Controllers;

use FutLendas\Application\UseCases\GetMeUseCase;
use FutLendas\Application\UseCases\LoginUseCase;
use FutLendas\Application\UseCases\LogoutUseCase;
use FutLendas\Application\UseCases\RefreshTokenUseCase;
use FutLendas\Application\UseCases\RegisterUseCase;
use FutLendas\Domain\Exceptions\DomainException;
use FutLendas\Domain\Exceptions\UnauthorizedException;
use FutLendas\Domain\Exceptions\ValidationException;
use FutLendas\Infrastructure\Config;
use FutLendas\Presentation\Middleware\AuthMiddleware;
use FutLendas\Presentation\Requests\LoginRequest;
use FutLendas\Presentation\Requests\RegisterRequest;
use FutLendas\Presentation\Responses\ApiResponse;
use Throwable;

class AuthController
{
    public function __construct(
        private RegisterUseCase $registerUseCase,
        private LoginUseCase $loginUseCase,
        private RefreshTokenUseCase $refreshTokenUseCase,
        private LogoutUseCase $logoutUseCase,
        private GetMeUseCase $getMeUseCase,
        private AuthMiddleware $authMiddleware
    ) {}

    public function register(): void
    {
        try {
            $body = $this->getJsonBody();
            $dto = RegisterRequest::fromJson($body);

            $result = $this->registerUseCase->execute($dto);

            $this->setRefreshCookie($result['tokens']->refreshToken, $result['tokens']->refreshExpiresIn);

            ApiResponse::success([
                'user' => $result['user'],
                'accessToken' => $result['tokens']->accessToken,
                'expiresIn' => $result['tokens']->expiresIn,
            ], 201);
        } catch (ValidationException $e) {
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), 422, $e->getErrors());
        } catch (DomainException $e) {
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), $e->getCode());
        } catch (Throwable $e) {
            $this->handleUnexpectedError($e);
        }
    }

    public function login(): void
    {
        try {
            $body = $this->getJsonBody();
            $ip = $this->getClientIp();
            $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? 'Unknown';

            $dto = LoginRequest::fromJson($body, $ip, $userAgent);
            $result = $this->loginUseCase->execute($dto);

            $this->setRefreshCookie($result['tokens']->refreshToken, $result['tokens']->refreshExpiresIn);

            ApiResponse::success([
                'user' => $result['user'],
                'accessToken' => $result['tokens']->accessToken,
                'expiresIn' => $result['tokens']->expiresIn,
            ], 200);
        } catch (ValidationException $e) {
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), 422, $e->getErrors());
        } catch (DomainException $e) {
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), $e->getCode());
        } catch (Throwable $e) {
            $this->handleUnexpectedError($e);
        }
    }

    public function refresh(): void
    {
        try {
            $refreshToken = $_COOKIE['refreshToken'] ?? null;
            if ($refreshToken === null || trim($refreshToken) === '') {
                throw new UnauthorizedException('Refresh token ausente no cookie.');
            }

            $ip = $this->getClientIp();
            $userAgent = $_SERVER['HTTP_USER_AGENT'] ?? 'Unknown';

            $tokens = $this->refreshTokenUseCase->execute($refreshToken, $ip, $userAgent);

            $this->setRefreshCookie($tokens->refreshToken, $tokens->refreshExpiresIn);

            ApiResponse::success([
                'accessToken' => $tokens->accessToken,
                'expiresIn' => $tokens->expiresIn,
            ], 200);
        } catch (DomainException $e) {
            $this->clearRefreshCookie();
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), $e->getCode());
        } catch (Throwable $e) {
            $this->clearRefreshCookie();
            $this->handleUnexpectedError($e);
        }
    }

    public function logout(): void
    {
        try {
            $refreshToken = $_COOKIE['refreshToken'] ?? null;
            $authHeader = $_SERVER['HTTP_AUTHORIZATION'] ?? $_SERVER['REDIRECT_HTTP_AUTHORIZATION'] ?? '';
            $accessToken = preg_match('/Bearer\s+(.*)$/i', $authHeader, $matches) ? trim($matches[1]) : null;

            $this->logoutUseCase->execute($accessToken, $refreshToken);
            $this->clearRefreshCookie();

            ApiResponse::success(['message' => 'Sessão encerrada com sucesso.'], 200);
        } catch (Throwable $e) {
            $this->clearRefreshCookie();
            $this->handleUnexpectedError($e);
        }
    }

    public function me(): void
    {
        try {
            $userId = $this->authMiddleware->handle();
            $profile = $this->getMeUseCase->execute($userId);

            ApiResponse::success($profile->toArray(), 200);
        } catch (DomainException $e) {
            ApiResponse::error($e->getMessage(), $e->getErrorCode(), $e->getCode());
        } catch (Throwable $e) {
            $this->handleUnexpectedError($e);
        }
    }

    private function getJsonBody(): array
    {
        $input = file_get_contents('php://input');
        if ($input === false || trim($input) === '') {
            return [];
        }

        $decoded = json_decode($input, true);
        if (!is_array($decoded)) {
            throw new ValidationException('Payload JSON inválido ou malformado.');
        }

        return $decoded;
    }

    private function setRefreshCookie(string $token, int $expiresInSeconds): void
    {
        $isSecure = (bool) Config::get('COOKIE_SECURE', false);
        $sameSite = (string) Config::get('COOKIE_SAMESITE', 'Strict');

        setcookie('refreshToken', $token, [
            'expires'  => time() + $expiresInSeconds,
            'path'     => '/api/v1/auth',
            'domain'   => '',
            'secure'   => $isSecure,
            'httponly' => true,
            'samesite' => $sameSite,
        ]);
    }

    private function clearRefreshCookie(): void
    {
        setcookie('refreshToken', '', [
            'expires'  => time() - 3600,
            'path'     => '/api/v1/auth',
            'domain'   => '',
            'secure'   => false,
            'httponly' => true,
            'samesite' => 'Strict',
        ]);
    }

    private function getClientIp(): string
    {
        return $_SERVER['REMOTE_ADDR'] ?? '127.0.0.1';
    }

    private function handleUnexpectedError(Throwable $e): void
    {
        $isDebug = (bool) Config::get('APP_DEBUG', false);
        $message = $isDebug ? $e->getMessage() : 'Ocorreu um erro interno no servidor.';
        $details = $isDebug ? ['file' => $e->getFile(), 'line' => $e->getLine()] : null;

        ApiResponse::error($message, 'INTERNAL_SERVER_ERROR', 500, $details);
    }
}
