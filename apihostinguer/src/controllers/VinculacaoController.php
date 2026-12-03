<?php
/**
 * Controller de Vinculacao Bidirecional de Jogadores
 * Arquivo: src/controllers/VinculacaoController.php
 */

require_once __DIR__ . '/../services/VinculacaoJogadorService.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/RateLimiter.php';

class VinculacaoController
{
    public const BUSCAR_CONTAS_MAX_USER = 40;
    public const BUSCAR_CONTAS_MAX_IP = 60;
    public const BUSCAR_CONTAS_WINDOW = 60;

    private VinculacaoJogadorService $service;

    public function __construct(?VinculacaoJogadorService $service = null)
    {
        $this->service = $service ?? new VinculacaoJogadorService();
    }

    // POST /vinculacao/auto/consultar
    public function autoConsultar(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

        RateLimiter::check('vinculacao_auto_ip', $ip, 10, 300);
        RateLimiter::check('vinculacao_auto_user', (string)$authUser['userId'], 6, 300);

        $input = $this->getJsonInput();
        $jogadorId = (int)($input['jogador_id'] ?? $input['jogadorId'] ?? 0);
        $codigo = (string)($input['codigo'] ?? '');

        $res = $this->service->consultarAutoVinculacao((int)$authUser['userId'], $jogadorId, $codigo);
        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    // POST /vinculacao/auto/confirmar
    public function autoConfirmar(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';

        RateLimiter::check('vinculacao_auto_ip', $ip, 10, 300);
        RateLimiter::check('vinculacao_auto_user', (string)$authUser['userId'], 6, 300);

        $input = $this->getJsonInput();
        $jogadorId = (int)($input['jogador_id'] ?? $input['jogadorId'] ?? 0);
        $codigo = (string)($input['codigo'] ?? '');

        $res = $this->service->confirmarAutoVinculacao((int)$authUser['userId'], $jogadorId, $codigo, $ip);
        http_response_code(200);
        echo json_encode(array_merge(['message' => 'Jogador vinculado com sucesso!'], $res), JSON_UNESCAPED_UNICODE);
    }

    // GET /vinculacao/minhas-solicitacoes
    public function minhasSolicitacoes(): void
    {
        $authUser = $this->requireAuthUser();
        $rows = $this->service->listarMinhasSolicitacoes((int)$authUser['userId']);
        http_response_code(200);
        echo json_encode($rows, JSON_UNESCAPED_UNICODE);
    }

    // POST /vinculacao/solicitacoes/{id}/responder
    public function responderSolicitacao(int $solicitacaoId): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('vinculacao_responder', (string)$authUser['userId'], 10, 300);

        $input = $this->getJsonInput();
        $acao = trim((string)($input['acao'] ?? ''));

        $res = $this->service->responderSolicitacao($solicitacaoId, (int)$authUser['userId'], $acao, $ip);
        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    // POST /admin/jogadores/{id}/codigo-vinculacao
    public function gerarCodigo(int $jogadorId): void
    {
        $authUser = $this->requireAuthUser();
        $input = $this->getJsonInput();
        $validade = isset($input['validade_horas']) ? max(1, min(720, (int)$input['validade_horas'])) : 72;

        $res = $this->service->gerarCodigoVinculacao($jogadorId, (int)$authUser['userId'], $validade);
        http_response_code(201);
        echo json_encode([
            'message' => 'Codigo de vinculacao gerado com sucesso!',
            'codigo_vinculacao' => $res,
        ], JSON_UNESCAPED_UNICODE);
    }

    // DELETE /admin/jogadores/{id}/codigo-vinculacao
    public function revogarCodigo(int $jogadorId): void
    {
        $authUser = $this->requireAuthUser();
        $this->service->revogarCodigoVinculacao($jogadorId, (int)$authUser['userId']);
        http_response_code(200);
        echo json_encode(['message' => 'Codigo de vinculacao revogado com sucesso.'], JSON_UNESCAPED_UNICODE);
    }

    // GET /admin/vinculacao/contas?q=
    public function buscarContas(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check(
            'vinculacao_admin_contas_user',
            (string)$authUser['userId'],
            self::BUSCAR_CONTAS_MAX_USER,
            self::BUSCAR_CONTAS_WINDOW
        );
        RateLimiter::check(
            'vinculacao_admin_contas_ip',
            $ip,
            self::BUSCAR_CONTAS_MAX_IP,
            self::BUSCAR_CONTAS_WINDOW
        );

        $q = trim((string)($_GET['q'] ?? ''));
        $contas = $this->service->buscarContasParaVinculacao($q, (int)$authUser['userId']);
        http_response_code(200);
        echo json_encode($contas, JSON_UNESCAPED_UNICODE);
    }

    // POST /admin/vinculacao/solicitar
    public function solicitarPeloOrganizador(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('vinculacao_admin_solicitar', $ip . '_' . $authUser['userId'], 15, 300);

        $input = $this->getJsonInput();
        $jogadorId = (int)($input['jogador_id'] ?? $input['jogadorId'] ?? 0);
        $usuarioId = (int)($input['usuario_id'] ?? $input['usuarioId'] ?? 0);
        $modo = trim((string)($input['modo_autorizacao'] ?? $input['modo'] ?? 'in_app'));
        $canal = trim((string)($input['canal_envio'] ?? $input['canal'] ?? 'app'));

        if ($jogadorId <= 0 || $usuarioId <= 0) {
            throw new HttpError('jogador_id e usuario_id sao obrigatorios.', 400);
        }

        $res = $this->service->solicitarVinculacaoPeloOrganizador(
            $jogadorId,
            $usuarioId,
            (int)$authUser['userId'],
            $modo,
            $canal
        );
        http_response_code(201);
        echo json_encode(array_merge([
            'message' => $modo === 'in_app'
                ? 'Solicitacao enviada! O titular recebera uma notificacao para autorizar a vinculacao.'
                : 'Codigo temporario enviado para o titular confirmar a vinculacao.',
        ], $res), JSON_UNESCAPED_UNICODE);
    }

    // POST /admin/vinculacao/solicitacoes/{id}/confirmar-assistido
    public function confirmarAssistido(int $solicitacaoId): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('vinculacao_otp_admin', $solicitacaoId . '_' . $authUser['userId'], 8, 300);

        $input = $this->getJsonInput();
        $codigo = (string)($input['codigo'] ?? '');

        $res = $this->service->confirmarVinculacaoAssistida($solicitacaoId, $codigo, (int)$authUser['userId'], $ip);
        http_response_code(200);
        echo json_encode(array_merge([
            'message' => 'Autorizacao confirmada! Conta vinculada ao jogador com sucesso.',
        ], $res), JSON_UNESCAPED_UNICODE);
    }

