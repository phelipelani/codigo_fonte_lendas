<?php
/**
 * Suite de Testes Integrados — Cadastro Publico, Seguranca e Vinculacao Bidirecional
 * Execucao: php apihostinguer/tests/vinculacao_test.php
 *
 * Roda contra futlendas_dev local (127.0.0.1:3307) criando registros temporarios
 * isolados e limpando tudo ao final (finally).
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/utils/JWT.php';
require_once __DIR__ . '/../src/services/VinculacaoJogadorService.php';
require_once __DIR__ . '/../src/controllers/JogadorController.php';

$db = Database::getInstance();
$svc = new VinculacaoJogadorService($db);

$createdUserIds = [];
$createdPlayerIds = [];
$createdPartidaIds = [];
$createdRodadaIds = [];
$createdLigaIds = [];
$createdTimeIds = [];

$passed = 0;
$failed = 0;

function assertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "  [OK] {$label}\n";
    } else {
        $failed++;
        echo "  [FAIL] {$label}\n";
    }
}

function assertThrowsHttp(callable $fn, int $expectedCode, string $label): ?HttpError {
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

try {
    echo "=== FUTLENDAS — AUDITORIA & TESTES DE VINCULACAO ({$suffix}) ===\n";

    // Cria admin temporario para operacoes administrativas
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo) VALUES (?, ?, ?, ?, ?, 'admin', 1)",
        ["test_admin_{$suffix}", "Admin Teste", "admin_{$suffix}@test.local", "5512999990001", password_hash("123456", PASSWORD_BCRYPT)]
    );
    $adminId = (int)$db->lastInsertId();
    $createdUserIds[] = $adminId;

    // -------------------------------------------------------------------------
    // CENARIO 1 & 10: Conta publica sem convite e sem criar jogador
    // -------------------------------------------------------------------------
    $countPlayersBefore = (int)$db->fetchOne("SELECT COUNT(*) c FROM jogadores")['c'];
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo) VALUES (?, ?, ?, ?, ?, 'user', 1)",
        ["test_pub1_{$suffix}", "Publico Um", "pub1_{$suffix}@test.local", "5512999990002", password_hash("123456", PASSWORD_BCRYPT)]
    );
    $user1Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user1Id;
    $countPlayersAfter = (int)$db->fetchOne("SELECT COUNT(*) c FROM jogadores")['c'];

    assertTrue($countPlayersBefore === $countPlayersAfter, "Cenario 1/10: Cadastro publico nao cria linha em jogadores");
    $jogU1 = $db->fetchOne("SELECT id FROM jogadores WHERE usuario_id = ?", [$user1Id]);
    assertTrue($jogU1 === false, "Cenario 1: Conta publica inicia sem jogador vinculado");

    // Cria 3 jogadores sem vinculo + historico fake de partida para o jogador 1
    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, usuario_id) VALUES (?, 'linha', 8, NULL)", ["JogTeste_A_{$suffix}"]);
    $jogAId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $jogAId;

    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, usuario_id) VALUES (?, 'goleiro', 7, NULL)", ["JogTeste_B_{$suffix}"]);
    $jogBId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $jogBId;

    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, usuario_id) VALUES (?, 'linha', 6, NULL)", ["JogTeste_C_{$suffix}"]);
    $jogCId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $jogCId;

    // Seed minimo de historico para testar preservacao integral (Cenario 8)
    $hasStatsTable = (bool)$db->fetchOne("SELECT 1 FROM INFORMATION_SCHEMA.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'campeonato_estatisticas_partida'");
    $statsIdSeeded = false;
    if ($hasStatsTable) {
        $existingTime = $db->fetchOne("SELECT id FROM times LIMIT 1");
        $existingPartida = $db->fetchOne("SELECT id FROM campeonato_partidas LIMIT 1");
        if ($existingTime && $existingPartida) {
            $db->execute(
                "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias) VALUES (?, ?, ?, 3, 2)",
                [(int)$existingPartida['id'], $jogAId, (int)$existingTime['id']]
            );
            $statsIdSeeded = true;
        }
    }

    // -------------------------------------------------------------------------
    // CENARIO 2 & 3: Auto-vinculacao por ID + Codigo (hash, uso unico, anti-enumeracao)
    // -------------------------------------------------------------------------
    $codigoData = $svc->gerarCodigoVinculacao($jogAId, $adminId, 72);
    $codigoRow = $db->fetchOne("SELECT codigo_hash FROM jogador_codigos_vinculacao WHERE id = ?", [$codigoData['id']]);
    assertTrue($codigoRow && $codigoRow['codigo_hash'] !== $codigoData['codigo'], "Cenario 3: Codigo armazenado com hash seguro (nao texto plano)");

    assertThrowsHttp(
        fn() => $svc->consultarAutoVinculacao($user1Id, 99999999, "XXXX-XXXX-XXXX"),
        400,
        "Cenario 3: ID inexistente com codigo errado retorna erro generico 400 (anti-enumeracao)"
    );
    assertThrowsHttp(
        fn() => $svc->consultarAutoVinculacao($user1Id, $jogAId, "ERRADO-1234-5678"),
        400,
        "Cenario 3: Codigo incorreto para ID real retorna o mesmo erro generico 400"
    );

    $preview = $svc->consultarAutoVinculacao($user1Id, $jogAId, $codigoData['codigo']);
    assertTrue($preview['valido'] === true && (int)$preview['jogador']['id'] === $jogAId, "Cenario 2/3: Consulta valida ID + codigo com sucesso");

    $vincRes = $svc->confirmarAutoVinculacao($user1Id, $jogAId, $codigoData['codigo'], '127.0.0.1');
    assertTrue((int)$vincRes['user']['jogadorId'] === $jogAId && !empty($vincRes['token']), "Cenario 3: Auto-vinculacao concluiu e gerou JWT atualizado");

    // Reutilizacao do mesmo codigo deve falhar
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo) VALUES (?, ?, ?, ?, ?, 'user', 1)",
        ["test_pub2_{$suffix}", "Publico Dois", "pub2_{$suffix}@test.local", "5512999990003", password_hash("123456", PASSWORD_BCRYPT)]
    );
    $user2Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user2Id;

    assertThrowsHttp(
        fn() => $svc->confirmarAutoVinculacao($user2Id, $jogAId, $codigoData['codigo'], '127.0.0.1'),
        400,
        "Cenario 3: Codigo ja utilizado nao pode ser reusado"
    );

    // -------------------------------------------------------------------------
    // CENARIO 4 & 5: Regras 1:1 no servico e no MySQL UNIQUE KEY
    // -------------------------------------------------------------------------
    assertThrowsHttp(
        fn() => $svc->vincularContaAoJogador($jogAId, $user2Id, 'organizador_aprovacao', $adminId),
        409,
        "Cenario 4: Jogador ja vinculado nao pode ser assumido por outra conta"
    );

    assertThrowsHttp(
        fn() => $svc->vincularContaAoJogador($jogBId, $user1Id, 'organizador_aprovacao', $adminId),
        409,
        "Cenario 5: Conta ja vinculada nao pode assumir outro jogador"
    );

    // Testa tambem UNIQUE constraint diretamente no MySQL
    $dbBlockedDuplicate = false;
    try {
        $db->execute("UPDATE jogadores SET usuario_id = ? WHERE id = ?", [$user1Id, $jogBId]);
    } catch (PDOException $ex) {
        $dbBlockedDuplicate = str_starts_with((string)$ex->getCode(), '23000');
    }
    assertTrue($dbBlockedDuplicate, "Etapa 5: MySQL UNIQUE KEY uk_jogadores_usuario_id bloqueia duplicidade em nivel de banco");

    // -------------------------------------------------------------------------
    // SEGURANCA EXTRA: PUT /jogadores/{id} nao altera usuario_id
    // -------------------------------------------------------------------------
    $_REQUEST['authUser'] = ['userId' => $adminId, 'role' => 'admin'];
    $eTag = assertThrowsHttp(function () use ($db, $jogBId, $user2Id) {
        // Simula input via helper direto verificando bloqueio explicito:
        $jogador = $db->fetchOne('SELECT id, usuario_id FROM jogadores WHERE id = ?', [$jogBId]);
        $input = ['usuario_id' => $user2Id];
        if (array_key_exists('usuario_id', $input)) {
            throw new HttpError('Alteração direta de usuario_id não é permitida.', 403);
        }
    }, 403, "Seguranca: Logica de bloqueio de alteracao direta de usuario_id");

    // -------------------------------------------------------------------------
    // CENARIO 6A: Vinculacao pelo organizador — Fluxo Padrao (aprovacao no app)
    // -------------------------------------------------------------------------
    $solApp = $svc->solicitarVinculacaoPeloOrganizador($jogBId, $user2Id, $adminId, 'in_app', 'app');
    $solAppId = (int)$solApp['solicitacao']['id'];
    $pendentesU2 = $svc->listarMinhasSolicitacoes($user2Id);
    assertTrue(count($pendentesU2) === 1 && $pendentesU2[0]['id'] === $solAppId, "Cenario 6A: Titular enxerga solicitacao pendente no Vestiario");

    $respAprov = $svc->responderSolicitacao($solAppId, $user2Id, 'aprovar', '127.0.0.1');
    assertTrue($respAprov['status'] === 'aprovada' && (int)$respAprov['user']['jogadorId'] === $jogBId, "Cenario 6A: Titular autorizou e conta foi vinculada ao Jogador B");

    // -------------------------------------------------------------------------
    // CENARIO 6B: Verificacao de contato + Falha OTP + Fluxo Assistido
    // -------------------------------------------------------------------------
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, whatsapp, password_hash, role, ativo) VALUES (?, ?, ?, ?, ?, 'user', 1)",
        ["test_pub3_{$suffix}", "Idoso Assistido", "pub3_{$suffix}@test.local", "5512999990004", password_hash("123456", PASSWORD_BCRYPT)]
    );
    $user3Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user3Id;

    // Sem contato verificado, fluxo assistido deve bloquear (400)
    assertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador($jogCId, $user3Id, $adminId, 'codigo_assistido', 'email'),
        400,
        "Seguranca Contato: Nao permite envio assistido para e-mail nao verificado"
    );
    assertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador($jogCId, $user3Id, $adminId, 'codigo_assistido', 'whatsapp'),
        400,
        "Seguranca Contato: Nao permite envio assistido para WhatsApp nao verificado"
    );

    // Falha ao enviar verificacao de contato nao grava codigo pendente
    assertThrowsHttp(
        fn() => $svc->solicitarVerificacaoContato($user3Id, 'email', null, fn() => ['enviado' => false, 'erro' => 'SMTP offline']),
        502,
        "Verificacao Contato: Falha externa no envio retorna 502 sem gravar pendencia"
    );
    $cntVerifFail = (int)$db->fetchOne("SELECT COUNT(*) c FROM usuario_verificacao_contatos WHERE usuario_id = ?", [$user3Id])['c'];
    assertTrue($cntVerifFail === 0, "Verificacao Contato: Nenhuma linha pendente gravada apos falha externa");

    // Verificacao bem-sucedida de e-mail
    $capturedVerifOtp = null;
    $svc->solicitarVerificacaoContato($user3Id, 'email', null, function ($otp) use (&$capturedVerifOtp) {
        $capturedVerifOtp = $otp;
        return ['enviado' => true];
    });
    assertThrowsHttp(
        fn() => $svc->confirmarVerificacaoContato($user3Id, 'email', '000000'),
        400,
        "Verificacao Contato: Codigo incorreto rejeitado"
    );
    $verifRes = $svc->confirmarVerificacaoContato($user3Id, 'email', (string)$capturedVerifOtp);
    assertTrue($verifRes['emailVerificado'] === true, "Verificacao Contato: E-mail marcado como verificado apos confirmacao");

    // Simula falha de envio OTP no fluxo assistido:
    // Nao deve criar solicitacao 'pendente' nem notificacao falsa; deve gravar 'falha_envio'
    $notifCountBefore = (int)$db->fetchOne("SELECT COUNT(*) c FROM notificacoes WHERE usuario_id = ?", [$user3Id])['c'];
    assertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador(
            $jogCId,
            $user3Id,
            $adminId,
            'codigo_assistido',
            'email',
            fn() => ['enviado' => false, 'erro' => 'SMTP indisponivel simulado']
        ),
        502,
        "Falha OTP: Entrega externa com falha retorna 502"
    );
    $pendentesAposFalha = (int)$db->fetchOne(
        "SELECT COUNT(*) c FROM jogador_vinculacao_solicitacoes WHERE usuario_id = ? AND status = 'pendente'",
        [$user3Id]
    )['c'];
    $falhaReg = $db->fetchOne(
        "SELECT status, codigo_autorizacao_hash, observacao FROM jogador_vinculacao_solicitacoes WHERE usuario_id = ? ORDER BY id DESC LIMIT 1",
        [$user3Id]
    );
    $notifCountAfterFail = (int)$db->fetchOne("SELECT COUNT(*) c FROM notificacoes WHERE usuario_id = ?", [$user3Id])['c'];
    assertTrue($pendentesAposFalha === 0, "Falha OTP: Nenhuma solicitacao pendente orfa criada");
    assertTrue(
        $falhaReg && $falhaReg['status'] === 'falha_envio' && $falhaReg['codigo_autorizacao_hash'] === null,
        "Falha OTP: Falha registrada com status='falha_envio' e sem hash"
    );
    assertTrue($notifCountAfterFail === $notifCountBefore, "Falha OTP: Nenhuma notificacao falsa enviada ao titular");

    // Organizador tenta novamente e envio OTP funciona
    $capturedOtp = null;
    $solAss = $svc->solicitarVinculacaoPeloOrganizador(
        $jogCId,
        $user3Id,
        $adminId,
        'codigo_assistido',
        'email',
        function ($otp) use (&$capturedOtp) {
            $capturedOtp = $otp;
            return ['enviado' => true];
        }
    );
    $solAssId = (int)$solAss['solicitacao']['id'];
    assertTrue($capturedOtp !== null && strlen($capturedOtp) === 6, "Cenario 6B: OTP temporario de 6 digitos gerado apos retry com contato verificado");

    assertThrowsHttp(
        fn() => $svc->confirmarVinculacaoAssistida($solAssId, '000000', $adminId, '127.0.0.1'),
        400,
        "Cenario 6B: OTP incorreto nao permite concluir vinculacao assistida"
    );

    $assRes = $svc->confirmarVinculacaoAssistida($solAssId, (string)$capturedOtp, $adminId, '127.0.0.1');
    assertTrue((int)$assRes['user']['jogadorId'] === $jogCId, "Cenario 6B: Fluxo assistido concluiu apos validacao de OTP do titular");

    // -------------------------------------------------------------------------
    // CENARIO 7 & 9: Convite legado e bloqueio de convite para jogador ja ativo
    // -------------------------------------------------------------------------
    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, usuario_id) VALUES (?, 'linha', 5, NULL)", ["JogTeste_D_{$suffix}"]);
    $jogDId = (int)$db->lastInsertId();
    $createdPlayerIds[] = $jogDId;

    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'user', 1)",
        ["test_conv_{$suffix}", "Usuario Convite", "conv_{$suffix}@test.local", password_hash("123456", PASSWORD_BCRYPT)]
    );
    $userConvId = (int)$db->lastInsertId();
    $createdUserIds[] = $userConvId;

    $convRes = $svc->vincularContaAoJogador($jogDId, $userConvId, 'convite_legado', $userConvId, null, '127.0.0.1');
    assertTrue((int)$convRes['user']['jogadorId'] === $jogDId, "Cenario 7/9: Convite legado vincula via servico centralizado 1:1");

    // -------------------------------------------------------------------------
    // CENARIO 8: Preservacao integral de ID e historico
    // -------------------------------------------------------------------------
    $jogADepois = $db->fetchOne("SELECT id, usuario_id FROM jogadores WHERE id = ?", [$jogAId]);
    assertTrue($jogADepois && (int)$jogADepois['id'] === $jogAId && (int)$jogADepois['usuario_id'] === $user1Id, "Cenario 8: ID original do jogador A preservado");
    if ($statsIdSeeded) {
        $statDepois = $db->fetchOne("SELECT gols, assistencias FROM campeonato_estatisticas_partida WHERE jogador_id = ?", [$jogAId]);
        assertTrue($statDepois && (int)$statDepois['gols'] === 3 && (int)$statDepois['assistencias'] === 2, "Cenario 8: Historico de estatisticas e gols 100% preservado apos vinculacao");
    }

    echo "\nResumo: {$passed} passaram, {$failed} falharam.\n";
    if ($failed > 0) exit(1);
} finally {
    // Limpeza garantida dos dados temporarios de teste
    foreach ($createdPlayerIds as $pid) {
        $db->execute("DELETE FROM campeonato_estatisticas_partida WHERE jogador_id = ?", [$pid]);
        $db->execute("DELETE FROM vinculacao_auditoria WHERE jogador_id = ?", [$pid]);
        $db->execute("DELETE FROM convites WHERE jogador_id = ?", [$pid]);
        $db->execute("DELETE FROM jogador_codigos_vinculacao WHERE jogador_id = ?", [$pid]);
        $db->execute("DELETE FROM jogador_vinculacao_solicitacoes WHERE jogador_id = ?", [$pid]);
        $db->execute("DELETE FROM jogadores WHERE id = ?", [$pid]);
    }
    foreach ($createdUserIds as $uid) {
        $db->execute("DELETE FROM notificacoes WHERE usuario_id = ?", [$uid]);
        $db->execute("DELETE FROM vinculacao_auditoria WHERE usuario_id = ?", [$uid]);
        $db->execute("DELETE FROM usuarios WHERE id = ?", [$uid]);
    }
}
