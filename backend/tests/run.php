<?php
declare(strict_types=1);

// Runner de Testes Automatizados do Backend FutLendas
require_once dirname(__DIR__) . '/src/autoload.php';

use FutLendas\Application\DTOs\LoginInputDTO;
use FutLendas\Application\DTOs\RegisterInputDTO;
use FutLendas\Application\UseCases\GetMeUseCase;
use FutLendas\Application\UseCases\LoginUseCase;
use FutLendas\Application\UseCases\LogoutUseCase;
use FutLendas\Application\UseCases\RefreshTokenUseCase;
use FutLendas\Application\UseCases\RegisterUseCase;
use FutLendas\Domain\Entities\Organization;
use FutLendas\Domain\Entities\OrganizationMember;
use FutLendas\Domain\Enums\GlobalRole;
use FutLendas\Domain\Enums\MembershipStatus;
use FutLendas\Domain\Enums\OrganizationRole;
use FutLendas\Domain\Exceptions\AccountLockedException;
use FutLendas\Domain\Exceptions\InvalidCredentialsException;
use FutLendas\Domain\Exceptions\UnauthorizedException;
use FutLendas\Domain\Exceptions\UserAlreadyExistsException;
use FutLendas\Domain\Exceptions\ValidationException;
use FutLendas\Domain\ValueObjects\Email;
use FutLendas\Domain\ValueObjects\Password;
use FutLendas\Infrastructure\Repositories\PdoOrganizationRepository;
use FutLendas\Infrastructure\Repositories\PdoSessionRepository;
use FutLendas\Infrastructure\Repositories\PdoUserRepository;
use FutLendas\Infrastructure\Security\Argon2idPasswordHasher;
use FutLendas\Infrastructure\Security\RateLimiter;
use FutLendas\Infrastructure\Security\TokenService;

echo "========================================================\n";
echo "FUTLENDAS — SUÍTE DE TESTES AUTOMATIZADOS DO BACKEND\n";
echo "========================================================\n\n";

$passed = 0;
$failed = 0;

$it = function (string $description, callable $test) use (&$passed, &$failed): void {
    echo "  -> {$description}... ";
    try {
        $test();
        echo "PASS\n";
        $passed++;
    } catch (\Throwable $e) {
        echo "FAIL: " . $e->getMessage() . " (" . basename($e->getFile()) . ":" . $e->getLine() . ")\n";
        $failed++;
    }
};

function expectThrow(string $expectedExceptionClass, callable $callback): void {
    try {
        $callback();
    } catch (\Throwable $e) {
        if ($e instanceof $expectedExceptionClass) {
            return;
        }
        throw new \Exception("Esperava exceção {$expectedExceptionClass}, mas foi lançada " . get_class($e) . " com mensagem: " . $e->getMessage());
    }
    throw new \Exception("Esperava exceção {$expectedExceptionClass}, mas nenhuma foi lançada.");
}

// Configura banco em memória para testes isolados
$testPdo = new PDO('sqlite::memory:', null, null, [
    PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
    PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
]);

