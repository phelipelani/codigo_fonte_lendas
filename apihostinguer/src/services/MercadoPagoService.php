<?php
/**
 * Servico de Integracao com Mercado Pago Checkout API Orders (Pix)
 * Arquivo: src/services/MercadoPagoService.php
 *
 * Documentacao:
 *   POST https://api.mercadopago.com/v1/orders
 *   GET  https://api.mercadopago.com/v1/orders/{id}
 *   Validacao Webhook HMAC-SHA256 (x-signature)
 */

require_once __DIR__ . '/../utils/HttpError.php';

class MercadoPagoService
{
    private const API_BASE = 'https://api.mercadopago.com';

    private bool $enabled;
    private string $env;
    private string $accessToken;
    private string $webhookSecret;
    /** @var callable|null */
    private $httpTransport;

    public function __construct(?callable $httpTransport = null, ?array $configOverride = null)
    {
        $enabledRaw = $configOverride['enabled'] ?? ($_ENV['MERCADOPAGO_ENABLED'] ?? 'false');
        $this->enabled = filter_var($enabledRaw, FILTER_VALIDATE_BOOLEAN);
        $envRaw = strtolower(trim((string)($configOverride['env'] ?? ($_ENV['MERCADOPAGO_ENV'] ?? 'sandbox'))));
        $this->env = in_array($envRaw, ['sandbox', 'production'], true) ? $envRaw : 'sandbox';
        $this->accessToken = trim((string)($configOverride['access_token'] ?? ($_ENV['MERCADOPAGO_ACCESS_TOKEN'] ?? '')));
        $this->webhookSecret = trim((string)($configOverride['webhook_secret'] ?? ($_ENV['MERCADOPAGO_WEBHOOK_SECRET'] ?? '')));
        $this->httpTransport = $httpTransport;
    }

    public function isEnabled(): bool
    {
        return $this->enabled && $this->accessToken !== '';
    }

    public function isFlagEnabled(): bool
    {
        return $this->enabled;
    }

    public function getEnvironment(): string
    {
        return $this->env;
    }

    public static function formatCentavosToAmount(int $centavos): string
    {
        if ($centavos < 0) {
            throw new HttpError('Valor monetario nao pode ser negativo.', 400);
        }
        return sprintf('%d.%02d', intdiv($centavos, 100), $centavos % 100);
    }

    public static function parseAmountToCentavos(mixed $amount): ?int
    {
        if ($amount === null || $amount === '') {
            return null;
        }
        if (is_int($amount)) {
            return $amount * 100;
        }
        $str = trim((string)$amount);
        if (!preg_match('/^-?\d+(?:\.\d{1,6})?$/', $str)) {
            return null;
        }
        $negative = str_starts_with($str, '-');
        if ($negative) {
            $str = substr($str, 1);
        }
        $parts = explode('.', $str, 2);
        $intPart = (int)$parts[0];
        $decStr = isset($parts[1]) ? str_pad(substr($parts[1], 0, 2), 2, '0', STR_PAD_RIGHT) : '00';
        $cents = ($intPart * 100) + (int)$decStr;
        return $negative ? -$cents : $cents;
    }

