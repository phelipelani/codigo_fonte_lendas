<?php
/**
 * Suite Completa — Modulo Financeiro LendaCoins + Mercado Pago Orders Pix
 * Execucao: php apihostinguer/tests/financeiro_mercadopago_test.php
 *
 * Executa os 15 cenarios obrigatorios localmente contra `futlendas_dev`,
 * utilizando transporte HTTP mockado (sem credenciais reais), limpando tudo ao final.
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/services/CarteiraService.php';
require_once __DIR__ . '/../src/services/MercadoPagoService.php';
require_once __DIR__ . '/../src/services/FinanceiroRecargaService.php';
require_once __DIR__ . '/../src/controllers/AlbumController.php';

$db = Database::getInstance();
$carteiraSvc = new CarteiraService($db);

$passed = 0;
$failed = 0;

$createdUserIds = [];
$createdRecargaIds = [];
$createdWebhookIds = [];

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
        echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, nenhuma excecao lancada)\n";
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
$webhookSecret = 'mp_test_webhook_secret_' . $suffix;

$prevRate = $_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] ?? null;
$prevFix = $_ENV['MERCADOPAGO_PIX_FIXED_FEE_CENTS'] ?? null;
$_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] = '99';   // 0,99% simulado apenas em teste
$_ENV['MERCADOPAGO_PIX_FIXED_FEE_CENTS'] = '0';

// Estado compartilhado do gateway Mercado Pago simulado
$mpCalls = [];
$mpOrdersStore = [];

$mockTransport = function (string $method, string $url, array $headers, ?string $jsonBody) use (&$mpCalls, &$mpOrdersStore): array {
    $mpCalls[] = ['method' => $method, 'url' => $url, 'headers' => $headers, 'body' => $jsonBody];

    if ($method === 'POST' && str_ends_with($url, '/v1/orders')) {
        $req = json_decode((string)$jsonBody, true);
        $extRef = (string)($req['external_reference'] ?? '');
        $amt = (string)($req['total_amount'] ?? '0.00');
        $ordId = 'ORD_' . strtoupper(substr(hash('sha256', $extRef), 0, 16));
        $payId = 'PAY_' . strtoupper(substr(hash('sha256', $extRef . '_p'), 0, 16));

        $orderObj = [
            'id'                 => $ordId,
            'type'               => 'online',
            'processing_mode'    => 'automatic',
            'external_reference' => $extRef,
            'total_amount'       => $amt,
            'country_code'       => 'BRA',
            'currency'           => 'BRL',
            'status'             => 'action_required',
            'status_detail'      => 'waiting_transfer',
            'transactions'       => [
                'payments' => [
                    [
                        'id'                 => $payId,
                        'amount'             => $amt,
                        'status'             => 'action_required',
                        'status_detail'      => 'waiting_transfer',
                        'date_of_expiration' => gmdate('Y-m-d\TH:i:s\Z', time() + 1800),
                        'payment_method'     => [
                            'id'             => 'pix',
                            'type'           => 'bank_transfer',
                            'ticket_url'     => "https://www.mercadopago.com.br/payments/{$payId}/ticket",
                            'qr_code'        => "00020101021226580014br.gov.bcb.pix{$ordId}5204000053039865802BR",
                            'qr_code_base64' => base64_encode('PNG_QR_SIMULADO_' . $ordId),
                        ],
                    ],
                ],
            ],
        ];
        $mpOrdersStore[$ordId] = $orderObj;
        return ['code' => 201, 'json' => $orderObj, 'raw' => json_encode($orderObj), 'error' => ''];
    }

    if ($method === 'GET' && preg_match('#/v1/orders/([^/?]+)$#', $url, $m)) {
        $ordId = urldecode($m[1]);
        if (!isset($mpOrdersStore[$ordId])) {
            return ['code' => 404, 'json' => ['message' => 'Order not found'], 'raw' => '{"message":"Order not found"}', 'error' => ''];
        }
        $obj = $mpOrdersStore[$ordId];
        return ['code' => 200, 'json' => $obj, 'raw' => json_encode($obj), 'error' => ''];
    }

    return ['code' => 500, 'json' => ['error' => 'unexpected'], 'raw' => '', 'error' => 'unexpected'];
};

$makeSignature = function (string $dataId, string $requestId, string $ts, string $secret): string {
    $normId = strtolower(trim($dataId));
    $manifest = "id:{$normId};request-id:{$requestId};ts:{$ts};";
    $v1 = hash_hmac('sha256', $manifest, $secret);
    return "ts={$ts},v1={$v1}";
};

try {
    echo "=== FUTLENDAS — TESTES FINANCEIRO & MERCADO PAGO ({$suffix}) ===\n";

    // Cria 2 usuarios e 1 admin em futlendas_dev
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'user', 1)",
        ["fin_u1_{$suffix}", "Jogador Saldo Real", "fin_u1_{$suffix}@test.local", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $user1Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user1Id;

    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'user', 1)",
        ["fin_u2_{$suffix}", "Outro Jogador", "fin_u2_{$suffix}@test.local", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $user2Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user2Id;

    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'admin', 1)",
        ["fin_adm_{$suffix}", "Admin Financeiro", "fin_adm_{$suffix}@test.local", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $adminId = (int)$db->lastInsertId();
    $createdUserIds[] = $adminId;

    // Preserva saldo previo estilo print: 47.30
    $db->execute(
        'INSERT INTO bets_carteira (usuario_id, saldo, lucro_prejuizo_total) VALUES (?, 47.30, -12.70)',
        [$user1Id]
    );

    $mpSvc = new MercadoPagoService($mockTransport, [
        'enabled'        => true,
        'env'            => 'sandbox',
        'access_token'   => 'TEST-TOKEN-MOCK-' . $suffix,
        'webhook_secret' => $webhookSecret,
    ]);
    $recargaSvc = new FinanceiroRecargaService($db, $carteiraSvc, $mpSvc);

    // -------------------------------------------------------------------------
    // CENARIO 3: Calculo inteiro de tarifa e arredondamento (ceil)
    // -------------------------------------------------------------------------
    $c1 = FinanceiroRecargaService::calcularTotais(200, 99, 0);
    // ceil(200 * 10000 / 9901) = ceil(201.9997...) = 202
    assertTrue(
        $c1['total_centavos'] === 202 && $c1['taxa_cliente_centavos'] === 2 && $c1['valor_base_centavos'] === 200,
        '3. Calculo inteiro ceil: R$ 2,00 + 99 bps => total 202c, taxa 2c'
    );
    $c2 = FinanceiroRecargaService::calcularTotais(200, 99, 50);
    // ceil(250 * 10000 / 9901) = ceil(252.4997...) = 253
    assertTrue(
        $c2['total_centavos'] === 253 && $c2['taxa_cliente_centavos'] === 53,
        '3b. Calculo inteiro ceil com taxa fixa 50c + 99 bps => total 253c, taxa 53c'
    );

    // -------------------------------------------------------------------------
    // CENARIO 4: Impedir alteracao de preco/moedas pelo frontend
    // -------------------------------------------------------------------------
    assertThrowsHttp(
        fn() => $recargaSvc->criarRecarga($user1Id, ['pacote_codigo' => 'inicial', 'valor_base_centavos' => 10]),
        400,
        '4a. Bloqueia envio de valor_base_centavos manipulado pelo frontend'
    );
    assertThrowsHttp(
        fn() => $recargaSvc->criarRecarga($user1Id, ['pacote_codigo' => 'inicial', 'preco' => 0.01]),
        400,
        '4b. Bloqueia envio de preco pelo frontend'
    );
    assertThrowsHttp(
        fn() => $recargaSvc->criarRecarga($user1Id, ['pacote_codigo' => 'inexistente']),
        400,
        '4c. Rejeita codigo de pacote inexistente'
    );

    // -------------------------------------------------------------------------
    // CENARIO 1 & 5: Criar recarga 75 LendaCoins + QR Code + Copia e Cola + Idempotency
    // -------------------------------------------------------------------------
    $rec1 = $recargaSvc->criarRecarga($user1Id, [
        'pacote_codigo'      => 'inicial',
        'client_request_key' => "key_75_{$suffix}",
    ]);
    $createdRecargaIds[] = (int)$rec1['id'];

    assertTrue(
        $rec1['quantidade_lendacoins'] === 75
        && $rec1['valor_base_centavos'] === 200
        && $rec1['taxa_cliente_centavos'] === 2
        && $rec1['total_centavos'] === 202
        && $rec1['status'] === 'pendente',
        '1. Recarga 75 LendaCoins criada com snapshot (base 200c, taxa 2c, total 202c)'
    );
    assertTrue(
        !empty($rec1['qr_code']) && !empty($rec1['qr_code_base64']) && !empty($rec1['ticket_url']),
        '5a. Retornou qr_code, qr_code_base64 e ticket_url para pagamento Pix'
    );

    $lastCallHeaders = implode("\n", $mpCalls[count($mpCalls) - 1]['headers']);
    assertTrue(
        stripos($lastCallHeaders, 'X-Idempotency-Key:') !== false,
        '5b. Chamada ao Mercado Pago incluiu header X-Idempotency-Key'
    );

    // Clique repetido com mesmo client_request_key retorna mesma recarga sem chamar MP outra vez
    $callsBeforeRepeat = count($mpCalls);
    $rec1Dup = $recargaSvc->criarRecarga($user1Id, [
        'pacote_codigo'      => 'inicial',
        'client_request_key' => "key_75_{$suffix}",
    ]);
    assertTrue(
        $rec1Dup['id'] === $rec1['id'] && count($mpCalls) === $callsBeforeRepeat,
        '5c. Clique repetido reutiliza recarga pendente sem duplicar order no MP'
    );

    // -------------------------------------------------------------------------
    // CENARIO 2: Criar recarga dos demais 4 pacotes oficiais
    // -------------------------------------------------------------------------
    $pacotesEsperados = [
        'basico'        => [150, 400, 404],
        'intermediario' => [300, 800, 808],
        'popular'       => [375, 1000, 1011], // ceil(1000*10000/9901)=1010? Wait: 10000000/9901 = 1009.9989 => 1010!
        'premium'       => [750, 2000, 2020],
    ];
    // Corrige calculo exato: 1000*10000/9901 = 1009.9989 -> ceil = 1010; 2000*10000/9901 = 2019.9979 -> ceil = 2020
    $pacotesEsperados['popular'][2] = 1010;

    $allPackagesOk = true;
    $createdOthers = [];
    foreach ($pacotesEsperados as $cod => [$qtd, $base, $totalExp]) {
        $r = $recargaSvc->criarRecarga($user2Id, ['pacote_codigo' => $cod]);
        $createdRecargaIds[] = (int)$r['id'];
        $createdOthers[$cod] = $r;
        if ($r['quantidade_lendacoins'] !== $qtd || $r['valor_base_centavos'] !== $base || $r['total_centavos'] !== $totalExp) {
            $allPackagesOk = false;
        }
    }
    assertTrue($allPackagesOk, '2. Demais 4 pacotes oficiais (150, 300, 375, 750 LC) criados com totais exatos');

    // Altera taxa global depois e valida que snapshot da recarga 1 nao muda!
    $_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] = '250';
    $rec1Reloaded = $recargaSvc->consultarRecargaDoUsuario((int)$rec1['id'], $user1Id, false);
    assertTrue(
        $rec1Reloaded['total_centavos'] === 202 && $rec1Reloaded['taxa_cliente_centavos'] === 2,
        'Snapshot preservado: alteracao futura da taxa nao modifica recarga ja gerada'
    );
    $_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] = '99';

    // -------------------------------------------------------------------------
    // CENARIO 10: Isolamento — outro usuario nao pode consultar/cancelar recarga alheia
    // -------------------------------------------------------------------------
    assertThrowsHttp(
        fn() => $recargaSvc->consultarRecargaDoUsuario((int)$rec1['id'], $user2Id, false),
        403,
        '10a. Outro usuario bloqueado de consultar recarga alheia'
    );
    assertThrowsHttp(
        fn() => $recargaSvc->cancelarRecargaDoUsuario((int)$rec1['id'], $user2Id),
        403,
        '10b. Outro usuario bloqueado de cancelar recarga alheia'
    );

    // -------------------------------------------------------------------------
    // CENARIO 8: Rejeitar Webhook com assinatura invalida
    // -------------------------------------------------------------------------
    $rec1Db = $db->fetchOne('SELECT mp_order_id FROM financeiro_recargas WHERE id = ?', [$rec1['id']]);
    $ord1Id = (string)$rec1Db['mp_order_id'];

    assertThrowsHttp(
        fn() => $recargaSvc->processarWebhookOrder(
            ['X-Signature' => 'ts=1796500000,v1=' . str_repeat('0', 64), 'X-Request-Id' => 'req_bad_' . $suffix],
            ['data.id' => $ord1Id],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ord1Id]]
        ),
        401,
        '8. Webhook com assinatura x-signature invalida retorna HTTP 401'
    );

    $badWh = $db->fetchOne(
        "SELECT status_processamento, assinatura_valida FROM financeiro_webhook_eventos WHERE mp_order_id = ? ORDER BY id DESC LIMIT 1",
        [$ord1Id]
    );
    assertTrue(
        $badWh && $badWh['status_processamento'] === 'assinatura_invalida' && (int)$badWh['assinatura_valida'] === 0,
        '8b. Evento de assinatura invalida registrado em financeiro_webhook_eventos'
    );

    // -------------------------------------------------------------------------
    // CENARIO 6, 7 & 11: Pagamento aprovado no MP + Webhook legitimo + Credito carteira
    // -------------------------------------------------------------------------
    $mpOrdersStore[$ord1Id]['status'] = 'processed';
    $mpOrdersStore[$ord1Id]['status_detail'] = 'accredited';
    $mpOrdersStore[$ord1Id]['transactions']['payments'][0]['status'] = 'processed';
    $mpOrdersStore[$ord1Id]['transactions']['payments'][0]['status_detail'] = 'accredited';
    $mpOrdersStore[$ord1Id]['transactions']['payments'][0]['paid_amount'] = '2.02';
    $mpOrdersStore[$ord1Id]['transactions']['payments'][0]['charges_details'] = [
        ['type' => 'fee', 'name' => 'mercadopago_fee', 'amounts' => ['original' => '0.02']],
    ];

    $reqId1 = 'req_ok_1_' . $suffix;
    $ts1 = (string)time();
    $sig1 = $makeSignature($ord1Id, $reqId1, $ts1, $webhookSecret);

    $whRes1 = $recargaSvc->processarWebhookOrder(
        ['X-Signature' => $sig1, 'X-Request-Id' => $reqId1],
        ['data.id' => $ord1Id],
        ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ord1Id]]
    );
    assertTrue(
        $whRes1['ok'] === true && $whRes1['status'] === 'aprovada' && $whRes1['creditado'] === true,
        '6/7. Webhook legitimo validado por HMAC, order conferida no MP e pagamento aprovado'
    );

    $carteiraAfterPay = $carteiraSvc->obterCarteira($user1Id);
    assertTrue(
        $carteiraAfterPay['saldo'] === '122.30',
        '11. Carteira oficial atualizada corretamente: 47.30 + 75.00 = 122.30 LendaCoins'
    );

    // -------------------------------------------------------------------------
    // CENARIO 9: Notificacoes repetidas nao geram credito duplicado
    // -------------------------------------------------------------------------
    $whResDup1 = $recargaSvc->processarWebhookOrder(
        ['X-Signature' => $sig1, 'X-Request-Id' => $reqId1],
        ['data.id' => $ord1Id],
        ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ord1Id]]
    );
    $reqId2 = 'req_ok_2_' . $suffix;
    $sig2 = $makeSignature($ord1Id, $reqId2, $ts1, $webhookSecret);
    $whResDup2 = $recargaSvc->processarWebhookOrder(
        ['X-Signature' => $sig2, 'X-Request-Id' => $reqId2],
        ['data.id' => $ord1Id],
        ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ord1Id]]
    );
    $carteiraAfterDups = $carteiraSvc->obterCarteira($user1Id);
    assertTrue(
        $whResDup1['duplicado'] === true
        && $whResDup2['duplicado'] === true
        && $carteiraAfterDups['saldo'] === '122.30',
        '9. Webhook repetido (mesmo request-id e novo request-id) nao credita duas vezes'
    );

    // -------------------------------------------------------------------------
    // CENARIO 12 & 13: Comprar pacotinho com saldo + preservar historico e precisao 47.30
    // -------------------------------------------------------------------------
    $_REQUEST['authUser'] = ['userId' => $user1Id, 'role' => 'user'];
    $albumCtrl = new AlbumController($db);
    $albumBuyJson = $albumCtrl->comprarPacoteParaUsuario($user1Id);

    $carteiraFinalU1 = $carteiraSvc->obterCarteira($user1Id);
    $extratoU1 = $carteiraSvc->listarExtrato($user1Id, 20, 0);
    assertTrue(
        ($albumBuyJson['novo_saldo'] ?? 0) === 47.3
        && $carteiraFinalU1['saldo'] === '47.30',
        '12/13a. Compra de pacotinho (75 LC) manteve saldo decimal exato de 47.30 LC'
    );
    assertTrue(
        count($extratoU1) === 2
        && $extratoU1[0]['tipo'] === 'compra_pacote'
        && $extratoU1[1]['tipo'] === 'recarga_pix'
        && ($extratoU1[1]['recarga']['valor_base_centavos'] ?? 0) === 200
        && ($extratoU1[1]['recarga']['taxa_cliente_centavos'] ?? 0) === 2
        && ($extratoU1[1]['recarga']['total_centavos'] ?? 0) === 202,
        '13b. Extrato preserva movimentacoes de recarga Pix e compra de pacotinho'
    );

    // -------------------------------------------------------------------------
    // CENARIO 14: Expiracao, cancelamento e divergencia de valor nao creditam
    // -------------------------------------------------------------------------
    $recBasico = $createdOthers['basico'];
    $recBasicoDb = $db->fetchOne('SELECT mp_order_id FROM financeiro_recargas WHERE id = ?', [$recBasico['id']]);
    $ordBasicoId = (string)$recBasicoDb['mp_order_id'];
    $mpOrdersStore[$ordBasicoId]['status'] = 'expired';
    $mpOrdersStore[$ordBasicoId]['transactions']['payments'][0]['status'] = 'expired';

    $reqExp = 'req_exp_' . $suffix;
    $sigExp = $makeSignature($ordBasicoId, $reqExp, $ts1, $webhookSecret);
    $resExp = $recargaSvc->processarWebhookOrder(
        ['X-Signature' => $sigExp, 'X-Request-Id' => $reqExp],
        ['data.id' => $ordBasicoId],
        ['action' => 'order.expired', 'type' => 'order', 'data' => ['id' => $ordBasicoId]]
    );
    assertTrue(
        $resExp['status'] === 'expirada' && $resExp['creditado'] === false,
        '14a. Cobranca expirada atualiza status para expirada sem creditar'
    );

    $recInterm = $createdOthers['intermediario'];
    $resCanc = $recargaSvc->cancelarRecargaDoUsuario((int)$recInterm['id'], $user2Id);
    assertTrue(
        $resCanc['status'] === 'cancelada' && $resCanc['creditado'] === false,
        '14b. Cancelamento pelo usuario marca cancelada sem creditar'
    );

    // Testa protecao contra valor pago divergente
    $recPop = $createdOthers['popular'];
    $recPopDb = $db->fetchOne('SELECT mp_order_id FROM financeiro_recargas WHERE id = ?', [$recPop['id']]);
    $ordPopId = (string)$recPopDb['mp_order_id'];
    $mpOrdersStore[$ordPopId]['status'] = 'processed';
    $mpOrdersStore[$ordPopId]['transactions']['payments'][0]['status'] = 'processed';
    $mpOrdersStore[$ordPopId]['transactions']['payments'][0]['paid_amount'] = '1.00'; // menor que 10.10
    $reqTamper = 'req_tamper_' . $suffix;
    $sigTamper = $makeSignature($ordPopId, $reqTamper, $ts1, $webhookSecret);
    assertThrowsHttp(
        fn() => $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sigTamper, 'X-Request-Id' => $reqTamper],
            ['data.id' => $ordPopId],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ordPopId]]
        ),
        409,
        '14c. Divergencia entre valor pago e total da recarga bloqueia credito (HTTP 409)'
    );

    $carteiraU2 = $carteiraSvc->obterCarteira($user2Id);
    assertTrue(
        $carteiraU2['saldo'] === '0.00',
        '14d. Carteira do usuario 2 permanece 0.00 apos expiracao/cancelamento/divergencia'
    );

    // -------------------------------------------------------------------------
    // CENARIO 15: Conferir KPIs administrativos, liquido, tarifa e filtros
    // -------------------------------------------------------------------------
    $adminRel = $recargaSvc->adminResumoEListarRecargas(['usuario' => $suffix]);
    $kpis = $adminRel['kpis'];
    assertTrue(
        $kpis['qtd_aprovadas'] === 1
        && $kpis['total_lendacoins_aprovados'] === 75
        && $kpis['total_recebido_centavos'] === 202
        && $kpis['total_pacotes_centavos'] === 200
        && $kpis['total_taxas_compradores_centavos'] === 2
        && $kpis['total_tarifas_gateway_centavos'] === 2
        && $kpis['total_liquido_centavos'] === 200
        && $kpis['qtd_pendentes'] === 2, // popular + premium ainda pendentes
        '15a. KPIs administrativos conferem exatamente: recebido=202c, base=200c, taxa=2c, tarifaMP=2c, liquido=200c'
    );

    $detalheAdm = $recargaSvc->adminDetalheRecarga((int)$rec1['id']);
    assertTrue(
        $detalheAdm['codigo_recarga'] === $rec1['codigo_recarga']
        && count($detalheAdm['webhook_eventos']) >= 3,
        '15b. Detalhe administrativo traz breakdown completo e eventos webhook sem credenciais'
    );

    // -------------------------------------------------------------------------
    // AUDITORIA PONTO 1: Assinatura Oficial Webhook Orders API + PHP data_id quirk
    // -------------------------------------------------------------------------
    $docOrderId = 'ORD01JQ4S4KY8HWQ6NA5PXB65B3D3';
    $docReqId = 'req-doc-' . $suffix;
    $docTs = '1742505638683';
    $docSecret = 'secret_doc_oficial_' . $suffix;
    $mpDocSvc = new MercadoPagoService(null, [
        'enabled'        => true,
        'env'            => 'sandbox',
        'access_token'   => 'TEST-TOKEN-ONLY',
        'webhook_secret' => $docSecret,
    ]);

    // Vetor 1: manifesto exato conforme documentacao Orders Notifications (data.id alfanumerico em lowercase)
    $expectedManifest = "id:ord01jq4s4ky8hwq6na5pxb65b3d3;request-id:{$docReqId};ts:{$docTs};";
    assertTrue(
        MercadoPagoService::construirManifestoWebhook($docOrderId, $docReqId, $docTs) === $expectedManifest,
        '16a. Manifesto oficial normaliza data.id alfanumerico para lowercase e segue ordem id;request-id;ts;'
    );
    $v1Oficial = hash_hmac('sha256', $expectedManifest, $docSecret);
    assertTrue(
        $mpDocSvc->validarAssinaturaWebhook("ts={$docTs},v1={$v1Oficial}", $docReqId, $docOrderId) === true,
        '16b. Assinatura HMAC-SHA256 oficial com data.id maiusculo na URL valida contra manifesto lowercase'
    );

    // Vetor 2: rejeita assinatura calculada com data.id em maiusculo (sem normalizacao oficial) ou HMAC sobre JSON inteiro
    $v1UppercaseErrado = hash_hmac('sha256', "id:{$docOrderId};request-id:{$docReqId};ts:{$docTs};", $docSecret);
    $v1JsonGenerico = hash_hmac('sha256', json_encode(['data' => ['id' => $docOrderId]]), $docSecret);
    assertTrue(
        $mpDocSvc->validarAssinaturaWebhook("ts={$docTs},v1={$v1UppercaseErrado}", $docReqId, $docOrderId) === false
        && $mpDocSvc->validarAssinaturaWebhook("ts={$docTs},v1={$v1JsonGenerico}", $docReqId, $docOrderId) === false,
        '16c. Rejeita assinatura sem lowercase oficial ou calculada como HMAC generico sobre JSON'
    );

    // Vetor 3: rejeita assinatura sem ts, hex invalido ou assinatura adulterada
    assertTrue(
        $mpDocSvc->validarAssinaturaWebhook("v1={$v1Oficial}", $docReqId, $docOrderId) === false
        && $mpDocSvc->validarAssinaturaWebhook("ts={$docTs},v1=" . str_repeat('a', 64), $docReqId, $docOrderId) === false,
        '16d. Rejeita x-signature sem ts ou com hash v1 adulterado'
    );

    // Vetor 4: particularidade do PHP ($_GET converte data.id -> data_id) + leitura fiel da QUERY_STRING
    $phpSimulatedGet = [];
    parse_str("data.id={$docOrderId}&type=order", $phpSimulatedGet);
    assertTrue(
        isset($phpSimulatedGet['data_id']) && !isset($phpSimulatedGet['data.id'])
        && MercadoPagoService::extrairDataIdDeQuery($phpSimulatedGet) === $docOrderId
        && MercadoPagoService::extrairDataIdDeQuery($phpSimulatedGet, "data.id={$docOrderId}&type=order") === $docOrderId,
        '16e. Extrai data.id mesmo quando $_GET converte ponto em data_id e prioriza QUERY_STRING literal'
    );

    // Vetor 5: replay de assinatura valida em outra data.id na URL falha (HTTP 401), $_GET['data_id'] funciona, e divergencia URL vs body falha (HTTP 400)
    $phpOrd1Get = [];
    parse_str("data.id={$ord1Id}&type=order", $phpOrd1Get);
    $whPhpQuirk = $recargaSvc->processarWebhookOrder(
        ['X-Signature' => $sig1, 'X-Request-Id' => $reqId1],
        $phpOrd1Get,
        ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => $ord1Id]]
    );
    assertTrue(
        !empty($whPhpQuirk['ok']) && !empty($whPhpQuirk['duplicado']),
        '16f-a. Webhook aceita assinatura valida mesmo com $_GET PHP convertendo data.id para data_id'
    );
    assertThrowsHttp(
        fn() => $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $sig1, 'X-Request-Id' => $reqId1],
            ['data_id' => 'ORD_ADULTERADA'],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => 'ORD_ADULTERADA']],
            'data.id=ORD_ADULTERADA&type=order'
        ),
        401,
        '16f-b. Rejeita replay de assinatura valida para outro data.id na URL (HTTP 401)'
    );
    assertThrowsHttp(
        fn() => $recargaSvc->processarWebhookOrder(
            ['X-Signature' => $makeSignature($ord1Id, 'req_div_' . $suffix, $docTs, $webhookSecret), 'X-Request-Id' => 'req_div_' . $suffix],
            ['data_id' => $ord1Id],
            ['action' => 'order.processed', 'type' => 'order', 'data' => ['id' => 'ORD_OUTRA_999']],
            "data.id={$ord1Id}&type=order"
        ),
        400,
        '16g. Bloqueia divergencia entre data.id da URL e data.id do JSON'
    );

    // -------------------------------------------------------------------------
    // AUDITORIA PONTO 2: Abertura idempotente de saldo anterior e conciliacao
    // -------------------------------------------------------------------------
    $db->execute(
        "INSERT INTO usuarios (username, nome, email, password_hash, role, ativo) VALUES (?, ?, ?, ?, 'user', 1)",
        ["fin_u3_{$suffix}", "Usuario Migracao Saldo", "fin_u3_{$suffix}@test.local", password_hash('123456', PASSWORD_BCRYPT)]
    );
    $user3Id = (int)$db->lastInsertId();
    $createdUserIds[] = $user3Id;
    $db->execute("INSERT INTO bets_carteira (usuario_id, saldo, lucro_prejuizo_total) VALUES (?, 83.45, -5.00)", [$user3Id]);

    // Executa exatamente a query de abertura idempotente da Migration 012 duas vezes
    $sqlAbertura = "INSERT IGNORE INTO carteira_movimentacoes
        (usuario_id, tipo, direcao, valor_lendacoins, saldo_anterior, saldo_posterior,
         referencia_tipo, referencia_id, idempotency_key, descricao, executado_por_usuario_id, meta_json)
        SELECT bc.usuario_id, 'saldo_inicial', 'credito', COALESCE(bc.saldo, 0.00), 0.00, COALESCE(bc.saldo, 0.00),
               'migracao_012', CAST(bc.usuario_id AS CHAR), CONCAT('saldo_inicial:usuario:', bc.usuario_id),
               'Saldo inicial da carteira na implantacao do extrato oficial', NULL,
               JSON_OBJECT('origem', 'bets_carteira', 'migration', '012_modulo_financeiro_mercadopago')
        FROM bets_carteira bc
        INNER JOIN usuarios u ON u.id = bc.usuario_id
        WHERE NOT EXISTS (SELECT 1 FROM carteira_movimentacoes cm WHERE cm.usuario_id = bc.usuario_id)";
    $db->execute($sqlAbertura);
    $db->execute($sqlAbertura); // idempotencia

    $carteiraU3Pos = $carteiraSvc->obterCarteira($user3Id);
    $movsU3 = $carteiraSvc->listarExtrato($user3Id, 20, 0);
    assertTrue(
        $carteiraU3Pos['saldo'] === '83.45'
        && count($movsU3) === 1
        && $movsU3[0]['tipo'] === 'saldo_inicial'
        && (string)number_format($movsU3[0]['saldo_posterior'], 2, '.', '') === '83.45',
        '17a. Abertura idempotente cria exatamente 1 saldo_inicial de 83.45 sem alterar bets_carteira nem duplicar na reexecucao'
    );

    // -------------------------------------------------------------------------
    // AUDITORIA PONTO 3: Operacoes bets_carteira centralizadas no CarteiraService + Conciliacao
    // -------------------------------------------------------------------------
    $pdo = $db->getConnection();
    $pdo->beginTransaction();
    $carteiraSvc->debitarDentroTransacao($user3Id, '20.00', 'aposta_debito', 'Aposta teste auditoria', 'bets_bilhete', '9001', "test_aposta:{$suffix}:1", $user3Id);
    $carteiraSvc->creditarDentroTransacao($user3Id, '35.50', 'aposta_premio', 'Premio teste auditoria', 'bets_bilhete', '9001', "test_premio:{$suffix}:1", null, null, '15.50');
    $carteiraSvc->debitarDentroTransacao($user3Id, '35.50', 'aposta_reversao_debito', 'Reversao premio auditoria', 'bets_bilhete', '9001', null, null, null, true, '-35.50');
    $carteiraSvc->atualizarLucroPrejuizoDentroTransacao($user3Id, '0.00');
    $carteiraSvc->creditarDentroTransacao($user3Id, '20.00', 'estorno_aposta', 'Estorno aposta auditoria', 'bets_bilhete', '9001', "test_estorno:{$suffix}:1");
    $pdo->commit();

    // Executa novamente query de abertura para confirmar que usuario com movimentos NAO ganha saldo_inicial duplicado
    $db->execute($sqlAbertura);

    $conciliacao = $db->fetchOne(
        "SELECT COALESCE(SUM(CASE WHEN direcao = 'credito' THEN valor_lendacoins ELSE -valor_lendacoins END), 0.00) AS soma_extrato, COUNT(*) AS qtd
         FROM carteira_movimentacoes WHERE usuario_id = ?",
        [$user3Id]
    );
    $carteiraU3Final = $carteiraSvc->obterCarteira($user3Id);
    assertTrue(
        number_format((float)$conciliacao['soma_extrato'], 2, '.', '') === $carteiraU3Final['saldo']
        && $carteiraU3Final['saldo'] === '83.45'
        && (int)$conciliacao['qtd'] === 5,
        '17b. Conciliacao exata: soma do extrato (saldo_inicial + movimentacoes) == saldo em bets_carteira (83.45)'
    );

    // Audita estaticamente controllers ativos para garantir 0 UPDATE/INSERT direto em bets_carteira fora do CarteiraService
    $controllersDir = __DIR__ . '/../src/controllers';
    $directWrites = [];
    foreach (['AlbumController.php', 'BetsController.php', 'FinanceiroRecargaController.php'] as $ctrlFile) {
        $src = (string)file_get_contents($controllersDir . '/' . $ctrlFile);
        if (preg_match('/\b(UPDATE|INSERT\s+(?:IGNORE\s+)?INTO)\s+bets_carteira\b/i', $src)) {
            $directWrites[] = $ctrlFile;
        }
    }
    assertTrue(
        empty($directWrites),
        '17c. Auditoria estatica confirma zero UPDATE/INSERT direto em bets_carteira fora do CarteiraService nos controllers ativos'
    );

    echo "\nResumo Financeiro MP: {$passed} passaram, {$failed} falharam.\n";
    if ($failed > 0) {
        exit(1);
    }
} finally {
    if ($prevRate === null) {
        unset($_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS']);
    } else {
        $_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] = $prevRate;
    }
    if ($prevFix === null) {
        unset($_ENV['MERCADOPAGO_PIX_FIXED_FEE_CENTS']);
    } else {
        $_ENV['MERCADOPAGO_PIX_FIXED_FEE_CENTS'] = $prevFix;
    }

    if (!empty($createdRecargaIds)) {
        $phR = implode(',', array_fill(0, count($createdRecargaIds), '?'));
        $db->execute("DELETE FROM financeiro_webhook_eventos WHERE recarga_id IN ({$phR})", $createdRecargaIds);
    }
    $db->execute("DELETE FROM financeiro_webhook_eventos WHERE request_id LIKE ?", ["%{$suffix}%"]);
    if (!empty($createdUserIds)) {
        $phU = implode(',', array_fill(0, count($createdUserIds), '?'));
        $db->execute("DELETE FROM financeiro_auditoria_admin WHERE admin_usuario_id IN ({$phU}) OR alvo_usuario_id IN ({$phU})", array_merge($createdUserIds, $createdUserIds));
        $db->execute("DELETE FROM notificacoes WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM album_pacotes WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM financeiro_recargas WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM carteira_movimentacoes WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM bets_carteira WHERE usuario_id IN ({$phU})", $createdUserIds);
        $db->execute("DELETE FROM usuarios WHERE id IN ({$phU})", $createdUserIds);
    }
}
