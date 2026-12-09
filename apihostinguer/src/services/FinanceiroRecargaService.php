<?php
/**
 * Servico de Recargas de LendaCoins via Pix (Mercado Pago Orders v1)
 * Arquivo: src/services/FinanceiroRecargaService.php
 *
 * Responsavel por:
 * - Tabela oficial de pacotes (somente backend define moedas e preco-base)
 * - Calculo inteiro de tarifa repassada ao comprador com snapshot imutavel
 * - Criacao, consulta, cancelamento e sincronizacao de recargas
 * - Processamento idempotente de Webhooks + credito unico na carteira oficial (`bets_carteira`)
 * - Relatorios e KPIs administrativos
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/CarteiraService.php';
require_once __DIR__ . '/MercadoPagoService.php';

class FinanceiroRecargaService
{
    /**
     * Regra economica oficial: 75 LendaCoins = R$ 2,00 (sem bonus nesta versao).
     */
    public const PACOTES = [
        'inicial' => [
            'codigo'                => 'inicial',
            'nome'                  => 'Inicial',
            'quantidade_lendacoins' => 75,
            'valor_base_centavos'   => 200,
            'ordem'                 => 1,
        ],
        'basico' => [
            'codigo'                => 'basico',
            'nome'                  => 'Básico',
            'quantidade_lendacoins' => 150,
            'valor_base_centavos'   => 400,
            'ordem'                 => 2,
        ],
        'intermediario' => [
            'codigo'                => 'intermediario',
            'nome'                  => 'Intermediário',
            'quantidade_lendacoins' => 300,
            'valor_base_centavos'   => 800,
            'ordem'                 => 3,
        ],
        'popular' => [
            'codigo'                => 'popular',
            'nome'                  => 'Popular',
            'quantidade_lendacoins' => 375,
            'valor_base_centavos'   => 1000,
            'ordem'                 => 4,
        ],
        'premium' => [
            'codigo'                => 'premium',
            'nome'                  => 'Premium',
            'quantidade_lendacoins' => 750,
            'valor_base_centavos'   => 2000,
            'ordem'                 => 5,
        ],
    ];

    private Database $db;
    private CarteiraService $carteiraService;
    private MercadoPagoService $mpService;

    public function __construct(
        ?Database $db = null,
        ?CarteiraService $carteiraService = null,
        ?MercadoPagoService $mpService = null
    ) {
        $this->db = $db ?? Database::getInstance();
        $this->carteiraService = $carteiraService ?? new CarteiraService($this->db);
        $this->mpService = $mpService ?? new MercadoPagoService();
    }

    /**
     * Formula inteira oficial de repasse de tarifa:
     * total_centavos = ceil((valor_base_centavos + taxa_fixa_centavos) * 10000 / (10000 - taxa_bps))
     * taxa_cliente_centavos = total_centavos - valor_base_centavos
     */
    public static function calcularTotais(int $valorBaseCentavos, int $taxaBps, int $taxaFixaCentavos): array
    {
        if ($valorBaseCentavos <= 0) {
            throw new HttpError('Valor-base do pacote invalido.', 400);
        }
        if ($taxaBps < 0 || $taxaBps >= 10000) {
            throw new HttpError('Configuracao de taxa percentual (BPS) invalida.', 500);
        }
        if ($taxaFixaCentavos < 0) {
            throw new HttpError('Configuracao de taxa fixa em centavos invalida.', 500);
        }

        $numerador = ($valorBaseCentavos + $taxaFixaCentavos) * 10000;
        $denominador = 10000 - $taxaBps;
        // Divisao inteira com teto (ceil) sem ponto flutuante
        $totalCentavos = intdiv($numerador + $denominador - 1, $denominador);
        $taxaClienteCentavos = $totalCentavos - $valorBaseCentavos;

        return [
            'valor_base_centavos'         => $valorBaseCentavos,
            'taxa_bps_snapshot'           => $taxaBps,
            'taxa_fixa_centavos_snapshot' => $taxaFixaCentavos,
            'taxa_cliente_centavos'       => $taxaClienteCentavos,
            'total_centavos'              => $totalCentavos,
        ];
    }

    public function getTaxaConfigAtual(): array
    {
        $bps = max(0, (int)($_ENV['MERCADOPAGO_PIX_FEE_RATE_BPS'] ?? 0));
        $fixa = max(0, (int)($_ENV['MERCADOPAGO_PIX_FIXED_FEE_CENTS'] ?? 0));
        return ['taxa_bps' => $bps, 'taxa_fixa_centavos' => $fixa];
    }

    public function listarPacotes(): array
    {
        $taxa = $this->getTaxaConfigAtual();
        $pacotes = [];
        foreach (self::PACOTES as $p) {
            $calc = self::calcularTotais($p['valor_base_centavos'], $taxa['taxa_bps'], $taxa['taxa_fixa_centavos']);
            $pacotes[] = [
                'codigo'                => $p['codigo'],
                'nome'                  => $p['nome'],
                'quantidade_lendacoins' => $p['quantidade_lendacoins'],
                'valor_base_centavos'   => $calc['valor_base_centavos'],
                'taxa_cliente_centavos' => $calc['taxa_cliente_centavos'],
                'total_centavos'        => $calc['total_centavos'],
                'taxa_bps'              => $calc['taxa_bps_snapshot'],
                'taxa_fixa_centavos'    => $calc['taxa_fixa_centavos_snapshot'],
                'moeda'                 => 'BRL',
            ];
        }

        return [
            'pix_habilitado' => $this->mpService->isEnabled(),
            'ambiente'       => $this->mpService->getEnvironment(),
            'moeda'          => 'BRL',
            'pacotes'        => $pacotes,
        ];
    }

    /**
     * Cria uma nova recarga Pix para o usuario autenticado.
     * Preco e quantidade sao resolvidos exclusivamente pelo servidor.
     */
    public function criarRecarga(int $usuarioId, array $input): array
    {
        // Bloqueia explicitamente tentativas de manipulacao de preco/quantidade pelo cliente
        foreach (['valor', 'valor_base', 'valor_base_centavos', 'total', 'total_centavos', 'preco', 'quantidade_lendacoins', 'lenda_coins', 'taxa_cliente_centavos'] as $forb) {
            if (array_key_exists($forb, $input)) {
                throw new HttpError('Preco e quantidade de moedas sao definidos exclusivamente pelo servidor.', 400);
            }
        }

        $pacoteCodigo = strtolower(trim((string)($input['pacote_codigo'] ?? $input['pacote'] ?? '')));
        if ($pacoteCodigo === '' || !isset(self::PACOTES[$pacoteCodigo])) {
            throw new HttpError('Pacote de LendaCoins invalido.', 400);
        }

        if (!$this->mpService->isEnabled()) {
            throw new HttpError('Pagamento Pix via Mercado Pago nao esta habilitado no momento.', 503);
        }

        $usuario = $this->db->fetchOne(
            'SELECT id, username, email, ativo FROM usuarios WHERE id = ? LIMIT 1',
            [$usuarioId]
        );
        if (!$usuario || empty($usuario['ativo'])) {
            throw new HttpError('Conta de usuario nao encontrada ou inativa.', 404);
        }

        // Expira pendentes vencidas do usuario antes de verificar duplicidade
        $this->expirarRecargasVencidasDoUsuario($usuarioId);

        $pacote = self::PACOTES[$pacoteCodigo];
        $taxa = $this->getTaxaConfigAtual();
        $calc = self::calcularTotais($pacote['valor_base_centavos'], $taxa['taxa_bps'], $taxa['taxa_fixa_centavos']);

        $clientKeyRaw = trim((string)($input['client_request_key'] ?? ''));
        if ($clientKeyRaw !== '') {
            if (!preg_match('/^[A-Za-z0-9_.:-]{8,80}$/', $clientKeyRaw)) {
                throw new HttpError('Chave de requisicao invalida.', 400);
            }
            $idempotencyKey = "user_{$usuarioId}_" . hash('sha256', $clientKeyRaw);
            $existenteIdem = $this->db->fetchOne(
                'SELECT * FROM financeiro_recargas WHERE idempotency_key = ? AND usuario_id = ? LIMIT 1',
                [$idempotencyKey, $usuarioId]
            );
            if ($existenteIdem && in_array($existenteIdem['status'], ['pendente', 'aprovada'], true)) {
                return $this->formatRecargaPublica($existenteIdem);
            }
        } else {
            // Previne cliques repetidos acidentais nos ultimos 25s para o mesmo pacote com mesma tarifa
            $recente = $this->db->fetchOne(
                "SELECT * FROM financeiro_recargas
                 WHERE usuario_id = ?
                   AND pacote_codigo = ?
                   AND total_centavos = ?
                   AND status = 'pendente'
                   AND criado_em >= DATE_SUB(NOW(), INTERVAL 25 SECOND)
                   AND (expira_em IS NULL OR expira_em > NOW())
                 ORDER BY id DESC
                 LIMIT 1",
                [$usuarioId, $pacote['codigo'], $calc['total_centavos']]
            );
            if ($recente) {
                return $this->formatRecargaPublica($recente);
            }
            $idempotencyKey = 'fl_rec_' . bin2hex(random_bytes(16));
        }

        $codigoRecarga = 'REC-' . strtoupper(bin2hex(random_bytes(5)));
        $externalReference = 'futlendas_rec_' . $usuarioId . '_' . bin2hex(random_bytes(8));
        $expiraPadrao = date('Y-m-d H:i:s', strtotime('+30 minutes'));
        $ambiente = $this->mpService->getEnvironment();

        // Insere registro inicial ANTES da chamada externa ao gateway (nunca segura transacao aberta em I/O HTTP)
        $this->db->execute(
            "INSERT INTO financeiro_recargas
             (codigo_recarga, usuario_id, pacote_codigo, pacote_nome, quantidade_lendacoins,
              valor_base_centavos, taxa_bps_snapshot, taxa_fixa_centavos_snapshot, taxa_cliente_centavos, total_centavos,
              moeda, gateway, ambiente, external_reference, idempotency_key, status, expira_em)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'BRL', 'mercadopago', ?, ?, ?, 'criada', ?)",
            [
                $codigoRecarga,
                $usuarioId,
                $pacote['codigo'],
                $pacote['nome'],
                $pacote['quantidade_lendacoins'],
                $calc['valor_base_centavos'],
                $calc['taxa_bps_snapshot'],
                $calc['taxa_fixa_centavos_snapshot'],
                $calc['taxa_cliente_centavos'],
                $calc['total_centavos'],
                $ambiente,
                $externalReference,
                $idempotencyKey,
                $expiraPadrao,
            ]
        );
        $recargaId = (int)$this->db->lastInsertId();

        $payerEmail = !empty($usuario['email']) && filter_var($usuario['email'], FILTER_VALIDATE_EMAIL)
            ? $usuario['email']
            : "usuario{$usuarioId}@futlendas.com.br";

        try {
            $order = $this->mpService->criarOrderPix([
                'total_centavos'     => $calc['total_centavos'],
                'external_reference' => $externalReference,
                'description'        => "FutLendas {$pacote['quantidade_lendacoins']} LendaCoins ({$pacote['nome']})",
                'payer_email'        => $payerEmail,
                'payer_first_name'   => $usuario['username'] ?? 'Jogador',
                'expiration_time'    => 'PT30M',
            ], $idempotencyKey);
        } catch (Throwable $e) {
            $this->db->execute(
                "UPDATE financeiro_recargas SET status = 'erro_criacao', status_gateway = 'error' WHERE id = ?",
                [$recargaId]
            );
            throw $e;
        }

        $expiraFinal = $order['expira_em'] ?: $expiraPadrao;
        $statusInicial = in_array($order['status_interno'], ['expirada', 'cancelada', 'rejeitada'], true)
            ? $order['status_interno']
            : 'pendente';

        $this->db->execute(
            'UPDATE financeiro_recargas
             SET mp_order_id = ?, mp_payment_id = ?, status = ?, status_gateway = ?, status_detail_gateway = ?,
                 qr_code = ?, qr_code_base64 = ?, ticket_url = ?, expira_em = ?,
                 tarifa_gateway_centavos = ?, valor_liquido_centavos = ?
             WHERE id = ?',
            [
                $order['mp_order_id'],
                $order['mp_payment_id'],
                $statusInicial,
                $order['status_gateway'],
                $order['status_detail_gateway'],
                $order['qr_code'],
                $order['qr_code_base64'],
                $order['ticket_url'],
                $expiraFinal,
                $order['tarifa_gateway_centavos'],
                $order['valor_liquido_centavos'],
                $recargaId,
            ]
        );

        // Caso rarissimo de aprovacao instantanea ja na criacao
        if ($order['status_interno'] === 'aprovada') {
            $this->aplicarEstadoOrder($recargaId, $order);
        }

        $atualizada = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1', [$recargaId]);
        return $this->formatRecargaPublica($atualizada);
    }

    public function listarRecargasDoUsuario(int $usuarioId, int $limit = 30): array
    {
        $this->expirarRecargasVencidasDoUsuario($usuarioId);
        $limit = max(1, min(100, $limit));
        $rows = $this->db->fetchAll(
            "SELECT * FROM financeiro_recargas WHERE usuario_id = ? ORDER BY id DESC LIMIT {$limit}",
            [$usuarioId]
        );
        return array_map(fn($r) => $this->formatRecargaPublica($r), $rows);
    }

    public function consultarRecargaDoUsuario(int $recargaId, int $usuarioId, bool $syncGateway = false): array
    {
        $recarga = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1', [$recargaId]);
        if (!$recarga) {
            throw new HttpError('Recarga nao encontrada.', 404);
        }
        if ((int)$recarga['usuario_id'] !== $usuarioId) {
            throw new HttpError('Voce nao tem permissao para consultar esta recarga.', 403);
        }

        $recarga = $this->marcarExpiradaSeNecessario($recarga);

        if ($syncGateway && $recarga['status'] === 'pendente' && !empty($recarga['mp_order_id']) && $this->mpService->isEnabled()) {
            try {
                $order = $this->mpService->consultarOrder((string)$recarga['mp_order_id']);
                $this->aplicarEstadoOrder($recargaId, $order);
                $recarga = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1', [$recargaId]);
            } catch (Throwable $e) {
                error_log('[FinanceiroRecargaService] Sync warning recarga=' . $recargaId . ': ' . $e->getMessage());
            }
        }

        return $this->formatRecargaPublica($recarga);
    }

    public function cancelarRecargaDoUsuario(int $recargaId, int $usuarioId): array
    {
        $recarga = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1', [$recargaId]);
        if (!$recarga) {
            throw new HttpError('Recarga nao encontrada.', 404);
        }
        if ((int)$recarga['usuario_id'] !== $usuarioId) {
            throw new HttpError('Voce nao tem permissao para cancelar esta recarga.', 403);
        }
        if (!in_array($recarga['status'], ['criada', 'pendente'], true)) {
            throw new HttpError('Somente recargas pendentes podem ser canceladas.', 409);
        }

        $this->db->execute(
            "UPDATE financeiro_recargas SET status = 'cancelada', status_gateway = 'cancelled' WHERE id = ? AND status IN ('criada', 'pendente')",
            [$recargaId]
        );
        $atual = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1', [$recargaId]);
        return $this->formatRecargaPublica($atual);
    }

    /**
     * Processa notificacao Webhook do Mercado Pago (Orders v1).
     */
    public function processarWebhookOrder(array $headers, array $query, array $body, ?string $rawQueryString = null): array
    {
        $normalizedHeaders = [];
        foreach ($headers as $k => $v) {
            $normalizedHeaders[strtolower((string)$k)] = is_array($v) ? (string)($v[0] ?? '') : (string)$v;
        }

        $xSignature = $normalizedHeaders['x-signature'] ?? ($_SERVER['HTTP_X_SIGNATURE'] ?? null);
        $xRequestId = $normalizedHeaders['x-request-id'] ?? ($_SERVER['HTTP_X_REQUEST_ID'] ?? null);

        // Regra oficial MP + particularidade do PHP (`data.id` -> `data_id` em $_GET)
        $dataIdFromUrl = MercadoPagoService::extrairDataIdDeQuery($query, $rawQueryString);
        $dataIdFromBodyRaw = $body['data']['id'] ?? null;
        $dataIdFromBody = $dataIdFromBodyRaw !== null && trim((string)$dataIdFromBodyRaw) !== ''
            ? trim((string)$dataIdFromBodyRaw)
            : null;

        // Validacao HMAC-SHA256 oficial usa estritamente `data.id` dos query params na construcao do manifesto
        $sigValida = $this->mpService->validarAssinaturaWebhook($xSignature, $xRequestId, $dataIdFromUrl);
        $payloadSafe = json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);

        $orderIdAudit = $dataIdFromUrl ?? $dataIdFromBody;

        if (!$sigValida) {
            $invalidKey = 'invalid_' . hash('sha256', ($xRequestId ?? '') . '|' . ($orderIdAudit ?? '') . '|' . ($payloadSafe ?? '') . '|' . microtime(true));
            $this->db->execute(
                "INSERT INTO financeiro_webhook_eventos
                 (event_key, request_id, action, topic, mp_order_id, assinatura_valida, status_processamento, mensagem, payload_json, processado_em)
                 VALUES (?, ?, ?, ?, ?, 0, 'assinatura_invalida', 'Assinatura x-signature invalida', ?, NOW())",
                [
                    $invalidKey,
                    $xRequestId,
                    trim((string)($body['action'] ?? ($query['action'] ?? ''))) ?: null,
                    trim((string)($body['type'] ?? $body['topic'] ?? ($query['type'] ?? $query['topic'] ?? 'order'))),
                    $orderIdAudit,
                    $payloadSafe,
                ]
            );
            throw new HttpError('Assinatura do webhook invalida.', 401);
        }

        if ($dataIdFromUrl !== null && $dataIdFromBody !== null && strcasecmp($dataIdFromUrl, $dataIdFromBody) !== 0) {
            throw new HttpError('Divergencia entre data.id da URL e do corpo.', 400);
        }

        $dataIdStr = $dataIdFromUrl ?? $dataIdFromBody;
        if ($dataIdStr === null || $dataIdStr === '') {
            throw new HttpError('Parametro data.id obrigatorio no webhook.', 400);
        }

        $action = trim((string)($body['action'] ?? ($query['action'] ?? '')));
        $topic = trim((string)($body['type'] ?? $body['topic'] ?? ($query['type'] ?? $query['topic'] ?? 'order')));

        $eventKeySource = ($xRequestId !== null && trim($xRequestId) !== '')
            ? "mp_req:{$xRequestId}:{$dataIdStr}:{$action}"
            : 'mp_hash:' . hash('sha256', "{$dataIdStr}|{$action}|{$topic}|{$payloadSafe}");
        $eventKey = mb_substr($eventKeySource, 0, 160);

        $jaEvento = $this->db->fetchOne(
            "SELECT id, status_processamento, recarga_id FROM financeiro_webhook_eventos WHERE event_key = ? LIMIT 1",
            [$eventKey]
        );
        if ($jaEvento && $jaEvento['status_processamento'] === 'processado') {
            return [
                'ok'         => true,
                'duplicado'  => true,
                'recarga_id' => $jaEvento['recarga_id'] ? (int)$jaEvento['recarga_id'] : null,
            ];
        }

        if (!$jaEvento) {
            $this->db->execute(
                "INSERT INTO financeiro_webhook_eventos
                 (event_key, request_id, action, topic, mp_order_id, assinatura_valida, status_processamento, payload_json)
                 VALUES (?, ?, ?, ?, ?, 1, 'recebido', ?)",
                [$eventKey, $xRequestId, $action !== '' ? $action : null, $topic, $dataIdStr, $payloadSafe]
            );
            $eventoId = (int)$this->db->lastInsertId();
        } else {
            $eventoId = (int)$jaEvento['id'];
        }

        // Nunca confia apenas no payload do webhook: consulta a Order diretamente no Mercado Pago
        try {
            $order = $this->mpService->consultarOrder($dataIdStr);
        } catch (Throwable $e) {
            $this->db->execute(
                "UPDATE financeiro_webhook_eventos SET status_processamento = 'erro', mensagem = ? WHERE id = ?",
                [mb_substr('Falha ao consultar order: ' . $e->getMessage(), 0, 250), $eventoId]
            );
            throw $e;
        }

        $recarga = $this->localizarRecargaPorOrder($order);
        if (!$recarga) {
            $this->db->execute(
                "UPDATE financeiro_webhook_eventos SET status_processamento = 'ignorado', mensagem = 'Order nao pertence a recarga do FutLendas', processado_em = NOW() WHERE id = ?",
                [$eventoId]
            );
            return ['ok' => true, 'ignorado' => true];
        }

        $recargaId = (int)$recarga['id'];
        $resAplicacao = $this->aplicarEstadoOrder($recargaId, $order);

        $this->db->execute(
            "UPDATE financeiro_webhook_eventos
             SET recarga_id = ?, mp_order_id = ?, status_processamento = 'processado', mensagem = ?, processado_em = NOW()
             WHERE id = ?",
            [
                $recargaId,
                $order['mp_order_id'] ?? $dataIdStr,
                mb_substr($resAplicacao['mensagem'] ?? ('Status: ' . ($resAplicacao['status'] ?? '')), 0, 250),
                $eventoId,
            ]
        );

        return [
            'ok'         => true,
            'duplicado'  => !empty($resAplicacao['duplicado']),
            'recarga_id' => $recargaId,
            'status'     => $resAplicacao['status'],
            'creditado'  => !empty($resAplicacao['creditado']),
        ];
    }

    /**
     * Aplica mudanca de estado de forma transacional, validando valor, moeda, referencia e idempotencia.
     */
    public function aplicarEstadoOrder(int $recargaId, array $order): array
    {
        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();

        try {
            $rec = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE id = ? LIMIT 1 FOR UPDATE', [$recargaId]);
            if (!$rec) {
                throw new HttpError('Recarga nao encontrada.', 404);
            }

            if (!empty($order['external_reference']) && $order['external_reference'] !== $rec['external_reference']) {
                throw new HttpError('Referencia externa da order nao corresponde a recarga.', 409);
            }
            if (strtoupper((string)($order['currency'] ?? 'BRL')) !== strtoupper((string)$rec['moeda'])) {
                throw new HttpError('Moeda da order divergente.', 409);
            }

            $expectedTotal = (int)$rec['total_centavos'];
            $gatewayTotal = (int)($order['total_centavos'] ?? 0);
            $paidTotal = (int)($order['paid_centavos'] ?? 0);
            $statusInterno = (string)($order['status_interno'] ?? 'pendente');

            // Atualiza dados basicos do gateway sempre que disponiveis
            $mpOrderId = $order['mp_order_id'] ?? $rec['mp_order_id'];
            $mpPaymentId = $order['mp_payment_id'] ?? $rec['mp_payment_id'];
            $tarifaGw = $order['tarifa_gateway_centavos'] ?? ($rec['tarifa_gateway_centavos'] !== null ? (int)$rec['tarifa_gateway_centavos'] : null);
            $liquidoGw = $order['valor_liquido_centavos'] ?? ($rec['valor_liquido_centavos'] !== null ? (int)$rec['valor_liquido_centavos'] : null);

            if ($statusInterno === 'aprovada') {
                if ($gatewayTotal !== $expectedTotal || $paidTotal !== $expectedTotal) {
                    throw new HttpError('Valor pago diverge do total esperado da recarga.', 409);
                }

                // Se ja foi creditada anteriormente, retorna idempotente sem duplicar saldo
                if (!empty($rec['creditado']) || $rec['status'] === 'aprovada') {
                    $this->db->execute(
                        'UPDATE financeiro_recargas
                         SET mp_payment_id = COALESCE(?, mp_payment_id),
                             tarifa_gateway_centavos = COALESCE(?, tarifa_gateway_centavos),
                             valor_liquido_centavos = COALESCE(?, valor_liquido_centavos),
                             status_gateway = COALESCE(?, status_gateway),
                             status_detail_gateway = COALESCE(?, status_detail_gateway)
                         WHERE id = ?',
                        [
                            $mpPaymentId,
                            $tarifaGw,
                            $liquidoGw,
                            $order['status_gateway'] ?? null,
                            $order['status_detail_gateway'] ?? null,
                            $recargaId,
                        ]
                    );
                    $this->db->commit();
                    return ['status' => 'aprovada', 'creditado' => true, 'duplicado' => true, 'mensagem' => 'Recarga ja creditada anteriormente'];
                }

                // Credito atomico na carteira oficial unica com idempotency_key vinculada
                $credito = $this->carteiraService->creditarDentroTransacao(
                    (int)$rec['usuario_id'],
                    (string)$rec['quantidade_lendacoins'],
                    'recarga_pix',
                    "Recarga Pix {$rec['codigo_recarga']} ({$rec['pacote_nome']} - {$rec['quantidade_lendacoins']} LC)",
                    'recarga',
                    (string)$recargaId,
                    "recarga_credito:{$recargaId}",
                    null,
                    [
                        'codigo_recarga'       => $rec['codigo_recarga'],
                        'mp_order_id'          => $mpOrderId,
                        'mp_payment_id'        => $mpPaymentId,
                        'valor_base_centavos'  => (int)$rec['valor_base_centavos'],
                        'taxa_cliente_centavos'=> (int)$rec['taxa_cliente_centavos'],
                        'total_centavos'       => $expectedTotal,
                    ]
                );

                $this->db->execute(
                    "UPDATE financeiro_recargas
                     SET status = 'aprovada',
                         status_gateway = ?,
                         status_detail_gateway = ?,
                         mp_order_id = COALESCE(?, mp_order_id),
                         mp_payment_id = COALESCE(?, mp_payment_id),
                         tarifa_gateway_centavos = COALESCE(?, tarifa_gateway_centavos),
                         valor_liquido_centavos = COALESCE(?, valor_liquido_centavos),
                         creditado = 1,
                         creditado_em = COALESCE(creditado_em, NOW()),
                         aprovado_em = COALESCE(aprovado_em, NOW()),
                         movimentacao_id = ?
                     WHERE id = ?",
                    [
                        $order['status_gateway'] ?? 'processed',
                        $order['status_detail_gateway'] ?? 'accredited',
                        $mpOrderId,
                        $mpPaymentId,
                        $tarifaGw,
                        $liquidoGw,
                        $credito['movimentacao_id'],
                        $recargaId,
                    ]
                );

                $this->criarNotificacaoInterna(
                    (int)$rec['usuario_id'],
                    'recarga_pix',
                    'Recarga Pix aprovada!',
                    "+{$rec['quantidade_lendacoins']} LendaCoins foram creditados na sua carteira ({$rec['codigo_recarga']}).",
                    ['recarga_id' => $recargaId, 'codigo_recarga' => $rec['codigo_recarga']]
                );

                $this->db->commit();
                return [
                    'status'          => 'aprovada',
                    'creditado'       => true,
                    'duplicado'       => !empty($credito['ja_processado']),
                    'movimentacao_id' => $credito['movimentacao_id'],
                    'mensagem'        => 'Pagamento aprovado e LendaCoins creditados',
                ];
            }

            if (in_array($statusInterno, ['reembolsada', 'contestada'], true)) {
                $this->db->execute(
                    'UPDATE financeiro_recargas
                     SET status = ?, status_gateway = ?, status_detail_gateway = ?,
                         mp_payment_id = COALESCE(?, mp_payment_id)
                     WHERE id = ?',
                    [
                        $statusInterno,
                        $order['status_gateway'] ?? $statusInterno,
                        $order['status_detail_gateway'] ?? null,
                        $mpPaymentId,
                        $recargaId,
                    ]
                );

                $eventAuditKey = "recarga_{$statusInterno}:{$recargaId}";
                $jaAuditoria = $this->db->fetchOne(
                    'SELECT id FROM carteira_movimentacoes WHERE idempotency_key = ? LIMIT 1',
                    [$eventAuditKey]
                );
                if (!$jaAuditoria && !empty($rec['creditado'])) {
                    $tipoMov = $statusInterno === 'reembolsada' ? 'reembolso_recarga' : 'contestacao_recarga';
                    $carteiraAtual = $this->carteiraService->obterCarteira((int)$rec['usuario_id']);
                    $saldoAtualCents = CarteiraService::parseToCentesimos($carteiraAtual['saldo']);
                    $qtdCents = ((int)$rec['quantidade_lendacoins']) * 100;
                    if ($saldoAtualCents >= $qtdCents) {
                        $this->carteiraService->debitarDentroTransacao(
                            (int)$rec['usuario_id'],
                            (string)$rec['quantidade_lendacoins'],
                            $tipoMov,
                            ucfirst($statusInterno) . " da recarga {$rec['codigo_recarga']}",
                            'recarga',
                            (string)$recargaId,
                            $eventAuditKey,
                            null,
                            ['mp_order_id' => $mpOrderId, 'mp_payment_id' => $mpPaymentId]
                        );
                    } else {
                        // Registra auditoria administrativa caso o saldo ja tenha sido gasto
                        $this->carteiraService->registrarAuditoriaAdmin(
                            0,
                            $tipoMov . '_saldo_insuficiente',
                            (int)$rec['usuario_id'],
                            $recargaId,
                            [
                                'saldo_atual'         => $carteiraAtual['saldo'],
                                'qtd_recarga'         => (int)$rec['quantidade_lendacoins'],
                                'mp_order_id'         => $mpOrderId,
                            ]
                        );
                    }
                }

                $this->db->commit();
                return ['status' => $statusInterno, 'creditado' => false, 'mensagem' => 'Evento financeiro auditado: ' . $statusInterno];
            }

            if (in_array($statusInterno, ['expirada', 'cancelada', 'rejeitada'], true) && empty($rec['creditado'])) {
                $this->db->execute(
                    'UPDATE financeiro_recargas
                     SET status = ?, status_gateway = ?, status_detail_gateway = ?,
                         mp_payment_id = COALESCE(?, mp_payment_id)
                     WHERE id = ?',
                    [
                        $statusInterno,
                        $order['status_gateway'] ?? $statusInterno,
                        $order['status_detail_gateway'] ?? null,
                        $mpPaymentId,
                        $recargaId,
                    ]
                );
                $this->db->commit();
                return ['status' => $statusInterno, 'creditado' => false, 'mensagem' => 'Recarga encerrada sem credito: ' . $statusInterno];
            }

            if (in_array($rec['status'], ['criada', 'pendente'], true)) {
                $novoStatus = $statusInterno === 'pendente' ? 'pendente' : $rec['status'];
                $this->db->execute(
                    'UPDATE financeiro_recargas
                     SET status = ?,
                         status_gateway = COALESCE(?, status_gateway),
                         status_detail_gateway = COALESCE(?, status_detail_gateway),
                         mp_payment_id = COALESCE(?, mp_payment_id),
                         qr_code = COALESCE(?, qr_code),
                         qr_code_base64 = COALESCE(?, qr_code_base64),
                         ticket_url = COALESCE(?, ticket_url),
                         expira_em = COALESCE(?, expira_em)
                     WHERE id = ?',
                    [
                        $novoStatus,
                        $order['status_gateway'] ?? null,
                        $order['status_detail_gateway'] ?? null,
                        $mpPaymentId,
                        $order['qr_code'] ?? null,
                        $order['qr_code_base64'] ?? null,
                        $order['ticket_url'] ?? null,
                        $order['expira_em'] ?? null,
                        $recargaId,
                    ]
                );
            } else {
                $this->db->execute(
                    'UPDATE financeiro_recargas
                     SET status_gateway = COALESCE(?, status_gateway),
                         status_detail_gateway = COALESCE(?, status_detail_gateway),
                         mp_payment_id = COALESCE(?, mp_payment_id)
                     WHERE id = ?',
                    [
                        $order['status_gateway'] ?? null,
                        $order['status_detail_gateway'] ?? null,
                        $mpPaymentId,
                        $recargaId,
                    ]
                );
            }
            $this->db->commit();
            return ['status' => $rec['status'], 'creditado' => !empty($rec['creditado']), 'mensagem' => 'Order permanece pendente'];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Painel administrativo: KPIs agregados e listagem filtrada (sem expor credenciais).
     */
    public function adminResumoEListarRecargas(array $filtros): array
    {
        // Atualiza recargas vencidas antes de calcular KPIs de pendentes
        $this->db->execute("UPDATE financeiro_recargas SET status = 'expirada' WHERE status = 'pendente' AND expira_em IS NOT NULL AND expira_em <= NOW()");

        $where = ['1=1'];
        $params = [];

        if (!empty($filtros['data_inicio']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $filtros['data_inicio'])) {
            $where[] = 'r.criado_em >= ?';
            $params[] = $filtros['data_inicio'] . ' 00:00:00';
        }
        if (!empty($filtros['data_fim']) && preg_match('/^\d{4}-\d{2}-\d{2}$/', $filtros['data_fim'])) {
            $where[] = 'r.criado_em <= ?';
            $params[] = $filtros['data_fim'] . ' 23:59:59';
        }
        if (!empty($filtros['status']) && $filtros['status'] !== 'all') {
            $where[] = 'r.status = ?';
            $params[] = $filtros['status'];
        }
        if (!empty($filtros['usuario'])) {
            $q = trim((string)$filtros['usuario']);
            if (ctype_digit($q)) {
                $where[] = 'r.usuario_id = ?';
                $params[] = (int)$q;
            } else {
                $like = '%' . $q . '%';
                $where[] = '(LOWER(u.username) LIKE LOWER(?) OR LOWER(COALESCE(u.email, "")) LIKE LOWER(?) OR LOWER(COALESCE(j.nome, "")) LIKE LOWER(?) OR LOWER(r.codigo_recarga) LIKE LOWER(?))';
                $params[] = $like;
                $params[] = $like;
                $params[] = $like;
                $params[] = $like;
            }
        }

        $whereSql = implode(' AND ', $where);
        $limit = max(1, min(200, (int)($filtros['limit'] ?? 50)));
        $offset = max(0, (int)($filtros['offset'] ?? 0));

        $kpiRow = $this->db->fetchOne(
            "SELECT
                COUNT(CASE WHEN r.status = 'aprovada' THEN 1 END) AS qtd_aprovadas,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN r.quantidade_lendacoins ELSE 0 END), 0) AS total_lendacoins_aprovados,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN r.total_centavos ELSE 0 END), 0) AS total_recebido_centavos,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN r.valor_base_centavos ELSE 0 END), 0) AS total_pacotes_centavos,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN r.taxa_cliente_centavos ELSE 0 END), 0) AS total_taxas_compradores_centavos,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN COALESCE(r.tarifa_gateway_centavos, 0) ELSE 0 END), 0) AS total_tarifas_gateway_centavos,
                COALESCE(SUM(CASE WHEN r.status = 'aprovada' THEN COALESCE(r.valor_liquido_centavos, r.total_centavos - COALESCE(r.tarifa_gateway_centavos, 0)) ELSE 0 END), 0) AS total_liquido_centavos,
                COUNT(CASE WHEN r.status = 'pendente' THEN 1 END) AS qtd_pendentes,
                COALESCE(SUM(CASE WHEN r.status = 'pendente' THEN r.total_centavos ELSE 0 END), 0) AS total_pendente_centavos
             FROM financeiro_recargas r
             JOIN usuarios u ON u.id = r.usuario_id
             LEFT JOIN jogadores j ON j.usuario_id = u.id
             WHERE {$whereSql}",
            $params
        );

        $rows = $this->db->fetchAll(
            "SELECT
                r.*,
                u.username,
                u.email,
                j.id AS jogador_id,
                j.nome AS jogador_nome
             FROM financeiro_recargas r
             JOIN usuarios u ON u.id = r.usuario_id
             LEFT JOIN jogadores j ON j.usuario_id = u.id
             WHERE {$whereSql}
             ORDER BY r.id DESC
             LIMIT {$limit} OFFSET {$offset}",
            $params
        );

        $items = array_map(fn($r) => $this->formatRecargaAdmin($r), $rows);

        return [
            'kpis' => [
                'qtd_aprovadas'                    => (int)($kpiRow['qtd_aprovadas'] ?? 0),
                'total_lendacoins_aprovados'       => (int)($kpiRow['total_lendacoins_aprovados'] ?? 0),
                'total_recebido_centavos'          => (int)($kpiRow['total_recebido_centavos'] ?? 0),
                'total_pacotes_centavos'           => (int)($kpiRow['total_pacotes_centavos'] ?? 0),
                'total_taxas_compradores_centavos' => (int)($kpiRow['total_taxas_compradores_centavos'] ?? 0),
                'total_tarifas_gateway_centavos'   => (int)($kpiRow['total_tarifas_gateway_centavos'] ?? 0),
                'total_liquido_centavos'           => (int)($kpiRow['total_liquido_centavos'] ?? 0),
                'qtd_pendentes'                    => (int)($kpiRow['qtd_pendentes'] ?? 0),
                'total_pendente_centavos'          => (int)($kpiRow['total_pendente_centavos'] ?? 0),
            ],
            'recargas' => $items,
        ];
    }

    public function adminDetalheRecarga(int $recargaId): array
    {
        $row = $this->db->fetchOne(
            "SELECT r.*, u.username, u.email, j.id AS jogador_id, j.nome AS jogador_nome
             FROM financeiro_recargas r
             JOIN usuarios u ON u.id = r.usuario_id
             LEFT JOIN jogadores j ON j.usuario_id = u.id
             WHERE r.id = ?
             LIMIT 1",
            [$recargaId]
        );
        if (!$row) {
            throw new HttpError('Recarga nao encontrada.', 404);
        }

        $eventos = $this->db->fetchAll(
            "SELECT id, gateway, action, topic, assinatura_valida, status_processamento, mensagem, recebido_em, processado_em
             FROM financeiro_webhook_eventos
             WHERE recarga_id = ? OR (mp_order_id IS NOT NULL AND mp_order_id = ?)
             ORDER BY id DESC
             LIMIT 25",
            [$recargaId, $row['mp_order_id'] ?? '']
        );

        $detalhe = $this->formatRecargaAdmin($row);
        $detalhe['webhook_eventos'] = array_map(static fn($e) => [
            'id'                   => (int)$e['id'],
            'gateway'              => $e['gateway'],
            'action'               => $e['action'],
            'topic'                => $e['topic'],
            'assinatura_valida'    => (bool)$e['assinatura_valida'],
            'status_processamento' => $e['status_processamento'],
            'mensagem'             => $e['mensagem'],
            'recebido_em'          => $e['recebido_em'],
            'processado_em'        => $e['processado_em'],
        ], $eventos);

        return $detalhe;
    }

    private function localizarRecargaPorOrder(array $order): ?array
    {
        if (!empty($order['mp_order_id'])) {
            $row = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE mp_order_id = ? LIMIT 1', [$order['mp_order_id']]);
            if ($row) {
                return $row;
            }
        }
        if (!empty($order['external_reference'])) {
            $row = $this->db->fetchOne('SELECT * FROM financeiro_recargas WHERE external_reference = ? LIMIT 1', [$order['external_reference']]);
            if ($row) {
                return $row;
            }
        }
        return null;
    }

    private function expirarRecargasVencidasDoUsuario(int $usuarioId): void
    {
        $this->db->execute(
            "UPDATE financeiro_recargas
             SET status = 'expirada'
             WHERE usuario_id = ? AND status = 'pendente' AND expira_em IS NOT NULL AND expira_em <= NOW()",
            [$usuarioId]
        );
    }

    private function marcarExpiradaSeNecessario(array $recarga): array
    {
        if ($recarga['status'] === 'pendente' && !empty($recarga['expira_em']) && strtotime($recarga['expira_em']) <= time()) {
            $this->db->execute(
                "UPDATE financeiro_recargas SET status = 'expirada' WHERE id = ? AND status = 'pendente'",
                [(int)$recarga['id']]
            );
            $recarga['status'] = 'expirada';
        }
        return $recarga;
    }

    private function formatRecargaPublica(array $r): array
    {
        return [
            'id'                    => (int)$r['id'],
            'codigo_recarga'        => $r['codigo_recarga'],
            'pacote_codigo'         => $r['pacote_codigo'],
            'pacote_nome'           => $r['pacote_nome'],
            'quantidade_lendacoins' => (int)$r['quantidade_lendacoins'],
            'valor_base_centavos'   => (int)$r['valor_base_centavos'],
            'taxa_cliente_centavos' => (int)$r['taxa_cliente_centavos'],
            'total_centavos'        => (int)$r['total_centavos'],
            'moeda'                 => $r['moeda'],
            'gateway'               => $r['gateway'],
            'status'                => $r['status'],
            'status_gateway'        => $r['status_gateway'],
            'qr_code'               => $r['qr_code'],
            'qr_code_base64'        => $r['qr_code_base64'],
            'ticket_url'            => $r['ticket_url'],
            'creditado'             => (bool)$r['creditado'],
            'criado_em'             => $r['criado_em'],
            'aprovado_em'           => $r['aprovado_em'],
            'expira_em'             => $r['expira_em'],
        ];
    }

    private function formatRecargaAdmin(array $r): array
    {
        $total = (int)$r['total_centavos'];
        $tarifaGw = $r['tarifa_gateway_centavos'] !== null ? (int)$r['tarifa_gateway_centavos'] : null;
        $liquido = $r['valor_liquido_centavos'] !== null
            ? (int)$r['valor_liquido_centavos']
            : ($tarifaGw !== null ? ($total - $tarifaGw) : null);

        return [
            'id'                        => (int)$r['id'],
            'codigo_recarga'            => $r['codigo_recarga'],
            'usuario_id'                => (int)$r['usuario_id'],
            'usuario_username'          => $r['username'] ?? null,
            'usuario_email'             => $r['email'] ?? null,
            'jogador_id'                => !empty($r['jogador_id']) ? (int)$r['jogador_id'] : null,
            'jogador_nome'              => $r['jogador_nome'] ?? null,
            'pacote_codigo'             => $r['pacote_codigo'],
            'pacote_nome'               => $r['pacote_nome'],
            'quantidade_lendacoins'     => (int)$r['quantidade_lendacoins'],
            'valor_base_centavos'       => (int)$r['valor_base_centavos'],
            'taxa_bps_snapshot'         => (int)$r['taxa_bps_snapshot'],
            'taxa_fixa_centavos_snapshot'=> (int)$r['taxa_fixa_centavos_snapshot'],
            'taxa_cliente_centavos'     => (int)$r['taxa_cliente_centavos'],
            'total_centavos'            => $total,
            'tarifa_gateway_centavos'   => $tarifaGw,
            'valor_liquido_centavos'    => $liquido,
            'moeda'                     => $r['moeda'],
            'gateway'                   => $r['gateway'],
            'ambiente'                  => $r['ambiente'],
            'mp_order_id'               => $r['mp_order_id'],
            'mp_payment_id'             => $r['mp_payment_id'],
            'external_reference'        => $r['external_reference'],
            'status'                    => $r['status'],
            'status_gateway'            => $r['status_gateway'],
            'status_detail_gateway'     => $r['status_detail_gateway'],
            'creditado'                 => (bool)$r['creditado'],
            'criado_em'                 => $r['criado_em'],
            'aprovado_em'               => $r['aprovado_em'],
            'expira_em'                 => $r['expira_em'],
        ];
    }

    private function criarNotificacaoInterna(int $usuarioId, string $tipo, string $titulo, string $mensagem, array $meta): void
    {
        try {
            $this->db->execute(
                'INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, meta) VALUES (?, ?, ?, ?, ?)',
                [$usuarioId, $tipo, $titulo, $mensagem, json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)]
            );
        } catch (Throwable $e) {
            error_log('[FinanceiroRecargaService] Notificacao warning: ' . $e->getMessage());
        }
    }
}