    /**
     * Cria uma Order Pix via Checkout API Orders v1.
     */
    public function criarOrderPix(array $orderInput, string $idempotencyKey): array
    {
        if (!$this->isEnabled()) {
            throw new HttpError('Pagamento Pix via Mercado Pago nao esta habilitado no momento.', 503);
        }

        $totalCentavos = (int)($orderInput['total_centavos'] ?? 0);
        if ($totalCentavos <= 0) {
            throw new HttpError('Valor total da cobranca invalido.', 400);
        }

        $amountStr = self::formatCentavosToAmount($totalCentavos);
        $payerEmail = trim((string)($orderInput['payer_email'] ?? ''));
        if ($payerEmail === '' || !filter_var($payerEmail, FILTER_VALIDATE_EMAIL)) {
            throw new HttpError('E-mail valido do pagador e obrigatorio para gerar Pix.', 400);
        }

        $payerFirstName = $orderInput['payer_first_name'] ?? null;
        if ($this->env === 'sandbox') {
            $sandboxOverride = trim((string)($orderInput['sandbox_payer_first_name'] ?? ($_ENV['MERCADOPAGO_SANDBOX_PAYER_FIRST_NAME'] ?? '')));
            if ($sandboxOverride !== '') {
                $payerFirstName = $sandboxOverride;
            }
        }

        $payload = [
            'type'               => 'online',
            'processing_mode'    => 'automatic',
            'total_amount'       => $amountStr,
            'external_reference' => (string)($orderInput['external_reference'] ?? ''),
            'description'        => (string)($orderInput['description'] ?? 'Recarga LendaCoins FutLendas'),
            'expiration_time'    => (string)($orderInput['expiration_time'] ?? 'PT30M'),
            'payer'              => array_filter([
                'email'      => $payerEmail,
                'first_name' => $payerFirstName,
            ], static fn($v) => $v !== null && $v !== ''),
            'transactions'       => [
                'payments' => [
                    [
                        'amount'         => $amountStr,
                        'payment_method' => [
                            'id'   => 'pix',
                            'type' => 'bank_transfer',
                        ],
                    ],
                ],
            ],
        ];

        $resp = $this->request(
            'POST',
            '/v1/orders',
            $payload,
            ['X-Idempotency-Key: ' . $idempotencyKey]
        );

        if ($resp['code'] < 200 || $resp['code'] >= 300 || !is_array($resp['json'])) {
            error_log(sprintf(
                '[MercadoPagoService] Falha criarOrderPix HTTP=%d ext_ref=%s msg=%s',
                $resp['code'],
                $payload['external_reference'],
                $resp['error'] !== '' ? $resp['error'] : mb_substr($resp['raw'], 0, 300)
            ));
            throw new HttpError(
                'Nao foi possivel gerar a cobranca Pix no Mercado Pago. Tente novamente em instantes.',
                502
            );
        }

        return $this->interpretarOrderResponse($resp['json']);
    }

    /**
     * Consulta diretamente a Order na API oficial do Mercado Pago.
     */
    public function consultarOrder(string $mpOrderId): array
    {
        $mpOrderId = trim($mpOrderId);
        if ($mpOrderId === '' || !preg_match('/^[A-Za-z0-9_-]{4,100}$/', $mpOrderId)) {
            throw new HttpError('Identificador da order invalido.', 400);
        }
        if ($this->accessToken === '') {
            throw new HttpError('Access Token do Mercado Pago nao configurado.', 503);
        }

        $resp = $this->request('GET', '/v1/orders/' . rawurlencode($mpOrderId));
        if ($resp['code'] < 200 || $resp['code'] >= 300 || !is_array($resp['json'])) {
            error_log(sprintf(
                '[MercadoPagoService] Falha consultarOrder HTTP=%d order=%s msg=%s',
                $resp['code'],
                $mpOrderId,
                $resp['error'] !== '' ? $resp['error'] : mb_substr($resp['raw'], 0, 300)
            ));
            throw new HttpError(
                'Nao foi possivel consultar o status do pagamento no Mercado Pago no momento.',
                503
            );
        }

        return $this->interpretarOrderResponse($resp['json']);
    }

