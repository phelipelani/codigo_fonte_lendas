<?php
/**
 * Script de Homologacao Real com Mercado Pago Sandbox (Orders API v1 - Pix)
 * Execucao:
 *   php apihostinguer/tests/homologacao_sandbox_mp.php
 *   php apihostinguer/tests/homologacao_sandbox_mp.php --wait-webhook
 *
 * Documentacao oficial seguida:
 *   https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/integration-test/pix
 *   https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/notifications
 *
 * Protecoes de Seguranca:
 * - Executa exclusivamente via CLI.
 * - Exige explicitamente MERCADOPAGO_ENV=sandbox (sem default silencioso).
 * - Bloqueia execucao contra APP_ENV=production, hosts remotos e qualquer banco != dev/test/local/sandbox
 *   (incluindo bloqueio explicito a db_futlendas antes e depois de conectar via SELECT DATABASE()).
 * - Nunca imprime nem grava credenciais, Access Token ou Webhook Secret em logs/stdout/stderr.
 */

if (PHP_SAPI !== 'cli') {
    fwrite(STDERR, "[BLOQUEADO] Este script so pode ser executado via linha de comando (CLI).\n");
    exit(2);
}

$preEnvSnapshot = [
    'APP_ENV'                    => getenv('APP_ENV') !== false ? (string)getenv('APP_ENV') : '',
    'DB_HOST'                    => getenv('DB_HOST') !== false ? (string)getenv('DB_HOST') : '',
    'DB_NAME'                    => getenv('DB_NAME') !== false ? (string)getenv('DB_NAME') : '',
    'MERCADOPAGO_ENV'            => getenv('MERCADOPAGO_ENV') !== false ? (string)getenv('MERCADOPAGO_ENV') : '',
    'MERCADOPAGO_ACCESS_TOKEN'   => getenv('MERCADOPAGO_ACCESS_TOKEN') !== false ? (string)getenv('MERCADOPAGO_ACCESS_TOKEN') : '',
    'MERCADOPAGO_WEBHOOK_SECRET' => getenv('MERCADOPAGO_WEBHOOK_SECRET') !== false ? (string)getenv('MERCADOPAGO_WEBHOOK_SECRET') : '',
];

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/services/CarteiraService.php';
require_once __DIR__ . '/../src/services/MercadoPagoService.php';
require_once __DIR__ . '/../src/services/FinanceiroRecargaService.php';

echo "=== FUTLENDAS — HOMOLOGACAO MERCADO PAGO SANDBOX (ORDERS API PIX) ===\n";

$readVar = static function (string $key) use ($preEnvSnapshot): string {
    $fromEnv = trim((string)($_ENV[$key] ?? ''));
    $fromPre = trim((string)($preEnvSnapshot[$key] ?? ''));
    if ($key === 'APP_ENV' && in_array(strtolower($fromPre), ['production', 'prod'], true)) {
        return $fromPre;
    }
    if ($key === 'DB_NAME' && strtolower($fromPre) === 'db_futlendas') {
        return $fromPre;
    }
    if ($key === 'DB_HOST' && $fromPre !== '' && !in_array(strtolower($fromPre), ['127.0.0.1', 'localhost', '::1'], true)) {
        return $fromPre;
    }
    if ($key === 'MERCADOPAGO_ENV' && $fromPre !== '' && strtolower($fromPre) !== 'sandbox') {
        return $fromPre;
    }
    return $fromEnv !== '' ? $fromEnv : $fromPre;
};

$appEnv = strtolower($readVar('APP_ENV'));
$dbHost = strtolower($readVar('DB_HOST'));
$dbName = $readVar('DB_NAME');
$mpEnv = strtolower($readVar('MERCADOPAGO_ENV'));
$accessToken = $readVar('MERCADOPAGO_ACCESS_TOKEN');
$webhookSecret = $readVar('MERCADOPAGO_WEBHOOK_SECRET');