    // POST /admin/vinculacao/solicitacoes/{id}/cancelar
    public function cancelarSolicitacao(int $solicitacaoId): void
    {
        $authUser = $this->requireAuthUser();
        $this->service->cancelarSolicitacao($solicitacaoId, (int)$authUser['userId']);
        http_response_code(200);
        echo json_encode(['message' => 'Solicitacao cancelada com sucesso.'], JSON_UNESCAPED_UNICODE);
    }

    // POST /conta/contatos/solicitar-verificacao
    public function solicitarVerificacaoContato(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('contato_verif_solicitar_ip', $ip, 10, 600);
        RateLimiter::check('contato_verif_solicitar_user', (string)$authUser['userId'], 5, 600);

        $input = $this->getJsonInput();
        $canal = trim((string)($input['canal'] ?? ''));
        $destino = isset($input['destino']) ? trim((string)$input['destino']) : null;

        $res = $this->service->solicitarVerificacaoContato((int)$authUser['userId'], $canal, $destino);
        http_response_code(200);
        echo json_encode($res, JSON_UNESCAPED_UNICODE);
    }

    // POST /conta/contatos/confirmar-verificacao
    public function confirmarVerificacaoContato(): void
    {
        $authUser = $this->requireAuthUser();
        $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
        RateLimiter::check('contato_verif_confirmar', $ip . '_' . $authUser['userId'], 10, 600);

        $input = $this->getJsonInput();
        $canal = trim((string)($input['canal'] ?? ''));
        $codigo = trim((string)($input['codigo'] ?? ''));

        $res = $this->service->confirmarVerificacaoContato((int)$authUser['userId'], $canal, $codigo);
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
        return $input ?? [];
    }
}