    /**
     * Interpreta resposta oficial da Orders API v1 (Pix).
     */
    public function interpretarOrderResponse(array $raw): array
    {
        $orderStatus = strtolower(trim((string)($raw['status'] ?? '')));
        $orderStatusDetail = strtolower(trim((string)($raw['status_detail'] ?? '')));
        $payments = $raw['transactions']['payments'] ?? [];
        $firstPayment = (is_array($payments) && isset($payments[0]) && is_array($payments[0])) ? $payments[0] : [];

        $paymentStatus = strtolower(trim((string)($firstPayment['status'] ?? $orderStatus)));
        $paymentStatusDetail = strtolower(trim((string)($firstPayment['status_detail'] ?? $orderStatusDetail)));
        $pm = is_array($firstPayment['payment_method'] ?? null) ? $firstPayment['payment_method'] : [];
        $poiPay = is_array($firstPayment['point_of_interaction']['transaction_data'] ?? null)
            ? $firstPayment['point_of_interaction']['transaction_data']
            : [];
        $poiRoot = is_array($raw['point_of_interaction']['transaction_data'] ?? null)
            ? $raw['point_of_interaction']['transaction_data']
            : [];

        $qrCode = $pm['qr_code']
            ?? $poiPay['qr_code']
            ?? $poiRoot['qr_code']
            ?? $raw['qr_code']
            ?? null;
        $qrCode = $qrCode !== null ? (string)$qrCode : null;

        $qrCodeBase64 = $pm['qr_code_base64']
            ?? $poiPay['qr_code_base64']
            ?? $poiRoot['qr_code_base64']
            ?? $raw['qr_code_base64']
            ?? null;
        $qrCodeBase64 = $qrCodeBase64 !== null ? (string)$qrCodeBase64 : null;

        $ticketUrl = $pm['ticket_url']
            ?? $poiPay['ticket_url']
            ?? $poiRoot['ticket_url']
            ?? $raw['ticket_url']
            ?? null;
        $ticketUrl = $ticketUrl !== null ? (string)$ticketUrl : null;

        $totalCentavos = self::parseAmountToCentavos($raw['total_amount'] ?? ($firstPayment['amount'] ?? null)) ?? 0;
        $paidCentavos = self::parseAmountToCentavos(
            $firstPayment['paid_amount']
            ?? $raw['total_paid_amount']
            ?? $firstPayment['amount']
            ?? $raw['total_amount']
            ?? null
        ) ?? $totalCentavos;

        $currency = strtoupper(trim((string)($raw['currency'] ?? $raw['currency_id'] ?? '')));
        if ($currency === '' && strtoupper((string)($raw['country_code'] ?? '')) === 'BRA') {
            $currency = 'BRL';
        }

        $tarifaCentavos = $this->extrairTarifaGatewayCentavos($firstPayment, $raw);
        $liquidoCentavos = self::parseAmountToCentavos(
            $firstPayment['net_received_amount']
            ?? $firstPayment['transaction_details']['net_received_amount']
            ?? null
        );
        if ($liquidoCentavos === null && $tarifaCentavos !== null && $paidCentavos > 0) {
            $liquidoCentavos = max(0, $paidCentavos - $tarifaCentavos);
        }

        $statusInterno = $this->mapearStatusInterno($orderStatus, $orderStatusDetail, $paymentStatus, $paymentStatusDetail);

        $expiraRaw = $firstPayment['date_of_expiration'] ?? $raw['expiration_date'] ?? null;
        $expiraEm = null;
        if (is_string($expiraRaw) && trim($expiraRaw) !== '') {
            $ts = strtotime($expiraRaw);
            if ($ts !== false) {
                $expiraEm = date('Y-m-d H:i:s', $ts);
            }
        }

        return [
            'mp_order_id'             => isset($raw['id']) ? (string)$raw['id'] : null,
            'mp_payment_id'           => isset($firstPayment['id']) ? (string)$firstPayment['id'] : null,
            'external_reference'      => isset($raw['external_reference']) ? (string)$raw['external_reference'] : null,
            'currency'                => $currency !== '' ? $currency : 'BRL',
            'total_centavos'          => $totalCentavos,
            'paid_centavos'           => $paidCentavos,
            'tarifa_gateway_centavos' => $tarifaCentavos,
            'valor_liquido_centavos'  => $liquidoCentavos,
            'status_gateway'          => $orderStatus !== '' ? $orderStatus : $paymentStatus,
            'status_detail_gateway'   => $orderStatusDetail !== '' ? $orderStatusDetail : $paymentStatusDetail,
            'status_interno'          => $statusInterno,
            'qr_code'                 => $qrCode !== '' ? $qrCode : null,
            'qr_code_base64'          => $qrCodeBase64 !== '' ? $qrCodeBase64 : null,
            'ticket_url'              => $ticketUrl !== '' ? $ticketUrl : null,
            'expira_em'               => $expiraEm,
        ];
    }