$redactSecrets = static function (string $text) use ($accessToken, $webhookSecret): string {
    $clean = $text;
    if ($accessToken !== '') {
        $clean = str_replace($accessToken, '[REDACTED_TOKEN]', $clean);
    }
    if ($webhookSecret !== '') {
        $clean = str_replace($webhookSecret, '[REDACTED_SECRET]', $clean);
    }
    $clean = (string)preg_replace('/Bearer\s+[A-Za-z0-9._-]+/i', 'Bearer [REDACTED]', $clean);
    $clean = (string)preg_replace('/\b(?:APP_USR|TEST)-[A-Za-z0-9_-]{8,}\b/', '[REDACTED_CREDENTIAL]', $clean);
    return $clean;
};

// 1. Protecao explicita contra execucao em ambiente ou banco de producao
if (in_array($appEnv, ['production', 'prod'], true)) {
    fwrite(STDERR, "[BLOQUEADO] APP_ENV='{$appEnv}' detectado. Homologacao Sandbox proibida em producao.\n");
    exit(2);
}

$allowedLocalHosts = ['127.0.0.1', 'localhost', '::1'];
if ($dbHost === '' || !in_array($dbHost, $allowedLocalHosts, true)) {
    fwrite(STDERR, "[BLOQUEADO] DB_HOST='{$dbHost}' nao e um host local permitido (127.0.0.1/localhost).\n");
    exit(2);
}

if ($dbName === '' || strtolower($dbName) === 'db_futlendas' || !preg_match('/(dev|test|local|sandbox)/i', $dbName)) {
    fwrite(STDERR, "[BLOQUEADO] DB_NAME='{$dbName}' nao e um banco local isolado (exigido dev/test/local/sandbox; db_futlendas proibido).\n");
    exit(2);
}

// 2. Exigencia estrita de MERCADOPAGO_ENV=sandbox
if ($mpEnv !== '' && $mpEnv !== 'sandbox') {
    fwrite(STDERR, "[BLOQUEADO] Este script aceita exclusivamente MERCADOPAGO_ENV=sandbox (recebido: '{$mpEnv}').\n");
    exit(2);
}

if ($mpEnv !== 'sandbox' || $accessToken === '' || $webhookSecret === '') {
    echo "[PENDENTE DE CREDENCIAIS SANDBOX LOCAIS]\n";
    echo "Banco verificado como local/isolado ({$dbName}@{$dbHost}).\n";
    echo "Configure no arquivo apihostinguer/.env local (NAO versionado) antes de rodar este script:\n";
    echo "  MERCADOPAGO_ENABLED=true\n";
    echo "  MERCADOPAGO_ENV=sandbox\n";
    echo "  MERCADOPAGO_ACCESS_TOKEN=<seu_access_token_de_teste>\n";
    echo "  MERCADOPAGO_WEBHOOK_SECRET=<seu_webhook_secret_de_teste>\n";
    echo "  MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME=APRO\n";
    exit(0);
}

$waitWebhook = in_array('--wait-webhook', $argv ?? [], true);

$db = Database::getInstance();
$dbAtualRow = $db->fetchOne('SELECT DATABASE() AS db_atual');
$dbAtual = trim((string)($dbAtualRow['db_atual'] ?? ''));
if ($dbAtual === '' || strtolower($dbAtual) === 'db_futlendas' || !preg_match('/(dev|test|local|sandbox)/i', $dbAtual)) {
    fwrite(STDERR, "[BLOQUEADO] Conexao ativa SELECT DATABASE()='{$dbAtual}' recusada por seguranca.\n");
    exit(2);
}

echo "Ambiente verificado: APP_ENV={$appEnv} | DB={$dbAtual}@{$dbHost} | MERCADOPAGO_ENV=sandbox\n";

$carteiraSvc = new CarteiraService($db);
$mpSvc = new MercadoPagoService(null, [
    'enabled'        => true,
    'env'            => 'sandbox',
    'access_token'   => $accessToken,
    'webhook_secret' => $webhookSecret,
]);
$recargaSvc = new FinanceiroRecargaService($db, $carteiraSvc, $mpSvc);

$suffix = bin2hex(random_bytes(4));
$createdUserIds = [];
$createdRecargaIds = [];
$createdOrderIds = [];
$createdReqIds = ['sandbox-req-new-' . $suffix];
$exitCode = 0;

