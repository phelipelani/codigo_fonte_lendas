<?php
/**
 * Suite de Testes — Hardening Pre-Deploy (OAuth Google State CSRF, OTP Sanitization, Rate Limit Admin)
 * Execucao: php apihostinguer/tests/pre_deploy_hardening_test.php
 *
 * Roda localmente sem enviar OTPs reais e limpando todos os dados/arquivos temporarios em finally.
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/utils/RateLimiter.php';
require_once __DIR__ . '/../src/controllers/AuthController.php';
require_once __DIR__ . '/../src/services/VinculacaoJogadorService.php';
require_once __DIR__ . '/../src/controllers/VinculacaoController.php';
require_once __DIR__ . '/../src/controllers/JogadorController.php';

$db = Database::getInstance();
$svc = new VinculacaoJogadorService($db);

$passed = 0;
$failed = 0;

$createdUserIds = [];
$createdPlayerIds = [];
$rlCleanupFiles = [];

function assertTrue(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "  [OK] {$label}\n";
    } else {
        $failed++;
        echo "  [FAIL] {$label}\n";
    }
}

function assertThrowsHttp(callable $fn, int $expectedCode, string $label): ?HttpError
{
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        echo "  [FAIL] {$label} (esperava HttpError {$expectedCode}, nenhuma excecao lancada)\n";
        return null;
    } catch (HttpError $e) {
        if ($e->getStatusCode() === $expectedCode) {
            $passed++;
            echo "  [OK] {$label} (HTTP {$e->getStatusCode()})\n";
        } else {
            $failed++;
            echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, obteve {$e->getStatusCode()}: {$e->getMessage()})\n";
        }
        return $e;
    }
}

$suffix = bin2hex(random_bytes(4));
$prevJwtSecret = $_ENV['JWT_SECRET'] ?? null;
if (empty($_ENV['JWT_SECRET'])) {
    $_ENV['JWT_SECRET'] = 'test_secret_' . $suffix;
}

try {
    echo "=== FUTLENDAS — TESTES HARDENING PRE-DEPLOY ({$suffix}) ===\n";

    // =========================================================================
    // 1. OAUTH GOOGLE STATE (CSRF + DOMINIO DE COOKIE + TAMPERING)
    // =========================================================================
    $auth = new AuthController($db);
    $now = 1796300000;
    $nonce = bin2hex(random_bytes(16));
    $conviteHex = bin2hex(random_bytes(16));

    // Dominios de cookie cross-subdomain e isolamento
    assertTrue(
        $auth->resolveOAuthCookieDomain('api.futlendas.com.br', 'futlendas.com.br') === '.futlendas.com.br',
        'OAuth Domain: api.futlendas.com.br + futlendas.com.br => .futlendas.com.br'
    );
    assertTrue(
        $auth->resolveOAuthCookieDomain('a.futlendas.com.br', 'b.futlendas.com.br') === '.futlendas.com.br',
        'OAuth Domain: subdominios irmaos compartilham .futlendas.com.br'
    );
    assertTrue(
        $auth->resolveOAuthCookieDomain('localhost:8000', 'localhost:8000') === '',
        'OAuth Domain: localhost permanece host-only'
    );
    assertTrue(
        $auth->resolveOAuthCookieDomain('127.0.0.1:8000', '127.0.0.1:8000') === '',
        'OAuth Domain: IP permanece host-only'
    );
    assertTrue(
        $auth->resolveOAuthCookieDomain('api.futlendas.com.br', 'api.futlendas.com.br') === '',
        'OAuth Domain: mesmo host nao amplia escopo desnecessariamente'
    );
    assertTrue(
        $auth->resolveOAuthCookieDomain('outro.com.br', 'futlendas.com.br') === '',
        'OAuth Domain: nao compartilha sufixo publico .com.br entre dominios distintos'
    );

    // Sucesso via cookie (cenario cross-subdomain producao)
    $validState = $auth->createGoogleOAuthState(
        $nonce,
        'http://localhost:5173',
        $conviteHex,
        true,
        $now,
        600
    );
    $validatedCookie = $auth->validateGoogleOAuthState($validState, $nonce, null, $now + 10);
    assertTrue(
        $validatedCookie['nonce'] === $nonce
        && $validatedCookie['origin'] === 'http://localhost:5173'
        && $validatedCookie['convite'] === $conviteHex
        && $validatedCookie['app'] === true,
        'OAuth State: Sucesso com cookie nonce correspondente e metadados validos'
    );

    // Sucesso via sessao (cenario mesmo host sem cookie explicito)
    $validatedSession = $auth->validateGoogleOAuthState($validState, null, $nonce, $now + 10);
    assertTrue(
        $validatedSession['nonce'] === $nonce && $validatedSession['convite'] === $conviteHex,
        'OAuth State: Sucesso com session nonce correspondente'
    );

    // Origem nao confiavel descartada no state
    $stateUntrustedOrigin = $auth->createGoogleOAuthState($nonce, 'https://evil.attacker.com', null, false, $now, 600);
    $resUntrusted = $auth->validateGoogleOAuthState($stateUntrustedOrigin, $nonce, null, $now + 5);
    assertTrue(
        $resUntrusted['origin'] === null,
        'OAuth State: Origin externa maliciosa e descartada mesmo na criacao'
    );

    // Estado ausente
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState('', $nonce, $nonce, $now),
        400,
        'OAuth State: Rejeita estado ausente/vazio'
    );

    // Estado formato invalido
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState('estado-sem-assinatura', $nonce, $nonce, $now),
        400,
        'OAuth State: Rejeita estado malformado'
    );

    // Estado adulterado (tampering de payload mantendo assinatura original)
    [$rawPayloadB64, $rawSigB64] = explode('.', $validState, 2);
    $tamperedPayload = base64_decode(strtr($rawPayloadB64, '-_', '+/'));
    $tamperedData = json_decode($tamperedPayload, true);
    $tamperedData['origin'] = 'http://127.0.0.1:9999';
    $tamperedPayloadB64 = rtrim(strtr(base64_encode(json_encode($tamperedData)), '+/', '-_'), '=');
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState($tamperedPayloadB64 . '.' . $rawSigB64, $nonce, null, $now + 5),
        400,
        'OAuth State: Rejeita payload adulterado com assinatura invalida'
    );

    // Estado expirado
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState($validState, $nonce, null, $now + 601),
        400,
        'OAuth State: Rejeita estado expirado'
    );

    // Sessao e cookie ausentes (ataque CSRF sem vinculo com navegador)
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState($validState, null, null, $now + 5),
        400,
        'OAuth State: Bloqueia callback sem vinculo de cookie ou sessao (CSRF)'
    );

    // Cookie divergente
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState($validState, str_repeat('a', 32), null, $now + 5),
        400,
        'OAuth State: Rejeita cookie nonce divergente'
    );

    // Sessao divergente
    assertThrowsHttp(
        fn() => $auth->validateGoogleOAuthState($validState, null, str_repeat('b', 32), $now + 5),
        400,
        'OAuth State: Rejeita session nonce divergente'
    );

    // =========================================================================
    // 2. SANITIZACAO DE ERROS OTP (CONTATO E VINCULACAO ASSISTIDA)
    // =========================================================================
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, email_verificado_em, whatsapp, whatsapp_verificado_em, password_hash, role, ativo)
         VALUES (?, ?, ?, NOW(), ?, NOW(), ?, 'admin', 1)",
        [
            "hard_admin_{$suffix}",
            "Admin Hardening",
            "hard_admin_{$suffix}@test.local",
            "5512999980001",
            password_hash('123456', PASSWORD_BCRYPT),
        ]
    );
    $adminId = (int)$db->lastInsertId();
    $createdUserIds[] = $adminId;

    $db->execute(
        "INSERT INTO usuarios (username, nome, email, email_verificado_em, whatsapp, whatsapp_verificado_em, password_hash, role, ativo)
         VALUES (?, ?, ?, NOW(), ?, NOW(), ?, 'user', 1)",
        [
            "hard_user_{$suffix}",
            "Titular Hardening",
            "hard_user_{$suffix}@test.local",
            "5512999980002",
            password_hash('123456', PASSWORD_BCRYPT),
        ]
    );
    $targetUserId = (int)$db->lastInsertId();
    $createdUserIds[] = $targetUserId;

    $db->execute(
        "INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, usuario_id) VALUES (?, 'Meia', 3, 0, NULL)",
        ["Jog Hardening {$suffix}"]
    );
    $jogadorId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $jogadorId;

    $errContato = assertThrowsHttp(
        fn() => $svc->solicitarVerificacaoContato(
            $targetUserId,
            'whatsapp',
            null,
            fn() => ['enviado' => false, 'erro' => 'Evolution API HTTP 500: {"apikey":"segredo_evo","host":"10.0.0.9"}']
        ),
        502,
        'OTP Sanitization: Verificacao de contato retorna HTTP 502 em falha externa'
    );
    if ($errContato) {
        $msg = $errContato->getMessage();
        assertTrue(
            stripos($msg, 'Evolution') === false
            && stripos($msg, '500') === false
            && stripos($msg, 'segredo_evo') === false
            && stripos($msg, '10.0.0.9') === false
            && stripos($msg, 'cURL') === false,
            'OTP Sanitization: Mensagem ao cliente (contato) nao vaza detalhes do provedor'
        );
    }

    $errAssistEmail = assertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador(
            $jogadorId,
            $targetUserId,
            $adminId,
            'codigo_assistido',
            'email',
            fn() => ['enviado' => false, 'erro' => 'Erro SMTP: Failed to authenticate on smtp.hostinger.com:465 user=secret']
        ),
        502,
        'OTP Sanitization: Fluxo assistido email retorna HTTP 502 em falha externa'
    );
    if ($errAssistEmail) {
        $msg = $errAssistEmail->getMessage();
        assertTrue(
            stripos($msg, 'SMTP') === false
            && stripos($msg, 'hostinger') === false
            && stripos($msg, '465') === false
            && stripos($msg, 'secret') === false,
            'OTP Sanitization: Mensagem ao cliente (assistido email) e generica'
        );
    }

    $obsEmailRow = $db->fetchOne(
        "SELECT status, codigo_autorizacao_hash, observacao FROM jogador_vinculacao_solicitacoes WHERE usuario_id = ? ORDER BY id DESC LIMIT 1",
        [$targetUserId]
    );
    assertTrue(
        $obsEmailRow
        && $obsEmailRow['status'] === 'falha_envio'
        && $obsEmailRow['codigo_autorizacao_hash'] === null
        && $obsEmailRow['observacao'] === 'Falha na entrega via email',
        'OTP Sanitization: Registro falha_envio grava observacao sanitizada sem detalhes tecnicos'
    );

    $errAssistWpp = assertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador(
            $jogadorId,
            $targetUserId,
            $adminId,
            'codigo_assistido',
            'whatsapp',
            fn() => ['enviado' => false, 'erro' => 'Erro cURL: Failed to connect to evo.internal port 8080']
        ),
        502,
        'OTP Sanitization: Fluxo assistido whatsapp retorna HTTP 502 em falha externa'
    );
    if ($errAssistWpp) {
        $msg = $errAssistWpp->getMessage();
        assertTrue(
            stripos($msg, 'cURL') === false
            && stripos($msg, 'evo.internal') === false
            && stripos($msg, '8080') === false,
            'OTP Sanitization: Mensagem ao cliente (assistido whatsapp) e generica'
        );
    }

    // =========================================================================
    // 3. RATE LIMIT EM GET /admin/vinculacao/contas
    // =========================================================================
    $stubService = new class($db) extends VinculacaoJogadorService {
        public function buscarContasParaVinculacao(string $termo, int $adminId): array
        {
            return [];
        }
    };
    $controller = new VinculacaoController($stubService);

    $testAdmin1 = '99001_' . $suffix;
    $testAdmin2 = '99002_' . $suffix;
    $testIp = '198.51.100.' . random_int(10, 240);

    $rlDir = sys_get_temp_dir() . '/futlendas_rl';
    $rlCleanupFiles[] = $rlDir . '/rl_vinculacao_admin_contas_user_' . md5((string)$testAdmin1) . '.json';
    $rlCleanupFiles[] = $rlDir . '/rl_vinculacao_admin_contas_user_' . md5((string)$testAdmin2) . '.json';
    $rlCleanupFiles[] = $rlDir . '/rl_vinculacao_admin_contas_ip_' . md5($testIp) . '.json';
    foreach ($rlCleanupFiles as $f) {
        if (file_exists($f)) {
            @unlink($f);
        }
    }

    $_GET['q'] = 'ana';
    $_SERVER['REMOTE_ADDR'] = $testIp;
    $_REQUEST['authUser'] = ['userId' => $testAdmin1, 'role' => 'admin'];

    $okHitsUser1 = 0;
    for ($i = 0; $i < VinculacaoController::BUSCAR_CONTAS_MAX_USER; $i++) {
        ob_start();
        $controller->buscarContas();
        ob_end_clean();
        $okHitsUser1++;
    }
    assertTrue(
        $okHitsUser1 === VinculacaoController::BUSCAR_CONTAS_MAX_USER,
        'RateLimit Admin Contas: Permite uso normal ate o limite por usuario (' . VinculacaoController::BUSCAR_CONTAS_MAX_USER . '/60s)'
    );

    assertThrowsHttp(
        function () use ($controller) {
            ob_start();
            try {
                $controller->buscarContas();
            } finally {
                ob_end_clean();
            }
        },
        429,
        'RateLimit Admin Contas: Excesso por usuario retorna HTTP 429'
    );

    // Segundo usuario no mesmo IP consome o restante ate atingir BUSCAR_CONTAS_MAX_IP (60)
    $_REQUEST['authUser'] = ['userId' => $testAdmin2, 'role' => 'admin'];
    $remainingIpHits = VinculacaoController::BUSCAR_CONTAS_MAX_IP - VinculacaoController::BUSCAR_CONTAS_MAX_USER;
    $okHitsUser2 = 0;
    for ($i = 0; $i < $remainingIpHits; $i++) {
        ob_start();
        $controller->buscarContas();
        ob_end_clean();
        $okHitsUser2++;
    }
    assertTrue(
        $okHitsUser2 === $remainingIpHits,
        'RateLimit Admin Contas: Outro admin no mesmo IP funciona ate limite por IP (' . VinculacaoController::BUSCAR_CONTAS_MAX_IP . '/60s)'
    );

    assertThrowsHttp(
        function () use ($controller) {
            ob_start();
            try {
                $controller->buscarContas();
            } finally {
                ob_end_clean();
            }
        },
        429,
        'RateLimit Admin Contas: Excesso por IP retorna HTTP 429'
    );

    // =========================================================================
    // 4. COMPATIBILIDADE SEGURA PUT /jogadores/{id} (JogadorController::update)
    // =========================================================================
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo)
         VALUES (?, ?, ?, ?, ?, 'user', 1)",
        ["hard_owner_{$suffix}", "Titular Jogador", "hard_owner_{$suffix}@test.local", "5512999980003", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $ownerUserId = (int)$db->lastInsertId();
    $createdUserIds[] = $ownerUserId;

    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo)
         VALUES (?, ?, ?, ?, ?, 'user', 1)",
        ["hard_other_{$suffix}", "Outro Usuario", "hard_other_{$suffix}@test.local", "5512999980004", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $otherUserId = (int)$db->lastInsertId();
    $createdUserIds[] = $otherUserId;

    $db->execute(
        "INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, usuario_id) VALUES (?, 'linha', 5, 0, ?)",
        ["Jog Vinculado {$suffix}", $ownerUserId]
    );
    $linkedJogId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $linkedJogId;

    $db->execute(
        "INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, usuario_id) VALUES (?, 'linha', 4, 0, NULL)",
        ["Jog Livre {$suffix}"]
    );
    $unlinkedJogId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $unlinkedJogId;

    $jogController = new JogadorController($db);
    $runJogUpdate = static function (int $jogId, array $payload) use ($jogController): array {
        ob_start();
        try {
            $jogController->update($jogId, $payload);
            $out = ob_get_contents();
        } finally {
            ob_end_clean();
        }
        return json_decode((string)$out, true) ?? [];
    };

    // Caso 1: Admin edita nome e posicao sem enviar usuario_id
    $_REQUEST['authUser'] = ['userId' => $adminId, 'role' => 'admin'];
    $resp1 = $runJogUpdate($linkedJogId, ['nome' => "Jog Editado 1 {$suffix}", 'posicao' => 'goleiro', 'nivel' => 7]);
    $row1 = $db->fetchOne('SELECT nome, posicao, nivel, usuario_id FROM jogadores WHERE id = ?', [$linkedJogId]);
    assertTrue(
        ($resp1['nome'] ?? '') === "Jog Editado 1 {$suffix}"
        && $row1['nome'] === "Jog Editado 1 {$suffix}"
        && $row1['posicao'] === 'goleiro'
        && (int)$row1['nivel'] === 7
        && (int)$row1['usuario_id'] === $ownerUserId,
        'Jogador Update 1: Admin edita nome, posicao e nivel sem enviar usuario_id'
    );

    // Caso 2: Frontend antigo envia usuario_id com o mesmo valor do banco (int, string numerica e camelCase)
    $resp2a = $runJogUpdate($linkedJogId, ['nome' => "Jog Legacy Int {$suffix}", 'usuario_id' => $ownerUserId]);
    $resp2b = $runJogUpdate($linkedJogId, ['nome' => "Jog Legacy Str {$suffix}", 'usuario_id' => (string)$ownerUserId]);
    $resp2c = $runJogUpdate($linkedJogId, ['nome' => "Jog Legacy Camel {$suffix}", 'usuarioId' => " {$ownerUserId} "]);
    $row2 = $db->fetchOne('SELECT nome, usuario_id FROM jogadores WHERE id = ?', [$linkedJogId]);
    assertTrue(
        ($resp2a['usuarioId'] ?? null) === $ownerUserId
        && ($resp2b['usuarioId'] ?? null) === $ownerUserId
        && ($resp2c['nome'] ?? '') === "Jog Legacy Camel {$suffix}"
        && $row2['nome'] === "Jog Legacy Camel {$suffix}"
        && (int)$row2['usuario_id'] === $ownerUserId,
        'Jogador Update 2: Aceita usuario_id/usuarioId identico ao banco (int e string numerica) sem alterar vinculo'
    );

    // Caso 3: Frontend tenta alterar usuario_id (outro id, string invalida, 0, booleano)
    foreach ([
        ['label' => 'outro ID int', 'payload' => ['nome' => 'Tentativa A', 'usuario_id' => $otherUserId]],
        ['label' => 'outro ID string', 'payload' => ['nome' => 'Tentativa B', 'usuario_id' => (string)$otherUserId]],
        ['label' => 'string nao numerica', 'payload' => ['nome' => 'Tentativa C', 'usuario_id' => "{$ownerUserId}abc"]],
        ['label' => 'valor zero', 'payload' => ['nome' => 'Tentativa D', 'usuario_id' => 0]],
        ['label' => 'booleano true', 'payload' => ['nome' => 'Tentativa E', 'usuario_id' => true]],
        ['label' => 'camelCase divergente', 'payload' => ['nome' => 'Tentativa F', 'usuarioId' => $otherUserId]],
    ] as $case3) {
        assertThrowsHttp(
            fn() => $runJogUpdate($linkedJogId, $case3['payload']),
            403,
            "Jogador Update 3: Bloqueia alteracao de usuario_id ({$case3['label']})"
        );
    }
    $row3 = $db->fetchOne('SELECT nome, usuario_id FROM jogadores WHERE id = ?', [$linkedJogId]);
    assertTrue(
        $row3['nome'] === "Jog Legacy Camel {$suffix}" && (int)$row3['usuario_id'] === $ownerUserId,
        'Jogador Update 3: Banco permanece intacto apos tentativas bloqueadas'
    );

    // Caso 4: Frontend tenta desvincular enviando NULL ou string vazia em jogador vinculado
    foreach ([
        ['label' => 'usuario_id=null', 'payload' => ['nome' => 'Tentativa Null', 'usuario_id' => null]],
        ['label' => 'usuario_id=""', 'payload' => ['nome' => 'Tentativa Empty', 'usuario_id' => '']],
        ['label' => 'usuarioId=null', 'payload' => ['nome' => 'Tentativa CamelNull', 'usuarioId' => null]],
    ] as $case4) {
        assertThrowsHttp(
            fn() => $runJogUpdate($linkedJogId, $case4['payload']),
            403,
            "Jogador Update 4: Bloqueia desvinculacao via PUT ({$case4['label']})"
        );
    }
    $row4 = $db->fetchOne('SELECT usuario_id FROM jogadores WHERE id = ?', [$linkedJogId]);
    assertTrue(
        (int)$row4['usuario_id'] === $ownerUserId,
        'Jogador Update 4: Vinculo do jogador preservado apos tentativa de NULL'
    );

    // Caso 5: Jogador sem vinculo continua editavel (sem campo e com null/"" legado), mas nao aceita vincular via PUT
    $resp5a = $runJogUpdate($unlinkedJogId, ['nome' => "Jog Livre Edit {$suffix}", 'posicao' => 'goleiro']);
    $resp5b = $runJogUpdate($unlinkedJogId, ['nome' => "Jog Livre Null {$suffix}", 'usuario_id' => null]);
    $resp5c = $runJogUpdate($unlinkedJogId, ['nome' => "Jog Livre Empty {$suffix}", 'usuario_id' => '']);
    assertThrowsHttp(
        fn() => $runJogUpdate($unlinkedJogId, ['nome' => 'Tentativa Vincular', 'usuario_id' => $otherUserId]),
        403,
        'Jogador Update 5: Bloqueia tentativa de vincular jogador livre via PUT'
    );
    $row5 = $db->fetchOne('SELECT nome, posicao, usuario_id FROM jogadores WHERE id = ?', [$unlinkedJogId]);
    assertTrue(
        ($resp5a['nome'] ?? '') === "Jog Livre Edit {$suffix}"
        && ($resp5b['nome'] ?? '') === "Jog Livre Null {$suffix}"
        && ($resp5c['nome'] ?? '') === "Jog Livre Empty {$suffix}"
        && $row5['nome'] === "Jog Livre Empty {$suffix}"
        && $row5['posicao'] === 'goleiro'
        && $row5['usuario_id'] === null,
        'Jogador Update 5: Jogador sem vinculo editado normalmente sem alterar usuario_id'
    );

    // Caso 6: Usuario sem permissao continua bloqueado; dono pode editar proprio nome mas nao atributos tecnicos
    $_REQUEST['authUser'] = ['userId' => $otherUserId, 'role' => 'user'];
    assertThrowsHttp(
        fn() => $runJogUpdate($linkedJogId, ['nome' => 'Invasor']),
        403,
        'Jogador Update 6: Usuario comum sem vinculo bloqueado em PUT'
    );
    $_REQUEST['authUser'] = ['userId' => $ownerUserId, 'role' => 'user'];
    assertThrowsHttp(
        fn() => $runJogUpdate($linkedJogId, ['posicao' => 'linha']),
        403,
        'Jogador Update 6: Dono nao-admin bloqueado de alterar atributos tecnicos'
    );
    $resp6Owner = $runJogUpdate($linkedJogId, ['nome' => "Jog Owner Edit {$suffix}", 'usuario_id' => $ownerUserId]);
    assertTrue(
        ($resp6Owner['nome'] ?? '') === "Jog Owner Edit {$suffix}",
        'Jogador Update 6: Dono edita proprio nome mantendo usuario_id compativel'
    );

    // Caso 7: Fluxo oficial de vinculacao continua funcionando via VinculacaoJogadorService
    $codigoOficial = $svc->gerarCodigoVinculacao($unlinkedJogId, $adminId, 24);
    $vincRes = $svc->confirmarAutoVinculacao($otherUserId, $unlinkedJogId, $codigoOficial['codigo'], '127.0.0.1');
    $row7 = $db->fetchOne('SELECT usuario_id FROM jogadores WHERE id = ?', [$unlinkedJogId]);
    assertTrue(
        (int)($vincRes['user']['jogadorId'] ?? 0) === $unlinkedJogId && (int)$row7['usuario_id'] === $otherUserId,
        'Jogador Update 7: Fluxo oficial de vinculacao via VinculacaoJogadorService segue operando normalmente'
    );

    echo "\nResumo: {$passed} passaram, {$failed} falharam.\n";
    if ($failed > 0) {
        exit(1);
    }
} finally {
    if ($prevJwtSecret === null) {
        unset($_ENV['JWT_SECRET']);
    } else {
        $_ENV['JWT_SECRET'] = $prevJwtSecret;
    }
    foreach ($rlCleanupFiles as $f) {
        if (file_exists($f)) {
            @unlink($f);
        }
    }
    if (!empty($createdPlayerIds)) {
        $ph = implode(',', array_fill(0, count($createdPlayerIds), '?'));
        $db->execute("DELETE FROM jogador_codigos_vinculacao WHERE jogador_id IN ({$ph})", $createdPlayerIds);
        $db->execute("DELETE FROM jogador_vinculacao_solicitacoes WHERE jogador_id IN ({$ph})", $createdPlayerIds);
        $db->execute("DELETE FROM vinculacao_auditoria WHERE jogador_id IN ({$ph})", $createdPlayerIds);
        $db->execute("DELETE FROM jogadores WHERE id IN ({$ph})", $createdPlayerIds);
    }
    if (!empty($createdUserIds)) {
        $ph = implode(',', array_fill(0, count($createdUserIds), '?'));
        $db->execute("DELETE FROM notificacoes WHERE usuario_id IN ({$ph})", $createdUserIds);
        $db->execute("DELETE FROM usuario_verificacao_contatos WHERE usuario_id IN ({$ph})", $createdUserIds);
        $db->execute("DELETE FROM usuarios WHERE id IN ({$ph})", $createdUserIds);
    }
}