    /**
     * Extrai `data.id` da query string tratando a particularidade do PHP converter ponto (`.`) em `_` em $_GET.
     */
    public static function extrairDataIdDeQuery(array $query, ?string $rawQueryString = null): ?string
    {
        if (is_string($rawQueryString) && trim($rawQueryString) !== '') {
            foreach (explode('&', $rawQueryString) as $pair) {
                if ($pair === '') {
                    continue;
                }
                $kv = explode('=', $pair, 2);
                $k = urldecode($kv[0]);
                if ($k === 'data.id') {
                    $v = isset($kv[1]) ? trim(urldecode($kv[1])) : '';
                    if ($v !== '') {
                        return $v;
                    }
                }
            }
        }

        if (isset($query['data.id']) && trim((string)$query['data.id']) !== '') {
            return trim((string)$query['data.id']);
        }
        if (isset($query['data_id']) && trim((string)$query['data_id']) !== '') {
            return trim((string)$query['data_id']);
        }

        return null;
    }

    /**
     * Constroi o manifesto oficial do Webhook Mercado Pago Orders API:
     *   `id:[data.id_url];request-id:[x-request-id_header];ts:[ts_header];`
     * Omitindo chaves ausentes e normalizando `data.id` alfanumerico para lowercase.
     */
    public static function construirManifestoWebhook(?string $dataId, ?string $xRequestId, ?string $ts): string
    {
        $manifest = '';
        $dataIdStr = trim((string)($dataId ?? ''));
        if ($dataIdStr !== '') {
            $normalizedId = strtolower($dataIdStr);
            $manifest .= "id:{$normalizedId};";
        }
        $reqIdStr = trim((string)($xRequestId ?? ''));
        if ($reqIdStr !== '') {
            $manifest .= "request-id:{$reqIdStr};";
        }
        $tsStr = trim((string)($ts ?? ''));
        if ($tsStr !== '') {
            $manifest .= "ts:{$tsStr};";
        }
        return $manifest;
    }

    /**
     * Valida assinatura HMAC-SHA256 oficial do Webhook Mercado Pago (`x-signature`).
     * Documentacao oficial: https://www.mercadopago.com.br/developers/pt/docs/checkout-api-orders/notifications
     */
    public function validarAssinaturaWebhook(?string $xSignature, ?string $xRequestId, ?string $dataId): bool
    {
        if ($this->webhookSecret === '') {
            return false;
        }
        $xSignature = trim((string)$xSignature);
        if ($xSignature === '') {
            return false;
        }

        $ts = null;
        $v1 = null;
        foreach (explode(',', $xSignature) as $part) {
            $kv = explode('=', trim($part), 2);
            if (count($kv) !== 2) {
                continue;
            }
            $k = strtolower(trim($kv[0]));
            $v = trim($kv[1]);
            if ($k === 'ts') {
                $ts = $v;
            } elseif ($k === 'v1') {
                $v1 = strtolower($v);
            }
        }

        if ($ts === null || !preg_match('/^\d+$/', $ts)) {
            return false;
        }
        if ($v1 === null || !preg_match('/^[a-f0-9]{64}$/', $v1)) {
            return false;
        }

        $manifest = self::construirManifestoWebhook($dataId, $xRequestId, $ts);
        if ($manifest === '') {
            return false;
        }

        $expected = hash_hmac('sha256', $manifest, $this->webhookSecret);
        return hash_equals($expected, $v1);
    }