$prevSandboxFirstName = $_ENV['MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME'] ?? '';

try {
    // Usuario sintetico isolado com saldo inicial 10.00 LendaCoins
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'user', 1)",
        ['Jogador', "Teste Sandbox {$suffix}", "sandbox_test_{$suffix}@futlendas.local", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $userId = (int)$db->lastInsertId();
    $createdUserIds[] = $userId;

    $db->execute("INSERT INTO bets_carteira (usuario_id, saldo, lucro_prejuizo_total) VALUES (?, 10.00, 0.00)", [$userId]);
    $db->execute(
        "INSERT INTO carteira_movimentacoes (usuario_id, tipo, direcao, valor_lendacoins, saldo_anterior, saldo_posterior, referencia_tipo, referencia_id, idempotency_key, descricao)
         VALUES (?, 'saldo_inicial', 'credito', 10.00, 0.00, 10.00, 'homologacao_sandbox', ?, ?, 'Saldo inicial teste sandbox')",
        [$userId, (string)$userId, "sandbox_init:{$userId}"]
    );

    // =========================================================================
    // ETAPA A — Order Pix padrao (sem APRO) para validar QR Code / Copia e Cola
    // =========================================================================
    $_ENV['MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME'] = '';
    echo "\n[ETAPA A] Criando Order Pix sem APRO no Sandbox (pacote basico 150 LC)...\n";
    $recQr = $recargaSvc->criarRecarga($userId, [
        'pacote_codigo'      => 'basico',
        'client_request_key' => 'sandbox_qr_' . $suffix,
    ]);
    $createdRecargaIds[] = (int)$recQr['id'];
    $recQrDb = $db->fetchOne('SELECT mp_order_id FROM financeiro_recargas WHERE id = ?', [$recQr['id']]);
    $orderQrId = (string)($recQrDb['mp_order_id'] ?? '');
    if ($orderQrId !== '') {
        $createdOrderIds[] = $orderQrId;
    }

    echo "   - Order ID: {$orderQrId}\n";
    echo "   - Status inicial: {$recQr['status']} (gateway: {$recQr['status_gateway']})\n";

    // Mercado Pago Orders API usa capture_mode automatic_async: inicia em `processing` e gera QR em `action_required`
    for ($q = 0; $q < 30 && (empty($recQr['qr_code']) || empty($recQr['qr_code_base64'])); $q++) {
        sleep(3);
        $recQr = $recargaSvc->consultarRecargaDoUsuario((int)$recQr['id'], $userId, true);
    }

    echo "   - Status apos sincronizacao assincrona: {$recQr['status']} (gateway: {$recQr['status_gateway']})\n";
    echo "   - Pix Copia e Cola (qr_code): " . (!empty($recQr['qr_code']) ? 'SIM (' . strlen($recQr['qr_code']) . ' chars)' : 'NAO') . "\n";
    echo "   - QR Code Base64: " . (!empty($recQr['qr_code_base64']) ? 'SIM (' . strlen($recQr['qr_code_base64']) . ' chars)' : 'NAO') . "\n";
    echo "   - Ticket URL: " . (!empty($recQr['ticket_url']) ? 'SIM' : 'NAO') . "\n";

    // Cancelar localmente a recarga da Etapa A para nao confundir a Etapa B
    $recargaSvc->cancelarRecargaDoUsuario((int)$recQr['id'], $userId);

    // =========================================================================
    // ETAPA B — Order Pix com APRO + Webhook real via ngrok + Credito & Idempotencia
    // =========================================================================
    $_ENV['MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME'] = 'APRO';
    echo "\n[ETAPA B] Criando Order Pix com APRO no Sandbox (pacote inicial 75 LC)...\n";
    $recApro = $recargaSvc->criarRecarga($userId, [
        'pacote_codigo'      => 'inicial',
        'client_request_key' => 'sandbox_apro_' . $suffix,
    ]);
    $recAproId = (int)$recApro['id'];
    $createdRecargaIds[] = $recAproId;
    $recAproDb = $db->fetchOne('SELECT mp_order_id FROM financeiro_recargas WHERE id = ?', [$recAproId]);
    $mpOrderId = (string)($recAproDb['mp_order_id'] ?? '');
    if ($mpOrderId !== '') {
        $createdOrderIds[] = $mpOrderId;
    }

    echo "   - Order ID (APRO): {$mpOrderId}\n";
    echo "   - Status inicial: {$recApro['status']} (gateway: {$recApro['status_gateway']})\n";

    $webhookRealRecebido = false;
    $capturedReqId = null;

    if ($waitWebhook) {
        echo "   - Aguardando Webhook HTTP real do Mercado Pago Sandbox via tunel HTTPS (ate 240s)...\n";
        for ($w = 0; $w < 120; $w++) {
            $ev = $db->fetchOne(
                "SELECT id, request_id, assinatura_valida, status_processamento, mensagem
                 FROM financeiro_webhook_eventos
                 WHERE mp_order_id = ?
                   AND assinatura_valida = 1
                   AND status_processamento = 'processado'
                 ORDER BY id DESC LIMIT 1",
                [$mpOrderId]
            );
            $recAtual = $db->fetchOne('SELECT status, creditado, movimentacao_id FROM financeiro_recargas WHERE id = ?', [$recAproId]);
            if ($ev && $recAtual && $recAtual['status'] === 'aprovada' && (int)$recAtual['creditado'] === 1) {
                $webhookRealRecebido = true;
                $capturedReqId = (string)$ev['request_id'];
                echo "   - [REAL WEBHOOK RECEBIDO] Evento #{$ev['id']} (request_id={$capturedReqId}) validado por HMAC e creditado!\n";
                break;
            }
            sleep(2);
        }
    }

    // Caso nao tenha chegado via HTTP em modo offline ou antes do limite, faz consulta confirmatoria
    $orderStatus = $mpSvc->consultarOrder($mpOrderId);
    echo "   - Consulta confirmatoria GET /v1/orders/{id}: status_interno={$orderStatus['status_interno']} (gateway={$orderStatus['status_gateway']}/{$orderStatus['status_detail_gateway']})\n";

    $ts = (string)time();
    $manifest = MercadoPagoService::construirManifestoWebhook($mpOrderId, $capturedReqId ?: ('sandbox-req-new-' . $suffix), $ts);

    if ($webhookRealRecebido && $capturedReqId !== null && $capturedReqId !== '') {
        // Reenvio 1: mesmo x-request-id recebido do webhook real -> bloqueado como duplicado por event_key
        $sigSameReq = 'ts=' . $ts . ',v1=' . hash_hmac('sha256', MercadoPagoService::construirManifestoWebhook($mpOrderId, $capturedReqId, $ts), $webhookSecret);
        $whReplaySame = $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sigSameReq, 'X-Request-Id' => $capturedReqId],
            ['data_id' => $mpOrderId, 'type' => 'order'],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $mpOrderId]],
            "data.id={$mpOrderId}&type=order"
        );
        // Reenvio 2: novo x-request-id -> bloqueado como duplicado na transacao da recarga/carteira
        $newReqId = 'sandbox-req-new-' . $suffix;
        $sigNewReq = 'ts=' . $ts . ',v1=' . hash_hmac('sha256', MercadoPagoService::construirManifestoWebhook($mpOrderId, $newReqId, $ts), $webhookSecret);
        $whReplayNew = $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sigNewReq, 'X-Request-Id' => $newReqId],
            ['data_id' => $mpOrderId, 'type' => 'order'],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $mpOrderId]],
            "data.id={$mpOrderId}&type=order"
        );
        echo "   - Reenvio mesmo request-id: " . json_encode($whReplaySame) . "\n";
        echo "   - Reenvio novo request-id:  " . json_encode($whReplayNew) . "\n";
    } else {
        $reqFallback = 'sandbox-req-new-' . $suffix;
        $sigFallback = 'ts=' . $ts . ',v1=' . hash_hmac('sha256', MercadoPagoService::construirManifestoWebhook($mpOrderId, $reqFallback, $ts), $webhookSecret);
        $wh1 = $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sigFallback, 'X-Request-Id' => $reqFallback],
            ['data_id' => $mpOrderId, 'type' => 'order'],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $mpOrderId]],
            "data.id={$mpOrderId}&type=order"
        );
        $whReplaySame = $wh1;
        $whReplayNew = $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sigFallback, 'X-Request-Id' => $reqFallback],
            ['data_id' => $mpOrderId, 'type' => 'order'],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $mpOrderId]],
            "data.id={$mpOrderId}&type=order"
        );
        echo "   - Fallback webhook: " . json_encode($wh1) . "\n";
        echo "   - Reenvio:          " . json_encode($whReplayNew) . "\n";
    }

    $carteiraFinal = $carteiraSvc->obterCarteira($userId);
    $extrato = $carteiraSvc->listarExtrato($userId, 10, 0);
    $conc = $db->fetchOne(
        "SELECT COALESCE(SUM(CASE WHEN direcao = 'credito' THEN valor_lendacoins ELSE -valor_lendacoins END), 0.00) AS soma
         FROM carteira_movimentacoes WHERE usuario_id = ?",
        [$userId]
    );
    $somaConc = number_format((float)($conc['soma'] ?? 0), 2, '.', '');

    echo "\n[CONFERENCIA FINAL LOCAL (futlendas_dev)]\n";
    echo "   - Saldo final bets_carteira: {$carteiraFinal['saldo']} LendaCoins\n";
    echo "   - Soma do extrato (conciliacao): {$somaConc} LendaCoins (" . count($extrato) . " movimentacoes)\n";
    echo "   - Webhook HTTP real recebido: " . ($webhookRealRecebido ? 'SIM' : 'NAO') . "\n";
    echo "   - Etapa A retornou QR Code real: " . (!empty($recQr['qr_code']) && !empty($recQr['qr_code_base64']) ? 'SIM' : 'NAO') . "\n";

    $etapaAOk = !empty($recQr['qr_code']) && !empty($recQr['qr_code_base64']);
    $etapaBOk = $orderStatus['status_interno'] === 'aprovada'
        && $carteiraFinal['saldo'] === '85.00'
        && $somaConc === '85.00'
        && !empty($whReplaySame['duplicado'])
        && !empty($whReplayNew['duplicado']);

    if ($etapaAOk && $etapaBOk && (!$waitWebhook || $webhookRealRecebido)) {
        echo "\n[HOMOLOGACAO SANDBOX CONCLUIDA COM SUCESSO COMPLETO]\n";
    } else {
        echo "\n[HOMOLOGACAO PARCIAL] Etapa A QR=" . ($etapaAOk ? 'OK' : 'PENDENTE')
            . " | Etapa B=" . ($etapaBOk ? 'OK' : 'PENDENTE')
            . " | WebhookReal=" . ($webhookRealRecebido ? 'OK' : 'NAO') . "\n";
    }
} catch (Throwable $e) {
    $exitCode = 1;
    fwrite(STDERR, "[ERRO SANDBOX] " . $redactSecrets($e->getMessage()) . "\n");
} finally {
    $_ENV['MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME'] = $prevSandboxFirstName;

    if (!empty($createdRecargaIds)) {
        $phR = implode(',', array_fill(0, count($createdRecargaIds), '?'));
        $db->execute("DELETE FROM financeiro_webhook_eventos WHERE recarga_id IN ({$phR})", $createdRecargaIds);
    }
    if (!empty($createdOrderIds)) {
        $phO = implode(',', array_fill(0, count($createdOrderIds), '?'));
        $db->execute("DELETE FROM financeiro_webhook_eventos WHERE mp_order_id IN ({$phO})", $createdOrderIds);
    }
    if (!empty($createdReqIds)) {
        $phReq = implode(',', array_fill(0, count($createdReqIds), '?'));
        $db->execute("DELETE FROM financeiro_webhook_eventos WHERE request_id IN ({$phReq})", $createdReqIds);
    }
    if (!empty($createdUserIds)) {
        $phU = implode(',', array_fill(0, count($createdUserIds), '?'));
        $db->execute("DELETE FROM notificacoes WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM financeiro_recargas WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM carteira_movimentacoes WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM bets_carteira WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM usuarios WHERE id IN ({$phU})", $createdUserIds);
    }
}

exit($exitCode);
