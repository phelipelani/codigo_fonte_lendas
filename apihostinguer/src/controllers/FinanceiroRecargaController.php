<?php
/**
 * Controller Financeiro — Recargas Pix (Mercado Pago Orders v1), Extrato e Painel Admin
 * Arquivo: src/controllers/FinanceiroRecargaController.php
 */

require_once __DIR__ . '/../services/CarteiraService.php';
require_once __DIR__ . '/../services/FinanceiroRecargaService.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/RateLimiter.php';

class FinanceiroRecargaController
{
    private CarteiraService $carteiraService;
    private FinanceiroRecargaService $recargaService;

    public function __construct(
        ?CarteiraService $carteiraService = null,
        ?FinanceiroRecargaService $recargaService = null
    ) {
        $this->carteiraService = $carteiraService ?? new CarteiraService();
        $this->recargaService = $recargaService ?? new FinanceiroRecargaService(null, $this->carteiraService);
    }

    // GET /financeiro/pacotes
    public function pacotes(): void
    {
        $this->requireAuthUser();
        http_response_code(200);
        echo json_encode($this->recargaService->listarPacotes(), JSON_UNESCAPED_UNICODE);
    }

    // GET /financeiro/carteira
    public function carteira(): void
    {
        $authUser = $this->requireAuthUser();
        $carteira = $this->carteiraService->obterCarteira((int)$authUser['userId']);
        http_response_code(200);
        echo json_encode($carteira, JSON_UNESCAPED_UNICODE);
    }

    // GET /financeiro/extrato
    public function extrato(): void
    {
        $authUser = $this->requireAuthUser();
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 50;
        $offset = isset($_GET['offset']) ? (int)$_GET['offset'] : 0;
        $tipo = isset($_GET['tipo']) ? trim((string)$_GET['tipo']) : null;

        $movs = $this->carteiraService->listarExtrato((int)$authUser['userId'], $limit, $offset, $tipo);
        $carteira = $this->carteiraService->obterCarteira((int)$authUser['userId']);

        http_response_code(200);
        echo json_encode([
            'carteira'      => $carteira,
            'movimentacoes' => $movs,
        ], JSON_UNESCAPED_UNICODE);
    }

    // GET /financeiro/recargas
    public function minhasRecargas(): void
    {
        $authUser = $this->requireAuthUser();
        $limit = isset($_GET['limit']) ? (int)$_GET['limit'] : 30;
        $rows = $this->recargaService->listarRecargasDoUsuario((int)$authUser['userId'], $limit);
        http_response_code(200);
        echo json_encode($rows, JSON_UNESCAPED_UNICODE);
    }

    // POST /financeiro/recargas
    public function criarRecarga(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

        RateLimiter::check('fin_criar_recarga_user', (string)$authUser['userId'], 10, 300);
        RateLimiter::check('fin_criar_recarga_ip', $ip, 20, 300);

        $input = $this->getJsonInput();
        $recarga = $this->recargaService->criarRecarga((int)$authUser['userId'], $input);

        http_response_code(201);
        echo json_encode([
            'message' => 'Cobrança Pix gerada com sucesso!',
            'recarga' => $recarga,
        ], JSON_UNESCAPED_UNICODE);
    }

    // GET /financeiro/recargas/{id}
    public function consultarRecarga(int $recargaId): void
    {
        $authUser = $this->requireAuthUser();
        RateLimiter::check('fin_consultar_recarga_user', (string)$authUser['userId'], 60, 60);

        $sync = !isset($_GET['sync']) || $_GET['sync'] !== '0';
        $recarga = $this->recargaService->consultarRecargaDoUsuario($recargaId, (int)$authUser['userId'], $sync);

        http_response_code(200);
        echo json_encode($recarga, JSON_UNESCAPED_UNICODE);
    }

    // POST /financeiro/recargas/{id}/cancelar
    public function cancelarRecarga(int $recargaId): void
    {
        $authUser = $this->requireAuthUser();
        RateLimiter::check('fin_cancelar_recarga_user', (string)$authUser['userId'], 20, 300);

        $recarga = $this->recargaService->cancelarRecargaDoUsuario($recargaId, (int)$authUser['userId']);
        http_response_code(200);
        echo json_encode([
            'message' => 'Recarga cancelada.',
            'recarga' => $recarga,
        ], JSON_UNESCAPED_UNICODE);
    }

    // POST /webhooks/mercadopago/orders (publica, validada por HMAC x-signature)
    public function webhookOrders(): void
    {
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('mp_webhook_ip', $ip, 120, 60);

        $headers = function_exists('getallheaders') ? (getallheaders() ?: []) : [];
        if (empty($headers['x-signature']) && empty($headers['X-Signature']) && !empty($_SERVER['HTTP_X_SIGNATURE'])) {
            $headers['x-signature'] = (string)$_SERVER['HTTP_X_SIGNATURE'];
        }
        if (empty($headers['x-request-id']) && empty($headers['X-Request-Id']) && !empty($_SERVER['HTTP_X_REQUEST_ID'])) {
            $headers['x-request-id'] = (string)$_SERVER['HTTP_X_REQUEST_ID'];
        }

        $raw = file_get_contents('php://input');
        $body = [];
        if (is_string($raw) && trim($raw) !== '') {
            $decoded = json_decode($raw, true);
            if (is_array($decoded)) {
                $body = $decoded;
            }
        }

        $res = $this->recargaService->processarWebhookOrder(
            $headers,
            $_GET ?? [],
            $body,
            $_SERVER['QUERY_STRING'] ?? null
        );
        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    // GET /admin/financeiro/recargas
    public function adminListar(): void
    {
        $authUser = $this->requireAuthUser();
        RateLimiter::check('fin_admin_listar', (string)$authUser['userId'], 60, 60);

        $filtros = [
            'data_inicio' => $_GET['data_inicio'] ?? null,
            'data_fim'    => $_GET['data_fim'] ?? null,
            'status'      => $_GET['status'] ?? null,
            'usuario'     => $_GET['usuario'] ?? null,
            'limit'       => $_GET['limit'] ?? 50,
            'offset'      => $_GET['offset'] ?? 0,
        ];

        $res = $this->recargaService->adminResumoEListarRecargas($filtros);
        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    // GET /admin/financeiro/recargas/{id}
    public function adminDetalhe(int $recargaId): void
    {
        $authUser = $this->requireAuthUser();
        RateLimiter::check('fin_admin_detalhe', (string)$authUser['userId'], 60, 60);

        $res = $this->recargaService->adminDetalheRecarga($recargaId);
        $this->carteiraService->registrarAuditoriaAdmin(
            (int)$authUser['userId'],
            'admin_consultar_detalhe_recarga',
            $res['usuario_id'] ?? null,
            $recargaId,
            null,
            $_SERVER['REMOTE_ADDR'] ?? null
        );

        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    private function requireAuthUser(): array
    {
        $authUser = $_REQUEST['authUser'] ?? null;
        if (!$authUser || empty($authUser['userId'])) {
            throw new HttpError('Nao autorizado.', 401);
        }
        return $authUser;
    }

    private function getJsonInput(): array
    {
        $raw = file_get_contents('php://input');
        if ($raw === '' || $raw === false) {
            return [];
        }
        $input = json_decode($raw, true);
        if (json_last_error() !== JSON_ERROR_NONE) {
            throw new HttpError('Body da requisicao invalido (JSON esperado).', 400);
        }
        return is_array($input) ? $input : [];
    }
}