    private function mapearStatusInterno(
        string $orderStatus,
        string $orderDetail,
        string $paymentStatus,
        string $paymentDetail
    ): string {
        $combined = [$orderStatus, $orderDetail, $paymentStatus, $paymentDetail];

        if (in_array('charged_back', $combined, true) || in_array('in_mediation', $combined, true)) {
            return 'contestada';
        }
        if (in_array('refunded', $combined, true)) {
            return 'reembolsada';
        }
        if ($orderStatus === 'processed' && $paymentStatus === 'processed') {
            return 'aprovada';
        }
        if (in_array('approved', $combined, true) || in_array('accredited', $combined, true)) {
            return 'aprovada';
        }
        if (in_array('expired', $combined, true)) {
            return 'expirada';
        }
        if (in_array('cancelled', $combined, true) || in_array('canceled', $combined, true)) {
            return 'cancelada';
        }
        if (in_array('failed', $combined, true) || in_array('rejected', $combined, true)) {
            return 'rejeitada';
        }
        return 'pendente';
    }

    private function extrairTarifaGatewayCentavos(array $firstPayment, array $raw): ?int
    {
        $sources = [];
        foreach (['charges_details', 'fee_details', 'charges'] as $key) {
            if (!empty($firstPayment[$key]) && is_array($firstPayment[$key])) {
                $sources[] = $firstPayment[$key];
            }
            if (!empty($raw[$key]) && is_array($raw[$key])) {
                $sources[] = $raw[$key];
            }
        }
        if (empty($sources)) {
            return null;
        }

        $totalFeeCents = 0;
        $foundFee = false;
        foreach ($sources as $list) {
            foreach ($list as $item) {
                if (!is_array($item)) {
                    continue;
                }
                $type = strtolower((string)($item['type'] ?? ''));
                $name = strtolower((string)($item['name'] ?? ''));
                $isFee = ($type === 'fee' || str_contains($name, 'fee') || str_contains($name, 'mp_fee') || isset($item['type']));
                if (!$isFee) {
                    continue;
                }
                $amt = $item['amounts']['original'] ?? $item['amount'] ?? null;
                $cents = self::parseAmountToCentavos($amt);
                if ($cents !== null && $cents >= 0) {
                    $totalFeeCents += $cents;
                    $foundFee = true;
                }
            }
            if ($foundFee) {
                break;
            }
        }

        return $foundFee ? $totalFeeCents : null;
    }

    private function request(string $method, string $path, ?array $body = null, array $extraHeaders = []): array
    {
        $url = self::API_BASE . $path;
        $headers = array_merge([
            'Authorization: Bearer ' . $this->accessToken,
            'Content-Type: application/json',
            'Accept: application/json',
        ], $extraHeaders);

        $jsonBody = $body !== null ? json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null;

        if ($this->httpTransport !== null) {
            $res = ($this->httpTransport)($method, $url, $headers, $jsonBody);
            $raw = (string)($res['raw'] ?? (isset($res['json']) ? json_encode($res['json']) : ''));
            return [
                'code'  => (int)($res['code'] ?? 0),
                'raw'   => $raw,
                'json'  => $res['json'] ?? json_decode($raw, true),
                'error' => (string)($res['error'] ?? ''),
            ];
        }

        $ch = curl_init($url);
        $opts = [
            CURLOPT_CUSTOMREQUEST  => $method,
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_HTTPHEADER     => $headers,
            CURLOPT_TIMEOUT        => 20,
            CURLOPT_CONNECTTIMEOUT => 8,
            CURLOPT_SSL_VERIFYPEER => true,
        ];
        if ($jsonBody !== null) {
            $opts[CURLOPT_POSTFIELDS] = $jsonBody;
        }
        curl_setopt_array($ch, $opts);
        $raw = curl_exec($ch);
        $err = curl_error($ch);
        $code = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);

        return [
            'code'  => $code,
            'raw'   => is_string($raw) ? $raw : '',
            'json'  => is_string($raw) ? json_decode($raw, true) : null,
            'error' => $err,
        ];
    }
}
