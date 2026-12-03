<?php
/**
 * Suite de Testes de Isolamento Multi-Tenant
 * Execucao: php apihostinguer/tests/multitenant_test.php
 *
 * Cria uma base temporaria isolada `futlendas_mt_test` com grupos + grupo_membros + grupo_id
 * para validar todos os limites entre organizacoes sem tocar na base principal.
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/services/VinculacaoJogadorService.php';

$db = Database::getInstance();
$pdo = $db->getConnection();
$mtDbName = 'futlendas_mt_test_' . bin2hex(random_bytes(3));

$passed = 0;
$failed = 0;

function mtAssertTrue(bool $cond, string $label): void {
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "  [OK] {$label}\n";
    } else {
        $failed++;
        echo "  [FAIL] {$label}\n";
    }
}

function mtAssertThrowsHttp(callable $fn, int $expectedCode, string $label): void {
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, nenhuma excecao)\n";
    } catch (HttpError $e) {
        if ($e->getStatusCode() === $expectedCode) {
            $passed++;
            echo "  [OK] {$label} (HTTP {$e->getStatusCode()})\n";
        } else {
            $failed++;
            echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, obteve {$e->getStatusCode()}: {$e->getMessage()})\n";
        }
    }
}

try {
    echo "=== FUTLENDAS — TESTE DE ISOLAMENTO MULTI-TENANT ({$mtDbName}) ===\n";

    $pdo->exec("CREATE DATABASE `{$mtDbName}` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci");
    $pdo->exec("USE `{$mtDbName}`");

    // Cria schema base multi-tenant minimo + aplica Migration 011
    $pdo->exec("
        CREATE TABLE `grupos` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `nome` VARCHAR(100) NOT NULL,
            `slug` VARCHAR(60) NOT NULL UNIQUE
        ) ENGINE=InnoDB;

        CREATE TABLE `usuarios` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `username` VARCHAR(255) NOT NULL UNIQUE,
            `password_hash` VARCHAR(255) NOT NULL DEFAULT '',
            `role` VARCHAR(50) NOT NULL DEFAULT 'user',
            `email` VARCHAR(255) DEFAULT NULL,
            `whatsapp` VARCHAR(20) DEFAULT NULL,
            `google_id` VARCHAR(255) DEFAULT NULL,
            `foto_url` VARCHAR(500) DEFAULT NULL,
            `ativo` TINYINT(1) NOT NULL DEFAULT 1,
            `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP()
        ) ENGINE=InnoDB;

        CREATE TABLE `grupo_membros` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `grupo_id` INT NOT NULL,
            `usuario_id` INT NOT NULL,
            `papel` ENUM('super_admin','admin','jogador','espectador') NOT NULL DEFAULT 'jogador',
            `ativo` TINYINT(1) NOT NULL DEFAULT 1,
            UNIQUE KEY `uk_grupo_usuario` (`grupo_id`, `usuario_id`)
        ) ENGINE=InnoDB;

        CREATE TABLE `jogadores` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `grupo_id` INT NOT NULL DEFAULT 1,
            `nome` VARCHAR(255) NOT NULL UNIQUE,
            `role` VARCHAR(50) NOT NULL DEFAULT 'player',
            `joga_recuado` TINYINT(1) NOT NULL DEFAULT 0,
            `nivel` INT NOT NULL DEFAULT 5,
            `posicao` VARCHAR(50) NOT NULL DEFAULT 'linha',
            `foto_url` TEXT DEFAULT NULL,
            `usuario_id` INT DEFAULT NULL,
            `avatar_url` TEXT DEFAULT NULL,
            CONSTRAINT `fk_mt_jog_user` FOREIGN KEY (`usuario_id`) REFERENCES `usuarios` (`id`) ON DELETE SET NULL
        ) ENGINE=InnoDB;

        CREATE TABLE `convites` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `jogador_id` INT DEFAULT NULL UNIQUE,
            `token` VARCHAR(255) NOT NULL UNIQUE,
            `criado_em` DATETIME NOT NULL,
            `expira_em` DATETIME NOT NULL,
            `usado` TINYINT(1) NOT NULL DEFAULT 0,
            `usado_em` DATETIME DEFAULT NULL,
            `criado_por` INT DEFAULT NULL,
            `role` VARCHAR(50) NOT NULL DEFAULT 'user'
        ) ENGINE=InnoDB;

        CREATE TABLE `notificacoes` (
            `id` INT AUTO_INCREMENT PRIMARY KEY,
            `usuario_id` INT NOT NULL,
            `tipo` VARCHAR(50) NOT NULL DEFAULT 'geral',
            `titulo` VARCHAR(255) NOT NULL,
            `mensagem` TEXT DEFAULT NULL,
            `meta` TEXT DEFAULT NULL,
            `lida` TINYINT(1) NOT NULL DEFAULT 0,
            `criado_em` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP()
        ) ENGINE=InnoDB;
    ");

    $mig011 = file_get_contents(__DIR__ . '/../migrations/011_cadastro_publico_e_vinculacao_bidirecional.sql');
    $pdo->exec($mig011);

    // Seed Org 1 e Org 2
    $pdo->exec("INSERT INTO grupos (id, nome, slug) VALUES (1, 'Racha Alpha', 'alpha'), (2, 'Racha Beta', 'beta')");

    $hash = password_hash('123456', PASSWORD_BCRYPT);
    $pdo->exec("
        INSERT INTO usuarios (id, username, nome, email, email_verificado_em, password_hash, role, ativo) VALUES
        (10, 'admin_alpha', 'Admin Alpha', 'adm1@mt.local', NOW(), '{$hash}', 'admin', 1),
        (20, 'admin_beta', 'Admin Beta', 'adm2@mt.local', NOW(), '{$hash}', 'admin', 1),
        (30, 'user_alpha', 'User Alpha', 'u1@mt.local', NOW(), '{$hash}', 'user', 1),
        (40, 'user_public', 'User Publico', 'upub@mt.local', NOW(), '{$hash}', 'user', 1),
        (50, 'user_beta', 'User Beta', 'u2@mt.local', NOW(), '{$hash}', 'user', 1)
    ");

    $pdo->exec("
        INSERT INTO grupo_membros (grupo_id, usuario_id, papel, ativo) VALUES
        (1, 10, 'admin', 1),
        (2, 20, 'admin', 1),
        (1, 30, 'jogador', 1),
        (2, 50, 'jogador', 1)
    ");

    $pdo->exec("
        INSERT INTO jogadores (id, grupo_id, nome, posicao, nivel, usuario_id) VALUES
        (101, 1, 'Craque Alpha', 'linha', 8, NULL),
        (201, 2, 'Goleiro Beta', 'goleiro', 7, NULL)
    ");

    $svc = new VinculacaoJogadorService($db);

    // 1. Admin Beta nao pode gerenciar jogador da Org Alpha (gerar codigo / convite / solicitacao)
    mtAssertThrowsHttp(
        fn() => $svc->gerarCodigoVinculacao(101, 20),
        403,
        "MT 1: Admin Beta bloqueado de gerar codigo para jogador da Org Alpha"
    );
    mtAssertThrowsHttp(
        fn() => $svc->assertAdminCanManagePlayer(101, 20),
        403,
        "MT 2: ConviteController guard bloqueia Admin Beta em jogador da Org Alpha"
    );
    mtAssertThrowsHttp(
        fn() => $svc->solicitarVinculacaoPeloOrganizador(101, 30, 20, 'in_app', 'app'),
        403,
        "MT 3: Admin Beta bloqueado de solicitar vinculo em jogador da Org Alpha"
    );

    // 2. Admin Alpha nao enxerga usuarios exclusivos da Org Beta em buscarContasParaVinculacao
    $contasAlpha = $svc->buscarContasParaVinculacao('user_', 10);
    $usernamesAlpha = array_column($contasAlpha, 'username');
    mtAssertTrue(
        !in_array('user_beta', $usernamesAlpha, true) && in_array('user_alpha', $usernamesAlpha, true) && in_array('user_public', $usernamesAlpha, true),
        "MT 4: Busca do Admin Alpha oculta user_beta e exibe user_alpha + conta publica sem grupo"
    );

    // 3. Auto-vinculacao: preview/consulta NAO pode inserir grupo_membros!
    $codAlpha = $svc->gerarCodigoVinculacao(101, 10);

    // User Beta tenta consultar e vincular jogador da Org Alpha -> 403
    mtAssertThrowsHttp(
        fn() => $svc->consultarAutoVinculacao(50, 101, $codAlpha['codigo']),
        403,
        "MT 5: Usuario da Org Beta bloqueado na consulta de jogador da Org Alpha"
    );

    // User Publico (sem grupo) faz preview em Craque Alpha -> ZERO writes em grupo_membros
    $prev = $svc->consultarAutoVinculacao(40, 101, $codAlpha['codigo']);
    mtAssertTrue($prev['valido'] === true, "MT 6: Conta publica consulta jogador com sucesso");
    $gmCountBefore = (int)$db->fetchOne("SELECT COUNT(*) c FROM grupo_membros WHERE usuario_id = 40")['c'];
    mtAssertTrue($gmCountBefore === 0, "MT 7: Preview/consulta NAO criou registro em grupo_membros");

    // Confirmacao efetiva cria grupo_membros para Org 1
    $svc->confirmarAutoVinculacao(40, 101, $codAlpha['codigo'], '127.0.0.1');
    $gmRow = $db->fetchOne("SELECT grupo_id FROM grupo_membros WHERE usuario_id = 40");
    mtAssertTrue($gmRow && (int)$gmRow['grupo_id'] === 1, "MT 8: Vinculacao efetiva associou usuario publico ao grupo 1");

    // 4. Confirmacao assistida: Admin Alpha nao pode confirmar nem incrementar tentativas em solicitacao da Org Beta
    $solBeta = $svc->solicitarVinculacaoPeloOrganizador(
        201,
        50,
        20,
        'codigo_assistido',
        'email',
        fn() => ['enviado' => true]
    );
    $solBetaId = (int)$solBeta['solicitacao']['id'];
    mtAssertThrowsHttp(
        fn() => $svc->confirmarVinculacaoAssistida($solBetaId, '999999', 10, '127.0.0.1'),
        403,
        "MT 9: Admin Alpha bloqueado antes de processar OTP da Org Beta"
    );
    $tentativas = (int)$db->fetchOne("SELECT tentativas_falhas FROM jogador_vinculacao_solicitacoes WHERE id = ?", [$solBetaId])['tentativas_falhas'];
    mtAssertTrue($tentativas === 0, "MT 10: Admin de outra org nao incrementou tentativas_falhas");

    echo "\nMulti-tenant resumo: {$passed} passaram, {$failed} falharam.\n";
    if ($failed > 0) exit(1);
} finally {
    $pdo->exec("DROP DATABASE IF EXISTS `{$mtDbName}`");
}
