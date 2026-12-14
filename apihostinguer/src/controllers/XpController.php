<?php
/**
 * Controller de XP de Carreira e Recompensas de Nível
 * Arquivo: src/controllers/XpController.php
 *
 * Rotas protegidas (JWT):
 *   GET  /xp/status                   → Sincroniza recompensas idempotentes e retorna XP + modal único pendente
 *   POST /xp/recompensas/marcar-visto → Marca definitivamente o modal como visualizado no banco
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../services/XpCarreiraService.php';

class XpController
{
    private Database $db;
    private XpCarreiraService $xpService;

    public function __construct(?Database $db = null)
    {
        $this->db = $db ?? Database::getInstance();
        $this->xpService = new XpCarreiraService($this->db);
    }

    private function authUserId(): int
    {
        $authUser = $_REQUEST['authUser'] ?? null;
        $uid = (int)($authUser['userId'] ?? 0);
        if ($uid <= 0) {
            throw new HttpError('Não autenticado.', 401);
        }
        return $uid;
    }

    /**
     * GET /xp/status
     */
    public function status(): void
    {
        $uid = $this->authUserId();
        $dados = $this->xpService->sincronizarStatusUsuario($uid);

        http_response_code(200);
        echo json_encode($dados, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }

    /**
     * POST /xp/recompensas/marcar-visto
     */
    public function marcarVisto(?array $inputOverride = null): void
    {
        $uid = $this->authUserId();
        $body = $inputOverride ?? (json_decode(file_get_contents('php://input'), true) ?? []);
        $ateNivel = isset($body['ate_nivel']) && is_numeric($body['ate_nivel'])
            ? (int)$body['ate_nivel']
            : null;

        $res = $this->xpService->marcarModalVisto($uid, $ateNivel);

        http_response_code(200);
        echo json_encode([
            'success'  => true,
            'marcados' => $res['marcados'],
        ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    }
}