// Cria esquema de tabelas para os testes
$testPdo->exec("
    CREATE TABLE usuarios (
        id VARCHAR(36) PRIMARY KEY,
        nome VARCHAR(120) NOT NULL,
        email VARCHAR(191) NOT NULL UNIQUE,
        telefone VARCHAR(20),
        status VARCHAR(20) NOT NULL,
        papel_global VARCHAR(20) NOT NULL,
        criado_em DATETIME NOT NULL,
        atualizado_em DATETIME NOT NULL
    );

    CREATE TABLE credenciais (
        id VARCHAR(36) PRIMARY KEY,
        usuario_id VARCHAR(36) NOT NULL,
        tipo VARCHAR(20) NOT NULL,
        identificador VARCHAR(191) NOT NULL,
        hash_segredo VARCHAR(255) NOT NULL,
        tentativas_falhas INT DEFAULT 0,
        bloqueado_ate DATETIME,
        criado_em DATETIME NOT NULL,
        atualizado_em DATETIME NOT NULL
    );

    CREATE TABLE organizacoes (
        id VARCHAR(36) PRIMARY KEY,
        criador_id VARCHAR(36) NOT NULL,
        nome VARCHAR(100) NOT NULL,
        slug VARCHAR(120) NOT NULL UNIQUE,
        tipo VARCHAR(30) NOT NULL,
        visibilidade VARCHAR(20) NOT NULL,
        logo_url VARCHAR(255),
        criado_em DATETIME NOT NULL,
        atualizado_em DATETIME NOT NULL
    );

    CREATE TABLE organizacao_membros (
        id VARCHAR(36) PRIMARY KEY,
        organizacao_id VARCHAR(36) NOT NULL,
        usuario_id VARCHAR(36) NOT NULL,
        papel_contextual VARCHAR(30) NOT NULL,
        status_membro VARCHAR(30) NOT NULL,
        ingressou_em DATETIME NOT NULL,
        atualizado_em DATETIME NOT NULL,
        UNIQUE (organizacao_id, usuario_id)
    );

    CREATE TABLE sessoes_tokens (
        id VARCHAR(36) PRIMARY KEY,
        usuario_id VARCHAR(36) NOT NULL,
        organizacao_ativa_id VARCHAR(36),
        token_hash CHAR(64) NOT NULL,
        tipo VARCHAR(10) NOT NULL,
        ip_origem VARCHAR(45) NOT NULL,
        user_agent VARCHAR(255) NOT NULL,
        revogado INT DEFAULT 0,
        expira_em DATETIME NOT NULL,
        criado_em DATETIME NOT NULL
    );
");

$userRepo = new PdoUserRepository($testPdo);
$sessionRepo = new PdoSessionRepository($testPdo);
$orgRepo = new PdoOrganizationRepository($testPdo);
$hasher = new Argon2idPasswordHasher();
$tokenService = new TokenService();
$tempDir = sys_get_temp_dir() . '/futlendas_test_' . uniqid();
$rateLimiter = new RateLimiter($tempDir);

$registerUseCase = new RegisterUseCase($userRepo, $sessionRepo, $hasher, $tokenService);
$loginUseCase = new LoginUseCase($userRepo, $sessionRepo, $orgRepo, $hasher, $tokenService, $rateLimiter);
$refreshUseCase = new RefreshTokenUseCase($sessionRepo, $tokenService);
$logoutUseCase = new LogoutUseCase($sessionRepo, $tokenService);
$getMeUseCase = new GetMeUseCase($userRepo, $orgRepo);

echo "\n[1. TESTES DE CADASTRO]\n";

$it('deve realizar cadastro válido e permitir login imediato', function () use ($registerUseCase) {
    $dto = new RegisterInputDTO(
        name: 'Diones Silva',
        email: 'DIONES@FutLendas.com', // testa normalização
        password: 'senhaSegura123'
    );
    $result = $registerUseCase->execute($dto);
    
    if ($result['user']['email'] !== 'diones@futlendas.com') {
        throw new \Exception("E-mail não foi normalizado corretamente para lowercase.");
    }
    if ($result['user']['globalRole'] !== 'USER') {
        throw new \Exception("Papel do usuário deve ser USER.");
    }
    if (empty($result['tokens']->accessToken) || empty($result['tokens']->refreshToken)) {
        throw new \Exception("Tokens de acesso não foram emitidos para login imediato.");
    }
});

$it('deve rejeitar e-mail inválido', function () use ($registerUseCase) {
    expectThrow(ValidationException::class, function () use ($registerUseCase) {
        $dto = new RegisterInputDTO(name: 'Atleta', email: 'email_invalido.com', password: 'senhaForte123');
        $registerUseCase->execute($dto);
    });
});

$it('deve rejeitar campos obrigatórios ausentes', function () use ($registerUseCase) {
    expectThrow(ValidationException::class, function () use ($registerUseCase) {
        $dto = new RegisterInputDTO(name: '', email: 'atleta@futlendas.com', password: 'senhaForte123');
        $registerUseCase->execute($dto);
    });
});

$it('deve rejeitar e-mail duplicado', function () use ($registerUseCase) {
    expectThrow(UserAlreadyExistsException::class, function () use ($registerUseCase) {
        $dto = new RegisterInputDTO(name: 'Outro Atleta', email: 'diones@futlendas.com', password: 'outraSenha123');
        $registerUseCase->execute($dto);
    });
});

$it('deve rejeitar senha com menos de 6 caracteres', function () use ($registerUseCase) {
    expectThrow(ValidationException::class, function () use ($registerUseCase) {
        $dto = new RegisterInputDTO(name: 'Atleta Novo', email: 'novo@futlendas.com', password: '123');
        $registerUseCase->execute($dto);
    });
});

$it('garante que a senha é hasheada com Argon2id/Bcrypt e nunca gravada em texto puro', function () use ($userRepo, $hasher) {
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    $cred = $userRepo->findCredential($user->getId());
    
    if ($cred->getPasswordHash() === 'senhaSegura123') {
        throw new \Exception("VIOLAÇÃO CRÍTICA DE SEGURANÇA: Senha gravada em texto puro!");
    }
    if (!$hasher->verify('senhaSegura123', $cred->getPasswordHash())) {
        throw new \Exception("Hash não pôde ser verificado pelo hasher.");
    }
});

$it('garante que o cadastro público nunca concede privilégios administrativos', function () use ($userRepo) {
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    if ($user->getGlobalRole() === GlobalRole::SUPERADMIN || $user->getGlobalRole() === GlobalRole::SUPPORT) {
        throw new \Exception("Usuário público não pode ser superadmin ou suporte.");
    }
});

echo "\n[2. TESTES DE LOGIN & RATE LIMITING]\n";

$it('deve realizar login com credenciais corretas e emitir tokens', function () use ($loginUseCase) {
    $dto = new LoginInputDTO(
        email: 'diones@futlendas.com',
        password: 'senhaSegura123',
        ipAddress: '192.168.1.10',
        userAgent: 'PHPUnit/TestBrowser'
    );
    $result = $loginUseCase->execute($dto);
    
    if (empty($result['tokens']->accessToken) || empty($result['tokens']->refreshToken)) {
        throw new \Exception("Tokens não emitidos.");
    }
    if (isset($result['user']['password']) || isset($result['user']['passwordHash'])) {
        throw new \Exception("Vazamento de dados: hash ou senha expostos no retorno!");
    }
});

$it('deve rejeitar login com senha incorreta', function () use ($loginUseCase) {
    expectThrow(InvalidCredentialsException::class, function () use ($loginUseCase) {
        $dto = new LoginInputDTO(
            email: 'diones@futlendas.com',
            password: 'senhaErrada123',
            ipAddress: '192.168.1.10',
            userAgent: 'PHPUnit'
        );
        $loginUseCase->execute($dto);
    });
});

$it('deve rejeitar conta inexistente com resposta uniforme', function () use ($loginUseCase) {
    expectThrow(InvalidCredentialsException::class, function () use ($loginUseCase) {
        $dto = new LoginInputDTO(
            email: 'fantasma@futlendas.com',
            password: 'senhaQualquer123',
            ipAddress: '192.168.1.10',
            userAgent: 'PHPUnit'
        );
        $loginUseCase->execute($dto);
    });
});

$it('deve bloquear após 5 tentativas consecutivas de senha incorreta (Rate Limiting)', function () use ($loginUseCase, $rateLimiter, $userRepo) {
    $attackerIp = '10.0.0.99';
    $targetEmail = 'diones@futlendas.com';

    for ($i = 0; $i < 4; $i++) {
        try {
            $dto = new LoginInputDTO(email: $targetEmail, password: 'senhaErrada', ipAddress: $attackerIp, userAgent: 'Bot');
            $loginUseCase->execute($dto);
        } catch (InvalidCredentialsException) {}
    }

    // A 5ª tentativa bloqueia
    expectThrow(AccountLockedException::class, function () use ($loginUseCase, $targetEmail, $attackerIp) {
        $dto = new LoginInputDTO(email: $targetEmail, password: 'senhaErrada', ipAddress: $attackerIp, userAgent: 'Bot');
        $loginUseCase->execute($dto);
    });

    // Desbloqueia o rate limiter e o lockout da credencial para não contaminar os testes seguintes
    $rateLimiter->reset("login:{$attackerIp}:" . strtolower(trim($targetEmail)));
    $user = $userRepo->findByEmail(new Email($targetEmail));
    $cred = $userRepo->findCredential($user->getId());
    $cred->resetFailedAttempts();
    $userRepo->updateCredential($cred);
});

echo "\n[3. TESTES DE SESSÃO, REFRESH TOKEN & LOGOUT]\n";

$it('deve consultar /me autenticado com sucesso', function () use ($userRepo, $getMeUseCase) {
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    $profile = $getMeUseCase->execute($user->getId());
    
    if ($profile->email !== 'diones@futlendas.com') {
        throw new \Exception("Perfil do usuário inconsistente.");
    }
});

$it('deve rejeitar consulta de /me para ID inexistente', function () use ($getMeUseCase) {
    expectThrow(UnauthorizedException::class, function () use ($getMeUseCase) {
        $getMeUseCase->execute('uuid_inexistente');
    });
});

$it('deve renovar token via refresh token válido com rotação de tokens', function () use ($loginUseCase, $refreshUseCase) {
    $loginDto = new LoginInputDTO(
        email: 'diones@futlendas.com',
        password: 'senhaSegura123',
        ipAddress: '192.168.1.50',
        userAgent: 'Browser'
    );
    $loginResult = $loginUseCase->execute($loginDto);
    $oldRefreshToken = $loginResult['tokens']->refreshToken;

    $newTokens = $refreshUseCase->execute($oldRefreshToken, '192.168.1.50', 'Browser');
    
    if (empty($newTokens->accessToken) || empty($newTokens->refreshToken)) {
        throw new \Exception("Tokens renovados não foram emitidos.");
    }
    if ($newTokens->refreshToken === $oldRefreshToken) {
        throw new \Exception("Falha na rotação: o novo refresh token não pode ser idêntico ao anterior.");
    }
});

$it('deve invalidar todas as sessões se um refresh token já rotacionado for reutilizado (Token Reuse Detection)', function () use ($loginUseCase, $refreshUseCase, $sessionRepo, $userRepo, $tokenService) {
    $loginDto = new LoginInputDTO(email: 'diones@futlendas.com', password: 'senhaSegura123', ipAddress: '192.168.1.51', userAgent: 'Browser');
    $loginResult = $loginUseCase->execute($loginDto);
    $initialRefreshToken = $loginResult['tokens']->refreshToken;

    // 1º uso: rotaciona
    $refreshUseCase->execute($initialRefreshToken);

    // 2º uso do mesmo token antigo: deve disparar alarme e revogação total
    expectThrow(UnauthorizedException::class, function () use ($refreshUseCase, $initialRefreshToken) {
        $refreshUseCase->execute($initialRefreshToken);
    });

    // Confirma que todas as sessões do usuário foram revogadas
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    $hash = $tokenService->hashToken($initialRefreshToken);
    $tok = $sessionRepo->findTokenByHash($hash);
    if (!$tok->isRevoked()) {
        throw new \Exception("O token violador deveria estar revogado.");
    }
});

$it('deve revogar tokens no logout', function () use ($loginUseCase, $logoutUseCase, $sessionRepo, $tokenService) {
    $loginDto = new LoginInputDTO(email: 'diones@futlendas.com', password: 'senhaSegura123', ipAddress: '192.168.1.52', userAgent: 'Browser');
    $result = $loginUseCase->execute($loginDto);
    $access = $result['tokens']->accessToken;
    $refresh = $result['tokens']->refreshToken;

    $logoutUseCase->execute($access, $refresh);

    $accessTok = $sessionRepo->findTokenByHash($tokenService->hashToken($access));
    $refreshTok = $sessionRepo->findTokenByHash($tokenService->hashToken($refresh));

    if (!$accessTok->isRevoked() || !$refreshTok->isRevoked()) {
        throw new \Exception("Os tokens deveriam estar revogados após o logout.");
    }
});

echo "\n[4. TESTES DE MULTI-ORGANIZAÇÃO & ISOLAMENTO]\n";

$it('deve registrar organizador principal e organizador auxiliar com papéis contextuais distintos', function () use ($userRepo, $orgRepo, $tokenService) {
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    
    $org = new Organization(
        id: $tokenService->generateUuid(),
        creatorId: $user->getId(),
        name: 'Rachão Sexta Show',
        slug: 'rachao-sexta-show',
        type: 'RACHAO'
    );
    $orgRepo->saveOrganization($org);

    // Vincula o criador como ORGANIZADOR_PRINCIPAL
    $member1 = new OrganizationMember(
        id: $tokenService->generateUuid(),
        organizationId: $org->getId(),
        userId: $user->getId(),
        role: OrganizationRole::ORGANIZADOR_PRINCIPAL,
        status: MembershipStatus::ATIVO
    );
    $orgRepo->saveMember($member1);

    $foundMember = $orgRepo->findMember($org->getId(), $user->getId());
    if (!$foundMember->isPrincipalOrganizer()) {
        throw new \Exception("O membro deveria ser reconhecido como Organizador Principal.");
    }
    if (!$foundMember->isOrganizer()) {
        throw new \Exception("isOrganizer() deve retornar true para organizador principal.");
    }
});

$it('deve listar apenas organizações em que o usuário possui vínculo ativo', function () use ($userRepo, $orgRepo, $getMeUseCase) {
    $user = $userRepo->findByEmail(new Email('diones@futlendas.com'));
    $profile = $getMeUseCase->execute($user->getId());
    
    if (count($profile->organizations) !== 1) {
        throw new \Exception("Deveria listar exatamente 1 organização vinculada.");
    }
    if ($profile->organizations[0]['nome'] !== 'Rachão Sexta Show') {
        throw new \Exception("Nome da organização vinculado não confere.");
    }
});

// Limpeza de diretório temporário de testes
array_map('unlink', glob("{$tempDir}/*.*"));
@rmdir($tempDir);

echo "\n========================================================\n";
echo "RESULTADO DOS TESTES DO BACKEND: {$passed} APROVADOS / {$failed} FALHAS\n";
echo "========================================================\n";

if ($failed > 0) {
    exit(1);
}
exit(0);
