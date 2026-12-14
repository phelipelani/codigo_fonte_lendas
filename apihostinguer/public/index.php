<?php
/**
 * API FutLendas
 * Arquivo: public/index.php
 *
 * Versão mesclada (jun/2026): base = index do servidor (inclui rotas do /campo,
 * mural do álbum, presenca reenviar/sincronizar, debug) + melhorias de
 * segurança/performance (CORS restrito, rate limit, cache, validações).
 */

error_reporting(E_ALL);
ini_set('display_errors', 0);
ini_set('log_errors', 1);

// Carrega env ANTES dos headers (CORS depende de FRONTEND_URL)
require_once __DIR__ . '/../config/env.php';

// Headers CORS — restringe aos domínios configurados no .env
// FRONTEND_URL = domínio principal; FRONTEND_URL_EXTRA = outros (separados por vírgula,
// ex: www. e o domínio do front do /campo se for diferente)
$allowedOrigins = array_filter(array_map('trim', explode(',',
    ($_ENV['FRONTEND_URL'] ?? 'http://localhost:5173') . ',' .
    ($_ENV['FRONTEND_URL_EXTRA'] ?? '')
)));
$origin = $_SERVER['HTTP_ORIGIN'] ?? '';
$isAllowedDomain = (bool)preg_match('#^https?://([a-z0-9\-]+\.)*futlendas\.com\.br(:\d+)?$#i', $origin);
$isLocalhost = (bool)preg_match('#^(https?://(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?|capacitor://localhost|ionic://localhost)$#i', $origin);
if (in_array($origin, $allowedOrigins, true) || $isAllowedDomain || $isLocalhost) {
    header("Access-Control-Allow-Origin: {$origin}");
} elseif (empty($origin)) {
    // Requisição sem Origin (curl, Postman, server-side) — permite
    header('Access-Control-Allow-Origin: ' . ($allowedOrigins[0] ?? '*'));
}
header('Access-Control-Allow-Methods: GET, POST, PUT, PATCH, DELETE, OPTIONS');
header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With, Accept, Origin, Cache-Control, Pragma, Expires');
header('Access-Control-Max-Age: 86400');
header('Vary: Origin');

// Não força JSON em rotas OAuth ou Proxy de imagens
$requestUri    = $_SERVER['REQUEST_URI'] ?? '';
$isSpecialRoute = strpos($requestUri, '/auth/google') !== false
               || strpos($requestUri, '/mp/callback')  !== false
               || strpos($requestUri, '/proxy-image')  !== false;
if (!$isSpecialRoute) {
    header('Content-Type: application/json; charset=utf-8');
}

if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
    http_response_code(200);
    exit;
}

// Proxy de imagens (resolve CORS para o Canvas do Vestiário e compartilhamento social)
if ($_SERVER['REQUEST_METHOD'] === 'GET' && strpos($requestUri, '/proxy-image') !== false) {
    header('Access-Control-Allow-Origin: *');
    header('Access-Control-Allow-Methods: GET, OPTIONS');
    header('Access-Control-Allow-Headers: Content-Type, Authorization, X-Requested-With');

    $imageUrl = $_GET['url'] ?? '';
    if (empty($imageUrl) || !preg_match('#^https?://bucketfutlendas\.s3[a-z0-9\.\-]*\.amazonaws\.com/#i', $imageUrl)) {
        http_response_code(400);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => true, 'message' => 'URL não permitida para proxy.']);
        exit;
    }

    $ch = curl_init($imageUrl);
    curl_setopt($ch, CURLOPT_RETURNTRANSFER, true);
    curl_setopt($ch, CURLOPT_FOLLOWLOCATION, true);
    curl_setopt($ch, CURLOPT_SSL_VERIFYPEER, false);
    curl_setopt($ch, CURLOPT_TIMEOUT, 15);
    $imgData = curl_exec($ch);
    $httpCode = curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $cType = curl_getinfo($ch, CURLINFO_CONTENT_TYPE);
    curl_close($ch);

    if ($httpCode === 200 && $imgData) {
        header('Content-Type: ' . ($cType ?: 'image/png'));
        header('Cache-Control: public, max-age=604800');
        echo $imgData;
        exit;
    } else {
        http_response_code(404);
        header('Content-Type: application/json; charset=utf-8');
        echo json_encode(['error' => true, 'message' => 'Imagem não encontrada no S3.']);
        exit;
    }
}

// Imports
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/utils/RateLimiter.php';
require_once __DIR__ . '/../src/utils/Cache.php';
require_once __DIR__ . '/../src/utils/JWT.php';
require_once __DIR__ . '/../src/middleware/AuthMiddleware.php';
require_once __DIR__ . '/../src/controllers/AuthController.php';
require_once __DIR__ . '/../src/controllers/JogadorController.php';
require_once __DIR__ . '/../src/services/VinculacaoJogadorService.php';
require_once __DIR__ . '/../src/controllers/VinculacaoController.php';
require_once __DIR__ . '/../src/controllers/TimeController.php';
require_once __DIR__ . '/../src/controllers/ConviteController.php';
require_once __DIR__ . '/../src/controllers/CampeonatoController.php';
require_once __DIR__ . '/../src/controllers/RodadaController.php';
require_once __DIR__ . '/../src/utils/Pontos.php';
require_once __DIR__ . '/../src/services/StatsService.php';
require_once __DIR__ . '/../src/controllers/AnalyticsController.php';
require_once __DIR__ . '/../src/controllers/NotificacoesController.php';
require_once __DIR__ . '/../src/controllers/StatsController.php';
require_once __DIR__ . '/../src/controllers/LigaController.php';
require_once __DIR__ . '/../src/controllers/AlbumController.php';
require_once __DIR__ . '/../src/controllers/BetsController.php';
require_once __DIR__ . '/../src/controllers/DashboardController.php';
require_once __DIR__ . '/../src/services/CarteiraService.php';
require_once __DIR__ . '/../src/services/XpCarreiraService.php';
require_once __DIR__ . '/../src/controllers/XpController.php';
require_once __DIR__ . '/../src/services/MercadoPagoService.php';
require_once __DIR__ . '/../src/services/FinanceiroRecargaService.php';
require_once __DIR__ . '/../src/controllers/FinanceiroRecargaController.php';

// Tratamento de erros
function sendApiError(Throwable $e): void
{
    if (!headers_sent()) {
        header('Content-Type: application/json; charset=utf-8');
    }

    $code = 500;
    $data = ['error' => true, 'message' => 'Erro interno do servidor.'];

    // Em produção, detalhes de erros internos vão só para o error_log —
    // nunca para o cliente (evita vazar estrutura do banco/queries).
    $isProd = ($_ENV['APP_ENV'] ?? 'production') === 'production';

    if ($e instanceof HttpError) {
        $code = $e->getStatusCode();
        $data = $e->toArray();
    } else {
        error_log('[API ERROR] ' . get_class($e) . ': ' . $e->getMessage() . ' em ' . $e->getFile() . ':' . $e->getLine());

        // PDOException.getCode() retorna SQLSTATE string (ex: '42S22') — nunca usar como HTTP code
        $numericCode = is_numeric($e->getCode()) ? (int) $e->getCode() : 0;
        if ($numericCode >= 100 && $numericCode <= 599) {
            $code = $numericCode;
        }

        if ($e instanceof PDOException) {
            $sqlState = (string) $e->getCode();
            if (str_starts_with($sqlState, '42S22')) {
                $data['message'] = 'Coluna nao encontrada no banco. Verifique as migrations.';
            } elseif (str_starts_with($sqlState, '42S02')) {
                $data['message'] = 'Tabela nao encontrada no banco. Verifique as migrations.';
            } elseif (str_starts_with($sqlState, '23000')) {
                $data['message'] = 'Registro duplicado ou violacao de chave.';
            } else {
                $data['message'] = $isProd ? 'Erro interno no banco de dados.' : 'Erro no banco: ' . $e->getMessage();
            }
            if (!$isProd) {
                $data['sqlstate'] = $sqlState;
            }
        } else {
            $data['message'] = $isProd ? 'Erro interno do servidor.' : $e->getMessage();
        }
    }

    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function jsonResponse(mixed $data, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($data, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

/**
 * Serve a resposta do cache se existir; senão executa o handler,
 * captura a saída JSON e guarda no cache por $ttl segundos.
 * Usado nos endpoints pesados de stats/analytics (dados globais, sem nada por usuário).
 */
function cachedJsonRoute(string $cacheKey, callable $handler, int $ttl = 300): void
{
    $hit = Cache::get($cacheKey);
    if ($hit !== null) {
        http_response_code(200);
        echo $hit;
        exit;
    }

    ob_start();
    $handler();
    $out = ob_get_clean();

    if ($out !== false && $out !== '' && http_response_code() === 200) {
        Cache::set($cacheKey, $out, $ttl);
    }

    echo $out;
    exit;
}

try {
    // Rotas /campo usam banco proprio (CampoDatabase, localhost). Evita abrir a
    // conexao REMOTA do Futlendas (srv791) a toa em cada request do /campo.
    $isCampoReq = strpos($_SERVER['REQUEST_URI'] ?? '', '/campo') !== false;
    $db     = $isCampoReq ? null : Database::getInstance();
    $method = $_SERVER['REQUEST_METHOD'];
    $uri    = parse_url($_SERVER['REQUEST_URI'], PHP_URL_PATH);

    // Remove base path
    $baseDir = dirname($_SERVER['SCRIPT_NAME']);
    $path    = $uri;
    if ($baseDir !== '/' && strpos($path, $baseDir) === 0) {
        $path = substr($path, strlen($baseDir));
    }

    $path = preg_replace('#^/public#', '', $path);
    $path = preg_replace('#^/api#', '', $path);

    if ($path !== '/' && str_ends_with($path, '/')) {
        $path = rtrim($path, '/');
    }

    if (($_ENV['APP_DEBUG'] ?? '') === 'true') {
        error_log("[ROUTE] {$method} {$path}");
    }

    // Qualquer escrita no Futlendas invalida o cache de stats/analytics.
    // Custo ~zero; garante que rankings nunca fiquem desatualizados após uma ação.
    if (!$isCampoReq && $method !== 'GET' && $method !== 'OPTIONS') {
        Cache::clear();
    }

    // =========================================================
    // HEALTH CHECK
    // =========================================================
    if ($path === '/' && $method === 'GET') {
        jsonResponse(['status' => 'ok', 'message' => 'FutLendas API On!']);
    }

    // =========================================================
    // MIGRATIONS — runner via browser
    // GET /migrations/run?token=MIGRATION_TOKEN
    // (o .htaccess manda tudo para o index.php, então o run.php
    //  precisa ser roteado por aqui; o token é validado dentro dele)
    // =========================================================
    if (preg_match('#^/migrations/run(\.php)?$#', $path) && $method === 'GET') {
        header('Content-Type: text/html; charset=utf-8');
        require __DIR__ . '/../migrations/run.php';
        exit;
    }

    // =========================================================
    // AUTH — Públicas
    // =========================================================
    if ($path === '/auth/login' && $method === 'POST') {
        // 10 tentativas por IP em 60 segundos
        RateLimiter::check('login', $_SERVER['REMOTE_ADDR'] ?? 'unknown', 10, 60);
        (new AuthController())->login(); exit;
    }

    if ($path === '/auth/google' && $method === 'GET') {
        (new AuthController())->googleRedirect(); exit;
    }

    if ($path === '/auth/google/callback' && $method === 'GET') {
        (new AuthController())->googleCallback(); exit;
    }

    if ($path === '/auth/forgot-password' && $method === 'POST') {
        // 3 tentativas por IP em 5 minutos (evita spam de email)
        RateLimiter::check('forgot_password', $_SERVER['REMOTE_ADDR'] ?? 'unknown', 3, 300);
        (new AuthController())->forgotPassword(); exit;
    }

    if ($path === '/auth/reset-password' && $method === 'POST') {
        // 5 tentativas por IP em 5 minutos
        RateLimiter::check('reset_password', $_SERVER['REMOTE_ADDR'] ?? 'unknown', 5, 300);
        (new AuthController())->resetPassword(); exit;
    }

    if ($path === '/auth/register' && $method === 'POST') {
        // 5 tentativas por IP em 5 minutos
        RateLimiter::check('register', $_SERVER['REMOTE_ADDR'] ?? 'unknown', 5, 300);
        (new AuthController())->register(); exit;
    }

    if ($path === '/auth/cadastro' && $method === 'POST') {
        // 5 tentativas por IP em 5 minutos
        RateLimiter::check('cadastro', $_SERVER['REMOTE_ADDR'] ?? 'unknown', 5, 300);
        (new AuthController())->cadastro(); exit;
    }

    // =========================================================
    // AUTH — Protegidas
    // =========================================================
    if ($path === '/auth/me' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AuthController())->me(); exit;
    }

    // =========================================================
    // CONVITES — Públicas
    // =========================================================

    // GET /auth/convite/validar/{token}  — alias front
    if (preg_match('#^/auth/convite/validar/([a-f0-9-]+)$#', $path, $m) && $method === 'GET') {
        (new ConviteController())->validate($m[1]); exit;
    }

    // GET /convites/{token}
    if (preg_match('#^/convites/([a-f0-9-]+)$#', $path, $m) && $method === 'GET') {
        (new ConviteController())->validate($m[1]); exit;
    }

    // POST /auth/convite/ativar  — alias front (AtivarContaPage)
    if ($path === '/auth/convite/ativar' && $method === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $token = $input['token'] ?? '';
        if (empty($token)) {
            throw new HttpError('Token é obrigatório.', 400);
        }
        (new ConviteController())->aceitar($token); exit;
    }

    // POST /convites/{token}/aceitar
    if (preg_match('#^/convites/([a-f0-9-]+)/aceitar$#', $path, $m) && $method === 'POST') {
        (new ConviteController())->aceitar($m[1]); exit;
    }

    // =========================================================
    // CONVITES — Protegidas (admin)
    // =========================================================

    // POST /convites — gerar convite (admin)
    if ($path === '/convites' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new ConviteController())->store(); exit;
    }

    // POST /auth/convite/gerar  — alias front (JogadorCard) — admin
    if ($path === '/auth/convite/gerar' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new ConviteController())->store(); exit;
    }

    // =========================================================
    // JOGADORES
    // =========================================================
    if ($path === '/jogadores' && $method === 'GET') {
        AuthMiddleware::handle();
        (new JogadorController())->index(); exit;
    }

    if ($path === '/jogadores' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new JogadorController())->store(); exit;
    }

    if (preg_match('#^/jogadores/(\d+)/perfil-completo$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new JogadorController())->perfilCompleto((int)$m[1]); exit;
    }

    if (preg_match('#^/jogadores/(\d+)/vestiario-config$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::handle();
        (new JogadorController())->updateVestiarioConfig((int)$m[1]); exit;
    }

    if (preg_match('#^/jogadores/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new JogadorController())->show((int)$m[1]); exit;
    }

    if (preg_match('#^/jogadores/(\d+)$#', $path, $m) && $method === 'PUT') {
        // Qualquer logado: o dono edita o PRÓPRIO perfil (nome/foto).
        // A permissão fina (dono vs admin, campos técnicos) é feita no controller.
        AuthMiddleware::handle();
        (new JogadorController())->update((int)$m[1]); exit;
    }

    // PUT /jogadores/{id}/details — usado pelo useUpdateJogador e useUpdateJogadoresBatch
    if (preg_match('#^/jogadores/(\d+)/details$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new JogadorController())->updateDetails((int)$m[1]); exit;
    }

    if (preg_match('#^/jogadores/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new JogadorController())->destroy((int)$m[1]); exit;
    }

    // =========================================================
    // TIMES
    // =========================================================
    if ($path === '/times' && $method === 'GET') {
        AuthMiddleware::handle();
        (new TimeController())->index(); exit;
    }

    if ($path === '/times' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new TimeController())->store(); exit;
    }

    if (preg_match('#^/times/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new TimeController())->show((int)$m[1]); exit;
    }

    if (preg_match('#^/times/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new TimeController())->update((int)$m[1]); exit;
    }

    if (preg_match('#^/times/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new TimeController())->destroy((int)$m[1]); exit;
    }

    // GET /times/{id}/jogadores
    if (preg_match('#^/times/(\d+)/jogadores$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new TimeController())->jogadores((int)$m[1]); exit;
    }

    // POST /times/{id}/jogadores — adicionar jogador ao time (admin)
    if (preg_match('#^/times/(\d+)/jogadores$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new TimeController())->addJogador((int)$m[1]); exit;
    }

    // PUT /times/{id}/jogadores/{jogadorId}/role — alterar role no time (admin)
    if (preg_match('#^/times/(\d+)/jogadores/(\d+)/role$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new TimeController())->updateRole((int)$m[1], (int)$m[2]); exit;
    }

    // DELETE /times/{id}/jogadores/{jogadorId} — remover jogador do time (admin)
    if (preg_match('#^/times/(\d+)/jogadores/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new TimeController())->removeJogador((int)$m[1], (int)$m[2]); exit;
    }

    // =========================================================
    // LIGAS — delegado ao LigaController
    // =========================================================
    if ($path === '/ligas' && $method === 'GET') {
        AuthMiddleware::handle();
        (new LigaController())->index(); exit;
    }
    if ($path === '/ligas' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new LigaController())->store(); exit;
    }
    if (preg_match('#^/ligas/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new LigaController())->show((int)$m[1]); exit;
    }
    if (preg_match('#^/ligas/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new LigaController())->update((int)$m[1]); exit;
    }
    if (preg_match('#^/ligas/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new LigaController())->destroy((int)$m[1]); exit;
    }
    if (preg_match('#^/ligas/(\d+)/finalizar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new LigaController())->finalizar((int)$m[1]); exit;
    }

    // =========================================================
    // RODADAS — delegado ao RodadaController
    // =========================================================

        // =========================================================
    // RACHÕES — Módulo Independente de Rachões
    // =========================================================
    if ($path === '/rachoes/stats' && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->rachoesStats(); exit;
    }
    if ($path === '/rachoes' && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->listRachoes(); exit;
    }
    if ($path === '/rachoes' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->createRachao(); exit;
    }
    if (preg_match('#^/rachoes/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->show((int)$m[1]); exit;
    }
    if (preg_match('#^/rachoes/(\d+)/config$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->updateRachaoConfig((int)$m[1]); exit;
    }
    if (preg_match('#^/rachoes/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->destroy((int)$m[1], true); exit;
    }

    // Criar rodada (admin)
    if (preg_match('#^/rodadas/liga/(\d+)$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->createForLiga((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/campeonato/(\d+)$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->createForCampeonato((int)$m[1]); exit;
    }

    // Listar rodadas
    if (preg_match('#^/rodadas/liga/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->listByLiga((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/campeonato/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->listByCampeonato((int)$m[1]); exit;
    }

    // Rodada: show / update / delete / finalizar
    if (preg_match('#^/rodadas/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->show((int)$m[1]); exit;
    }
    // GET /rodadas/:id/premios
    if (preg_match('#^/rodadas/(\d+)/premios$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->getPremios((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->update((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->destroy((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)/finalizar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->finalizar((int)$m[1]); exit;
    }

    // Recalcular prêmios de uma rodada já finalizada (corrige dados errados) — admin
    // Usa ReflectionMethod para funcionar com salvarPremiosRodada público OU privado
    if (preg_match('#^/rodadas/(\d+)/recalcular-premios$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $rc = new RodadaController();
        $rodadaId = (int)$m[1];
        try {
            $ref = new ReflectionMethod($rc, 'salvarPremiosRodada');
            $ref->setAccessible(true);
            $ref->invoke($rc, $rodadaId);
            jsonResponse(['success' => true, 'message' => "Prêmios da rodada {$rodadaId} recalculados com sucesso."]);
        } catch (Throwable $e) {
            jsonResponse(['error' => true, 'message' => $e->getMessage()], 500);
        }
    }

    // Recalcular prêmios de TODAS as rodadas finalizadas (fix geral) — admin
    if ($path === '/rodadas/recalcular-todos-premios' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        try {
            $pdo = Database::getInstance()->getConnection();
            $rodadas = $pdo->query("SELECT id, data FROM rodadas WHERE status = 'finalizada' ORDER BY data ASC")->fetchAll(PDO::FETCH_ASSOC);
            $rc = new RodadaController();
            $ref = new ReflectionMethod($rc, 'salvarPremiosRodada');
            $ref->setAccessible(true);
            $resultados = [];
            foreach ($rodadas as $r) {
                try {
                    $ref->invoke($rc, (int)$r['id']);
                    $resultados[] = ['rodada_id' => (int)$r['id'], 'data' => $r['data'], 'status' => 'ok'];
                } catch (Throwable $ex) {
                    $resultados[] = ['rodada_id' => (int)$r['id'], 'data' => $r['data'], 'status' => 'erro', 'message' => $ex->getMessage()];
                }
            }
            jsonResponse(['success' => true, 'total' => count($rodadas), 'resultados' => $resultados]);
        } catch (Throwable $e) {
            jsonResponse(['error' => true, 'message' => $e->getMessage()], 500);
        }
    }

    // Recalcular Cartolendas completo (pontos, preços, patrimônio) — admin
    if ($path === '/cartolendas/recalcular' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $rc = new RodadaController();
        $result = $rc->recalcularCartolendas();
        jsonResponse($result);
        exit;
    }

    // Rodada: jogadores / sync / elenco
    if (preg_match('#^/rodadas/(\d+)/jogadores$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->jogadores((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)/sync-jogadores$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->syncJogadores((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)/elenco$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->elenco((int)$m[1]); exit;
    }

    // Rodada: times / substituição
    if (preg_match('#^/rodadas/(\d+)/times$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->getTimes((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)/times$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->saveTimes((int)$m[1]); exit;
    }
    if (preg_match('#^/rodadas/(\d+)/substituicao$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->substituicao((int)$m[1]); exit;
    }

    // =========================================================
    // PARTIDAS — delegado ao RodadaController
    // =========================================================

    // Globais — deve vir ANTES do match /partidas/{id}
    if ($path === '/partidas/globais' && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->partidasGlobais(); exit;
    }

    // Criar partida vazia na rodada (admin)
    if (preg_match('#^/rodadas/(\d+)/partidas$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->createPartida((int)$m[1]); exit;
    }

    // Listar partidas de uma rodada (qualquer usuário logado)
    if (preg_match('#^/campeonatos/rodada/(\d+)/partidas$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->getPartidas((int)$m[1]); exit;
    }
    // Salvar partida (admin)
    if (preg_match('#^/campeonatos/rodada/(\d+)/partida$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->salvarPartida((int)$m[1]); exit;
    }

    // Partida: finalizar / detalhes / editar / deletar
    if (preg_match('#^/partidas/(\d+)/finalizar$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->finalizarPartida((int)$m[1]); exit;
    }
    if (preg_match('#^/partidas/(\d+)/detalhes$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new RodadaController())->detalhesPartida((int)$m[1]); exit;
    }
    if (preg_match('#^/partidas/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->editarPartida((int)$m[1]); exit;
    }
    if (preg_match('#^/partidas/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->deletarPartida((int)$m[1]); exit;
    }

    // Batch update jogadores (notas/recuado) — admin
    if ($path === '/jogadores/batch' && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new RodadaController())->updateJogadoresBatch(); exit;
    }

    // =========================================================
    // ANALYTICS
    // =========================================================
    if ($path === '/analytics/panoramica' && $method === 'GET') {
        AuthMiddleware::handle();
        cachedJsonRoute('analytics_panoramica', fn() => (new AnalyticsController())->panoramica());
    }

    // POST /recalc-cartoes (somente admin autenticado)
    if ($path === '/recalc-cartoes' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $db = Database::getInstance();
        $partidas = $db->fetchAll('SELECT id FROM campeonato_partidas');
        foreach ($partidas as $p) {
            $eventos = $db->fetchAll('SELECT * FROM campeonato_eventos_partida WHERE partida_id = ?', [$p['id']]);
            $amarelos = []; $azuis = []; $vermelhos = [];
            foreach ($eventos as $e) {
                if ($e['tipo'] === 'cartao_amarelo') $amarelos[$e['jogador_id']] = ($amarelos[$e['jogador_id']] ?? 0) + 1;
                if ($e['tipo'] === 'cartao_azul') $azuis[$e['jogador_id']] = ($azuis[$e['jogador_id']] ?? 0) + 1;
                if ($e['tipo'] === 'cartao_vermelho') $vermelhos[$e['jogador_id']] = ($vermelhos[$e['jogador_id']] ?? 0) + 1;
            }
            foreach (array_unique(array_merge(array_keys($amarelos), array_keys($azuis), array_keys($vermelhos))) as $jogId) {
                $ca = $amarelos[$jogId] ?? 0;
                $caz = $azuis[$jogId] ?? 0;
                $cv = $vermelhos[$jogId] ?? 0;
                if ($ca > 0 || $caz > 0 || $cv > 0) {
                    $db->execute('UPDATE campeonato_estatisticas_partida SET cartoes_amarelos = ?, cartoes_azuis = ?, cartoes_vermelhos = ? WHERE partida_id = ? AND jogador_id = ?', [$ca, $caz, $cv, $p['id'], $jogId]);
                }
            }
        }
        jsonResponse(['success' => true, 'message' => 'Cartões recalculados com sucesso.']);
    }

    // GET /analytics/geral (suporta filtro opcional ?ano=YYYY)
    if ($path === '/analytics/geral' && $method === 'GET') {
        AuthMiddleware::handle();
        $rawAnoCache = isset($_GET['ano']) ? trim((string)$_GET['ano']) : '';
        $anoCacheKey = ($rawAnoCache !== '' && preg_match('/^\d{4}$/', $rawAnoCache))
            ? $rawAnoCache
            : (($rawAnoCache === '' || strtolower($rawAnoCache) === 'todos') ? 'todos' : 'invalid_' . md5($rawAnoCache));
        cachedJsonRoute("analytics_geral_{$anoCacheKey}", fn() => (new AnalyticsController())->geral());
    }

    // GET /analytics/jogador/:id
    if (preg_match('#^/analytics/jogador/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AnalyticsController())->jogador((int)$m[1]); exit;
    }

    // GET /analytics/time/:id
    if (preg_match('#^/analytics/time/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AnalyticsController())->time((int)$m[1]); exit;
    }

    // GET /analytics/sinergia
    if ($path === '/analytics/sinergia' && $method === 'GET') {
        AuthMiddleware::handle();
        cachedJsonRoute('analytics_sinergia', fn() => (new AnalyticsController())->sinergia());
    }

    // GET /analytics/confronto/:idA/:idB
    if (preg_match('#^/analytics/confronto/(\d+)/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AnalyticsController())->confronto((int)$m[1], (int)$m[2]); exit;
    }

    // =========================================================
    // NOTIFICAÇÕES
    // =========================================================
    if ($path === '/notificacoes' && $method === 'GET') {
        AuthMiddleware::handle();
        (new NotificacoesController())->index(); exit;
    }
    if ($path === '/notificacoes/count' && $method === 'GET') {
        AuthMiddleware::handle();
        (new NotificacoesController())->count(); exit;
    }
    if (preg_match('#^/notificacoes/(\d+)/ler$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::handle();
        (new NotificacoesController())->marcarLida((int)$m[1]); exit;
    }
    if ($path === '/notificacoes/ler-todas' && $method === 'PUT') {
        AuthMiddleware::handle();
        (new NotificacoesController())->marcarTodasLidas(); exit;
    }

    // =========================================================
    // CAMPEONATOS — CRUD
    // =========================================================
    if ($path === '/campeonatos' && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->index();
        exit;
    }
    if ($path === '/campeonatos' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->store();
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->show((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->update((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->destroy((int)$m[1]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — TIMES
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/times$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->times((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/times$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->addTime((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/times/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->removeTime((int)$m[1], (int)$m[2]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — ELENCO (gerenciamento mid-season)
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/elenco$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->elencoCompleto((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/elenco/adicionar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->adicionarJogadorElenco((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/elenco/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->removerJogadorElenco((int)$m[1], (int)$m[2]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — AÇÕES
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/iniciar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->iniciar((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/finalizar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->finalizar((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/foto-campeao$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->fotoCampeao((int)$m[1]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — CLASSIFICAÇÃO E STATS
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/classificacao$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->classificacao((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/rivalidades$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->rivalidades((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/estatisticas-jogadores$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->estatisticasJogadores((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/stats-avancadas$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->statsAvancadas((int)$m[1]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — FASE DE GRUPOS
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/fase-grupos/partidas$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->faseGruposPartidas((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/fase-grupos/iniciar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->faseGruposIniciar((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/fase-grupos/classificacao$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->faseGruposClassificacao((int)$m[1]);
        exit;
    }
    if (preg_match('#^/campeonatos/(\d+)/fase-grupos/finalizar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->faseGruposFinalizar((int)$m[1]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — MATA-MATA BRACKET
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/mata-mata/bracket$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new CampeonatoController())->mataMatabracket((int)$m[1]);
        exit;
    }

    // CAMPEONATOS — REPARO BRACKET (corrige final ausente) — admin
    // method_exists: protege caso o RodadaController do servidor ainda não tenha o método
    if (preg_match('#^/campeonatos/(\d+)/mata-mata/reparar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $rc = new RodadaController();
        if (!method_exists($rc, 'repararBracket')) {
            throw new HttpError('repararBracket indisponível nesta versão do RodadaController. Atualize o arquivo no servidor.', 501);
        }
        $rc->repararBracket((int)$m[1]);
        exit;
    }

    // =========================================================
    // CAMPEONATOS — SORTEIO
    // =========================================================
    if (preg_match('#^/campeonatos/(\d+)/criar-times-sorteio$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->criarTimesSorteio((int)$m[1]);
        exit;
    }
    if ($path === '/jogadores/sync-por-nomes' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new CampeonatoController())->syncJogadoresPorNomes();
        exit;
    }

    // POST /campeonatos/:id/recalcular-premios — recalcula MVP, artilheiro, garçom, etc. (admin)
    if (preg_match('#^/campeonatos/(\d+)/recalcular-premios$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $cc = new CampeonatoController();
        if (!method_exists($cc, 'salvarPremiosCampeonato')) {
            throw new HttpError('salvarPremiosCampeonato indisponível nesta versão do CampeonatoController. Atualize o arquivo no servidor.', 501);
        }
        $campId  = (int)$m[1];
        $premios = $cc->salvarPremiosCampeonato($campId);
        jsonResponse(['success' => true, 'campeonato_id' => $campId, 'premios' => $premios]);
    }

    // POST /campeonatos/recalcular-todos-premios — recalcula todos os campeonatos finalizados (admin)
    if ($path === '/campeonatos/recalcular-todos-premios' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $cc = new CampeonatoController();
        if (!method_exists($cc, 'salvarPremiosCampeonato')) {
            throw new HttpError('salvarPremiosCampeonato indisponível nesta versão do CampeonatoController. Atualize o arquivo no servidor.', 501);
        }
        $pdo   = Database::getInstance()->getConnection();
        $camps = $pdo->query("SELECT id, nome FROM campeonatos WHERE status = 'finalizado' ORDER BY data ASC")->fetchAll(PDO::FETCH_ASSOC);
        $resultado = [];
        foreach ($camps as $c) {
            try {
                $premios = $cc->salvarPremiosCampeonato((int)$c['id']);
                $resultado[] = ['campeonato_id' => (int)$c['id'], 'nome' => $c['nome'], 'status' => 'ok', 'premios' => count($premios)];
            } catch (Throwable $ex) {
                $resultado[] = ['campeonato_id' => (int)$c['id'], 'nome' => $c['nome'], 'status' => 'erro', 'message' => $ex->getMessage()];
            }
        }
        jsonResponse(['success' => true, 'total' => count($camps), 'resultado' => $resultado]);
    }

    // POST /campeonatos/:id/registrar-vencedores — corrige campeonatos antigos que
    // foram finalizados antes do fix (não tinham jogador_id em campeonato_vencedores)
    if (preg_match('#^/campeonatos/(\d+)/registrar-vencedores$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        $campId = (int)$m[1];
        $pdo    = Database::getInstance()->getConnection();

        $camp = $pdo->prepare("SELECT id, time_campeao_id FROM campeonatos WHERE id = ?");
        $camp->execute([$campId]);
        $camp = $camp->fetch(PDO::FETCH_ASSOC);

        if (!$camp || !$camp['time_campeao_id']) {
            throw new HttpError('Campeonato não encontrado ou sem campeão definido.', 404);
        }

        $campeaoId = (int)$camp['time_campeao_id'];

        // Garante registro do time
        $pdo->prepare("INSERT IGNORE INTO campeonato_vencedores (campeonato_id, time_id, posicao) VALUES (?, ?, 1)")
            ->execute([$campId, $campeaoId]);

        // Busca jogadores que jogaram pelo time campeão neste campeonato
        $stmt = $pdo->prepare("
            SELECT DISTINCT ep.jogador_id
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id
                AND cp.campeonato_id = ?
                AND cp.status = 'finalizada'
            WHERE ep.time_id = ?
        ");
        $stmt->execute([$campId, $campeaoId]);
        $jogadores = $stmt->fetchAll(PDO::FETCH_ASSOC);

        $ins = $pdo->prepare("INSERT IGNORE INTO campeonato_vencedores (campeonato_id, jogador_id, time_id, posicao) VALUES (?, ?, ?, 1)");
        foreach ($jogadores as $jog) {
            $ins->execute([$campId, (int)$jog['jogador_id'], $campeaoId]);
        }

        jsonResponse([
            'success'   => true,
            'campeonato_id' => $campId,
            'time_campeao_id' => $campeaoId,
            'jogadores_registrados' => count($jogadores),
        ]);
    }

    // =========================================================
    // UPLOAD DE FOTO — AWS S3
    // =========================================================
    if ($path === '/upload/foto' && $method === 'POST') {
        AuthMiddleware::handle();

        if (empty($_FILES['foto'])) {
            throw new HttpError('Nenhum arquivo enviado. Use o campo "foto".', 400);
        }

        $file = $_FILES['foto'];
        if ($file['size'] > 5 * 1024 * 1024) {
            throw new HttpError('Maximo 5MB.', 400);
        }

        // Valida pelo CONTEUDO do arquivo (finfo), nao pelo MIME enviado
        // pelo cliente — impede upload de arquivos disfarçados de imagem.
        $extPorMime = [
            'image/jpeg'    => 'jpg',
            'image/png'     => 'png',
            'image/webp'    => 'webp',
            'image/gif'     => 'gif',
            'image/svg+xml' => 'svg',
        ];
        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $mime  = $finfo->file($file['tmp_name']) ?: '';

        // SVG pode ser detectado como XML/texto — aceita se a extensao for .svg e o conteudo tiver <svg
        if (!isset($extPorMime[$mime]) && in_array($mime, ['text/xml', 'application/xml', 'text/plain'], true)) {
            $extOriginal = strtolower(pathinfo($file['name'], PATHINFO_EXTENSION));
            $inicio      = (string) file_get_contents($file['tmp_name'], false, null, 0, 4096);
            if ($extOriginal === 'svg' && stripos($inicio, '<svg') !== false) {
                $mime = 'image/svg+xml';
            }
        }

        if (!isset($extPorMime[$mime])) {
            throw new HttpError('Arquivo nao e uma imagem valida. Use JPEG, PNG, WEBP, GIF ou SVG.', 400);
        }

        // Normaliza tipo e extensao a partir do MIME real detectado
        $file['type'] = $mime;
        $file['name'] = 'upload.' . $extPorMime[$mime];

        $pasta = preg_replace('/[^a-z0-9_-]/', '', strtolower($_GET['pasta'] ?? 'uploads'));

        require_once __DIR__ . '/../src/utils/S3Client.php';

        try {
            $url = S3Client::upload($file, $pasta);
            jsonResponse(['url' => $url]);
        } catch (Exception $ex) {
            throw new HttpError('Erro ao fazer upload: ' . $ex->getMessage(), 500);
        }
    }

    // =========================================================
    // PROXY DE IMAGEM — CORS Safe para processamento de IA/Canvas
    // =========================================================
    if ($path === '/proxy/foto' && $method === 'GET') {
        $targetUrl = $_GET['url'] ?? '';
        if (empty($targetUrl) || !filter_var($targetUrl, FILTER_VALIDATE_URL)) {
            throw new HttpError('URL de imagem invalida.', 400);
        }

        $scheme = parse_url($targetUrl, PHP_URL_SCHEME);
        if (!in_array($scheme, ['http', 'https'], true)) {
            throw new HttpError('Esquema de URL nao suportado.', 400);
        }

        $ctx = stream_context_create([
            'http' => [
                'timeout' => 15,
                'header'  => "User-Agent: FutLendas/1.0\r\n"
            ]
        ]);

        $imgData = @file_get_contents($targetUrl, false, $ctx);
        if ($imgData === false) {
            throw new HttpError('Nao foi possivel carregar a imagem original.', 502);
        }

        $finfo = new finfo(FILEINFO_MIME_TYPE);
        $detectedMime = $finfo->buffer($imgData) ?: 'image/jpeg';

        header('Content-Type: ' . $detectedMime);
        header('Access-Control-Allow-Origin: *');
        header('Cache-Control: public, max-age=86400');
        echo $imgData;
        exit;
    }

    // =========================================================
    // DASHBOARD OVERVIEW — Centro de Comando Completo
    // =========================================================
    if ($path === '/dashboard/overview' && $method === 'GET') {
        AuthMiddleware::handle();
        (new DashboardController())->overview();
        exit;
    }

    // =========================================================
    // ESTATÍSTICAS — Dashboard (cacheado)
    // =========================================================
    if ($path === '/estatisticas/dashboard' && $method === 'GET') {
        AuthMiddleware::handle();
        cachedJsonRoute('estatisticas_dashboard', function () {
            http_response_code(200);
            try {
                $pdo = Database::getInstance()->getConnection();
                $gols      = (int) $pdo->query("SELECT COALESCE(SUM(gols),0) FROM campeonato_estatisticas_partida")->fetchColumn();
                $assists   = (int) $pdo->query("SELECT COALESCE(SUM(assistencias),0) FROM campeonato_estatisticas_partida")->fetchColumn();
                $jogadores = (int) $pdo->query("SELECT COUNT(*) FROM jogadores")->fetchColumn();
                $jogos     = (int) $pdo->query("SELECT COUNT(*) FROM campeonato_partidas WHERE status = 'finalizada'")->fetchColumn();
                echo json_encode([
                    'total_gols'         => $gols,
                    'total_assistencias' => $assists,
                    'total_jogadores'    => $jogadores,
                    'total_jogos'        => $jogos,
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            } catch (Exception $e) {
                echo json_encode(['total_gols' => 0, 'total_assistencias' => 0, 'total_jogadores' => 0, 'total_jogos' => 0, 'debug' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
            }
        });
    }

    // =========================================================
    // STATS — Destaques da Rodada (MVP + Pé de Rato) (cacheado)
    // =========================================================
    if ($path === '/stats/destaques-rodada' && $method === 'GET') {
        AuthMiddleware::handle();
        cachedJsonRoute('stats_destaques_rodada', function () {
            http_response_code(200);
            try {
                $pdo = Database::getInstance()->getConnection();

                // Primeira: descobre a rodada mais recente que tem prêmios
                $ultimaRodada = $pdo->query("
                    SELECT r.id, r.data, r.status, r.campeonato_id
                    FROM rodadas r
                    WHERE r.id IN (SELECT DISTINCT rodada_id FROM premios_rodada)
                    ORDER BY r.data DESC, r.id DESC
                    LIMIT 1
                ")->fetch(PDO::FETCH_ASSOC) ?: null;

                $rid = $ultimaRodada['id'] ?? 0;

                // MVP: busca TODOS os empatados (pode haver mais de 1)
                $stmt = $pdo->prepare("
                    SELECT j.nome, j.foto_url, pr.pontuacao AS total, pr.tipo_premio,
                           r.data AS rodada_data, r.id AS rodada_id
                    FROM premios_rodada pr
                    JOIN jogadores j ON j.id = pr.jogador_id
                    JOIN rodadas r ON r.id = pr.rodada_id
                    WHERE pr.tipo_premio = 'mvp_rodada'
                      AND pr.rodada_id = ?
                ");
                $stmt->execute([$rid]);
                $mvpAll = $stmt->fetchAll(PDO::FETCH_ASSOC);

                // Pé de Rato: busca TODOS os empatados
                $stmt2 = $pdo->prepare("
                    SELECT j.nome, j.foto_url, pr.pontuacao AS total, pr.tipo_premio,
                           r.data AS rodada_data, r.id AS rodada_id
                    FROM premios_rodada pr
                    JOIN jogadores j ON j.id = pr.jogador_id
                    JOIN rodadas r ON r.id = pr.rodada_id
                    WHERE pr.tipo_premio = 'pe_de_rato_rodada'
                      AND pr.rodada_id = ?
                ");
                $stmt2->execute([$rid]);
                $peDeRatoAll = $stmt2->fetchAll(PDO::FETCH_ASSOC);

                // Retorna arrays (frontend já suporta via mvpList/peDeRatoList)
                echo json_encode([
                    'mvp'      => $mvpAll ?: null,
                    'peDeRato' => $peDeRatoAll ?: null,
                ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
            } catch (Exception $e) {
                echo json_encode(['mvp' => null, 'peDeRato' => null, '_debug_error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
            }
        });
    }

    // =========================================================
    // STATS — Debug temporário (REMOVER DEPOIS)
    // =========================================================
    if ($path === '/stats/debug-db' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        try {
            $pdo = Database::getInstance()->getConnection();
            $tables = [];
            $checkTables = [
                'campeonato_estatisticas_partida',
                'campeonato_partidas',
                'campeonato_vencedores',
                'campeonato_premios',
                'campeonato_eventos_partida',
                'premios_rodada',
                'rodadas',
                'jogadores',
                'times',
                'campeonatos'
            ];
            foreach ($checkTables as $tbl) {
                try {
                    $cnt = $pdo->query("SELECT COUNT(*) AS n FROM `{$tbl}`")->fetch(PDO::FETCH_ASSOC);
                    $tables[$tbl] = (int)($cnt['n'] ?? 0);
                } catch (Exception $ex) {
                    $tables[$tbl] = 'TABELA NÃO EXISTE: ' . $ex->getMessage();
                }
            }
            // Partidas finalizadas
            try {
                $fin = $pdo->query("SELECT COUNT(*) AS n FROM campeonato_partidas WHERE status = 'finalizada'")->fetch(PDO::FETCH_ASSOC);
                $tables['partidas_finalizadas'] = (int)($fin['n'] ?? 0);
            } catch (Exception $ex) {
                $tables['partidas_finalizadas'] = $ex->getMessage();
            }
            // Últimas rodadas
            try {
                $ult = $pdo->query("SELECT id, data, status FROM rodadas ORDER BY data DESC, id DESC LIMIT 5")->fetchAll(PDO::FETCH_ASSOC);
                $tables['ultimas_rodadas'] = $ult;
            } catch (Exception $ex) {
                $tables['ultimas_rodadas'] = $ex->getMessage();
            }
            // Últimos premios
            try {
                $prm = $pdo->query("
                    SELECT pr.id, pr.rodada_id, pr.tipo_premio, pr.pontuacao, j.nome, r.data AS rodada_data, r.status AS rodada_status
                    FROM premios_rodada pr
                    JOIN jogadores j ON j.id = pr.jogador_id
                    JOIN rodadas r ON r.id = pr.rodada_id
                    ORDER BY r.data DESC, pr.id DESC
                    LIMIT 10
                ")->fetchAll(PDO::FETCH_ASSOC);
                $tables['ultimos_premios'] = $prm;
            } catch (Exception $ex) {
                $tables['ultimos_premios'] = $ex->getMessage();
            }
            // Cartolendas ligas existentes
            try {
                $ligas = $pdo->query("SELECT id, nome, criador_id, campeonato_id, tipo, ativa, codigo_convite FROM cartolendas_ligas ORDER BY id DESC LIMIT 10")->fetchAll(PDO::FETCH_ASSOC);
                $tables['cartolendas_ligas'] = $ligas;
            } catch (Exception $ex) {
                $tables['cartolendas_ligas'] = 'ERRO: ' . $ex->getMessage();
            }

            // Indexes/constraints da tabela cartolendas_ligas
            try {
                $indexes = $pdo->query("SHOW INDEX FROM cartolendas_ligas")->fetchAll(PDO::FETCH_ASSOC);
                $tables['cartolendas_ligas_indexes'] = $indexes;
            } catch (Exception $ex) {
                $tables['cartolendas_ligas_indexes'] = $ex->getMessage();
            }

            // === VERIFICAÇÃO DE VERSÃO DOS ARQUIVOS ===
            $statsFile = __DIR__ . '/../src/controllers/StatsController.php';
            $cartoFile = __DIR__ . '/../src/controllers/CartolendaLigaController.php';
            $campFile  = __DIR__ . '/../src/controllers/CampeonatoController.php';
            $pontosFile = __DIR__ . '/../src/utils/Pontos.php';

            $tables['_versao_arquivos'] = [
                'index.php' => 'v3-merged-seguranca ✅',
                'StatsController.php' => [
                    'existe' => file_exists($statsFile),
                    'tamanho' => file_exists($statsFile) ? filesize($statsFile) : 0,
                    'modificado' => file_exists($statsFile) ? date('Y-m-d H:i:s', filemtime($statsFile)) : null,
                    'tem_GOL_HISTORICO' => file_exists($statsFile) && strpos(file_get_contents($statsFile), 'GOL_HISTORICO') !== false,
                ],
                'CartolendaLigaController.php' => [
                    'existe' => file_exists($cartoFile),
                    'tamanho' => file_exists($cartoFile) ? filesize($cartoFile) : 0,
                    'modificado' => file_exists($cartoFile) ? date('Y-m-d H:i:s', filemtime($cartoFile)) : null,
                    'tem_validacao_campeonato' => file_exists($cartoFile) && strpos(file_get_contents($cartoFile), 'Campeonato ID') !== false,
                ],
                'CampeonatoController.php' => [
                    'existe' => file_exists($campFile),
                    'tamanho' => file_exists($campFile) ? filesize($campFile) : 0,
                    'tem_Pontos_require' => file_exists($campFile) && strpos(file_get_contents($campFile), 'Pontos.php') !== false,
                ],
                'Pontos.php' => [
                    'existe' => file_exists($pontosFile),
                    'tamanho' => file_exists($pontosFile) ? filesize($pontosFile) : 0,
                ],
            ];

            jsonResponse($tables);
        } catch (Exception $e) {
            jsonResponse(['error' => $e->getMessage()]);
        }
    }

    // =========================================================
    // DEBUG — Teste direto de criação de liga (REMOVER DEPOIS)
    // =========================================================
    if ($path === '/stats/debug-criar-liga' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        // Limpa OPCache para garantir código atualizado
        if (function_exists('opcache_reset')) {
            opcache_reset();
        }

        $result = ['opcache_reset' => function_exists('opcache_reset') ? 'executado' : 'não disponível'];

        try {
            $pdo = Database::getInstance()->getConnection();

            // 1. Verifica se tabela existe e colunas
            $cols = $pdo->query("DESCRIBE cartolendas_ligas")->fetchAll(PDO::FETCH_ASSOC);
            $result['colunas_cartolendas_ligas'] = array_column($cols, 'Field');

            // 2. Verifica FKs
            $fks = $pdo->query("
                SELECT CONSTRAINT_NAME, COLUMN_NAME, REFERENCED_TABLE_NAME, REFERENCED_COLUMN_NAME
                FROM INFORMATION_SCHEMA.KEY_COLUMN_USAGE
                WHERE TABLE_NAME = 'cartolendas_ligas'
                  AND REFERENCED_TABLE_NAME IS NOT NULL
                  AND TABLE_SCHEMA = DATABASE()
            ")->fetchAll(PDO::FETCH_ASSOC);
            $result['foreign_keys'] = $fks;

            // 3. Tenta INSERT de teste com dados válidos e depois faz rollback
            $pdo->beginTransaction();
            try {
                // Pega um campeonato e um usuario que existem
                $camp = $pdo->query("SELECT id, nome FROM campeonatos LIMIT 1")->fetch(PDO::FETCH_ASSOC);
                $user = $pdo->query("SELECT id, username FROM usuarios LIMIT 1")->fetch(PDO::FETCH_ASSOC);

                $result['campeonato_teste'] = $camp;
                $result['usuario_teste'] = $user;

                if ($camp && $user) {
                    $st = $pdo->prepare("
                        INSERT INTO cartolendas_ligas (nome, descricao, tipo, codigo_convite, criador_id, campeonato_id, max_membros)
                        VALUES (?, ?, ?, ?, ?, ?, ?)
                    ");
                    $st->execute(['__TESTE_DEBUG__', '', 'privada', 'ZZZZTEST', (int)$user['id'], (int)$camp['id'], 20]);
                    $result['insert_teste'] = 'SUCESSO — liga seria criada com user=' . $user['id'] . ' camp=' . $camp['id'];
                }
            } catch (Throwable $ex) {
                $result['insert_teste'] = 'FALHOU: [' . $ex->getCode() . '] ' . $ex->getMessage();
            }
            $pdo->rollBack(); // Sempre desfaz o teste
            $result['rollback'] = 'feito — nada foi criado no banco';

            // 4. Verifica TODAS as tabelas do Cartolendas
            $cartolendaTables = [
                'cartolendas_ligas',
                'cartolendas_liga_membros',
                'cartolendas_ranking',
                'cartolendas_times',
                'cartolendas_escalacao',
                'cartolendas_precos',
                'cartolendas_capitao',
                'cartolendas_draft',
                'cartolendas_chat',
                'cartolendas_transferencias',
            ];
            $result['tabelas_cartolendas'] = [];
            foreach ($cartolendaTables as $tbl) {
                try {
                    $colsT = $pdo->query("DESCRIBE {$tbl}")->fetchAll(PDO::FETCH_ASSOC);
                    $result['tabelas_cartolendas'][$tbl] = [
                        'existe' => true,
                        'colunas' => array_column($colsT, 'Field'),
                    ];
                } catch (Throwable $ex) {
                    $result['tabelas_cartolendas'][$tbl] = [
                        'existe' => false,
                        'erro' => $ex->getMessage(),
                    ];
                }
            }

        } catch (Throwable $e) {
            $result['erro_geral'] = $e->getMessage();
        }

        jsonResponse($result);
    }

    // =========================================================
    // STATS — Hall da Fama (delegado ao StatsController completo) (cacheado)
    // =========================================================
    if ($path === '/stats/hall-da-fama' && $method === 'GET') {
        AuthMiddleware::handle();
        cachedJsonRoute('stats_hall_da_fama', fn() => (new StatsController())->hallDaFama());
    }
    // =========================================================
    // CARTOLENDAS — ligas, transferências, capitão, draft, chat
    // =========================================================
    if (str_starts_with($path, '/cartolendas')) {
        require_once __DIR__ . '/../src/controllers/CartolendaLigaController.php';
        CartolendaLigaController::route($method, $path);
        exit;
    }

    // =========================================================
    // MERCADO PAGO — OAuth + Financeiro
    // (em desenvolvimento, mantido para evolucao da feature)
    // =========================================================
    if (str_starts_with($path, '/mp')) {
        $mpRoot = __DIR__ . '/../mp';

        // GET /mp/setup — cria tabela mp_contas (rodar 1x, remover depois)
        if ($path === '/mp/setup' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/setup.php'; exit;
        }

        // GET /mp/oauth/start — retorna URL de autorizacao MP
        if ($path === '/mp/oauth/start' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/oauth_start.php'; exit;
        }

        // GET /mp/callback — callback do OAuth (browser redirect, sem JWT)
        if ($path === '/mp/callback' && $method === 'GET') {
            // Nao tem JWT aqui — o state carrega o user_id assinado
            header('Content-Type: text/html; charset=utf-8');
            require $mpRoot . '/oauth_callback.php'; exit;
        }

        // GET /mp/status — verifica se conta MP esta conectada
        if ($path === '/mp/status' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/status.php'; exit;
        }

        // GET /mp/resumo — entradas e saídas do mês atual e anterior
        if ($path === '/mp/resumo' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/resumo.php'; exit;
        }

        // POST /mp/disconnect — desconecta conta MP
        if ($path === '/mp/disconnect' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/disconnect.php'; exit;
        }

        // GET /mp/balance — saldo da conta MP
        if ($path === '/mp/balance' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/balance.php'; exit;
        }

        // GET /mp/transacoes — pagamentos recentes
        if ($path === '/mp/transacoes' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/transacoes.php'; exit;
        }

        // POST /mp/pix — cria cobranca PIX
        if ($path === '/mp/pix' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $mpRoot . '/criar_pix.php'; exit;
        }
    }

    // =========================================================
    // PRESENCA — Bot de convocacao do racha (WhatsApp via Evolution API)
    // =========================================================
    if (str_starts_with($path, '/presenca')) {
        $presencaRoot = __DIR__ . '/../presenca';

        require_once $presencaRoot . '/bootstrap.php';
        require_once $presencaRoot . '/db.php';
        require_once $presencaRoot . '/whatsapp.php';
        require_once $presencaRoot . '/bot.php';

        // POST /presenca/webhook — recebe mensagens da Evolution API
        // (validacao de token feita dentro do webhook.php)
        if ($path === '/presenca/webhook' && $method === 'POST') {
            require $presencaRoot . '/api/webhook.php'; exit;
        }

        // GET /presenca/configurar-webhook?token=MIGRATION_TOKEN
        // Registra automaticamente o webhook desta API na Evolution (rodar 1x via browser)
        if ($path === '/presenca/configurar-webhook' && $method === 'GET') {
            $expected = $_ENV['MIGRATION_TOKEN'] ?? '';
            if ($expected === '' || !hash_equals($expected, (string)($_GET['token'] ?? ''))) {
                throw new HttpError('Token inválido. Use ?token=MIGRATION_TOKEN (do .env).', 403);
            }
            require $presencaRoot . '/configurar_webhook.php'; exit;
        }

        // GET /presenca/dados — estado da lista (qualquer usuario logado pode ver quem confirmou)
        if ($path === '/presenca/dados' && $method === 'GET') {
            AuthMiddleware::handle();
            require $presencaRoot . '/api/dados.php'; exit;
        }

        // POST /presenca/acao — confirmar/ausente/lembrete manual (admin)
        if ($path === '/presenca/acao' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/acao.php'; exit;
        }

        // POST /presenca/recarregar — forca reenvio do relatorio (admin)
        if ($path === '/presenca/recarregar' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/recarregar.php'; exit;
        }

        // POST /presenca/reenviar — reenvia convocacao para quem nao respondeu (admin)
        if ($path === '/presenca/reenviar' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/reenviar_convocacao.php'; exit;
        }

        // POST /presenca/sincronizar — busca msgs perdidas na Evolution API e processa (admin)
        if ($path === '/presenca/sincronizar' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/sincronizar.php'; exit;
        }

        // GET|POST /presenca/caixa-entrada — caixa de entrada geral do bot
        if (str_starts_with($path, '/presenca/caixa-entrada')) {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/caixa_entrada.php'; exit;
        }

        // POST /presenca/mensagem — mensagem avulsa para jogador ou grupo (admin)
        if ($path === '/presenca/mensagem' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/mensagem.php'; exit;
        }

        // POST /presenca/mensagem-massa — comunicado para varios jogadores (admin)
        if ($path === '/presenca/mensagem-massa' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/mensagem_massa.php'; exit;
        }

        // GET /presenca/setup — cria as tabelas (admin)
        if ($path === '/presenca/setup' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            header('Content-Type: text/html; charset=utf-8');
            require $presencaRoot . '/setup.php'; exit;
        }

        // GET|PUT /presenca/configuracoes — configuracoes do bot (admin)
        if ($path === '/presenca/configuracoes') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/configuracoes.php'; exit;
        }

        // GET /presenca/jogadores — lista jogadores (admin — contem telefones)
        if ($path === '/presenca/jogadores' && ($method === 'GET' || $method === 'POST')) {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/jogadores.php'; exit;
        }

        // PUT|DELETE /presenca/jogadores/{id} — editar ou remover (admin)
        if (preg_match('#^/presenca/jogadores/(\d+)$#', $path, $m)) {
            AuthMiddleware::isAdmin();
            $jogadorId = (int)$m[1];
            require $presencaRoot . '/api/jogadores.php'; exit;
        }

        // POST /presenca/jogadores/{id}/toggle — ativar/desativar (admin)
        if (preg_match('#^/presenca/jogadores/(\d+)/toggle$#', $path, $m) && $method === 'POST') {
            AuthMiddleware::isAdmin();
            $jogadorId = (int)$m[1];
            require $presencaRoot . '/api/jogadores.php'; exit;
        }

        // POST /presenca/disparar — disparo manual (admin)
        if ($path === '/presenca/disparar' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/disparo_manual.php'; exit;
        }

        // POST /presenca/fechar — fechar/reabrir lista (admin)
        if ($path === '/presenca/fechar' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/fechar_lista.php'; exit;
        }

        // POST /presenca/teste-mensagem — mensagem de teste para numero (admin)
        if ($path === '/presenca/teste-mensagem' && $method === 'POST') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/teste_mensagem.php'; exit;
        }

        // GET /presenca/logs — ultimas linhas do bot.log (admin)
        if ($path === '/presenca/logs' && $method === 'GET') {
            AuthMiddleware::isAdmin();
            require $presencaRoot . '/api/logs.php'; exit;
        }
    }

    // =========================================================
    // ALBUM DE FIGURINHAS
    // =========================================================

    // --- Catálogo de figurinhas (admin) ---
    if ($path === '/album/figurinhas' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->listarFigurinhas(); exit;
    }
    if ($path === '/album/figurinhas' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->criarFigurinha(); exit;
    }
    if (preg_match('#^/album/figurinhas/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->atualizarFigurinha((int)$m[1]); exit;
    }
    if (preg_match('#^/album/figurinhas/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->deletarFigurinha((int)$m[1]); exit;
    }

    // --- Páginas do álbum ---
    if ($path === '/album/paginas' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->listarPaginas(); exit;
    }
    if ($path === '/album/paginas' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->criarPagina(); exit;
    }
    if (preg_match('#^/album/paginas/(\d+)$#', $path, $m) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->atualizarPagina((int)$m[1]); exit;
    }

    // --- Álbum do usuário ---
    if ($path === '/album/meu' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->meuAlbum(); exit;
    }

    if ($path === '/album/ranking' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->ranking(); exit;
    }

    // --- Pacotes ---
    if ($path === '/album/pacotes' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->meusPacotes(); exit;
    }
    if ($path === '/album/pacotes/comprar' && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->comprarPacote(); exit;
    }
    if (preg_match('#^/album/pacotes/(\d+)/abrir$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->abrirPacote((int)$m[1]); exit;
    }

    // --- WhatsApp (vínculo) ---
    if ($path === '/album/whatsapp' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->getWhatsapp(); exit;
    }
    if ($path === '/album/whatsapp' && $method === 'PUT') {
        AuthMiddleware::handle();
        (new AlbumController())->setWhatsapp(); exit;
    }

    // --- Novidades de troca (modal para o ofertante) ---
    if ($path === '/album/trocas/novidades' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->novidadesTrocas(); exit;
    }
    if ($path === '/album/trocas/novidades/visto' && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->marcarTrocasVistas(); exit;
    }

    // --- Origem de uma figurinha (como o usuario a obteve) ---
    if (preg_match('#^/album/figurinhas/(\d+)/origem$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->origemFigurinha((int)$m[1]); exit;
    }

    // --- Mural de trocas ---
    if ($path === '/album/mural/colecionadores' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->listarColecionadoresMural(); exit;
    }
    if (preg_match('#^/album/colecionadores/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->verAlbumColecionador((int)$m[1]); exit;
    }
    if ($path === '/album/mural/disponibilizar-todas' && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->disponibilizarTodasTrocas(); exit;
    }
    if ($path === '/album/mural' && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->listarMural(); exit;
    }
    if ($path === '/album/mural' && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->disponibilizarTroca(); exit;
    }
    if (preg_match('#^/album/mural/(\d+)$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::handle();
        (new AlbumController())->retirarTroca((int)$m[1]); exit;
    }
    if (preg_match('#^/album/mural/(\d+)/opcoes$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new AlbumController())->opcoesTroca((int)$m[1]); exit;
    }
    if (preg_match('#^/album/mural/(\d+)/trocar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::handle();
        (new AlbumController())->executarTroca((int)$m[1]); exit;
    }

    // --- Admin: usuarios + distribuir pacotes ---
    if ($path === '/album/admin/usuarios' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->listarUsuarios(); exit;
    }
    if ($path === '/album/admin/distribuir' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new AlbumController())->distribuirPacotes(); exit;
    }

    // =========================================================
    // MODULO /campo — Analista de Campo (login proprio: campo_usuarios)
    // =========================================================
    if (str_starts_with($path, '/campo')) {
        require_once __DIR__ . '/../config/campo_database.php';
        require_once __DIR__ . '/../src/middleware/CampoMiddleware.php';
        require_once __DIR__ . '/../src/controllers/CampoAuthController.php';
        require_once __DIR__ . '/../src/controllers/CampoJogadorController.php';
        require_once __DIR__ . '/../src/controllers/CampoAdversarioController.php';
        require_once __DIR__ . '/../src/controllers/CampoPartidaController.php';
        require_once __DIR__ . '/../src/controllers/CampoConviteController.php';
        require_once __DIR__ . '/../src/controllers/CampoRelatorioController.php';
        require_once __DIR__ . '/../src/controllers/CampoFormacaoController.php';
        require_once __DIR__ . '/../src/controllers/CampoAgendaController.php';

        // GET /campo/setup — cria tabelas + seed (rodar 1x). Protegido por env CAMPO_SETUP_KEY.
        if ($path === '/campo/setup' && $method === 'GET') {
            $expected = $_ENV['CAMPO_SETUP_KEY'] ?? '';
            $key      = $_GET['key'] ?? '';
            if ($expected === '' || !hash_equals($expected, $key)) {
                throw new HttpError('Setup bloqueado. Configure CAMPO_SETUP_KEY no .env e informe ?key= correta.', 403);
            }
            header('Content-Type: text/html; charset=utf-8');
            require __DIR__ . '/../campo/setup.php';
            exit;
        }

        // AUTH
        if ($path === '/campo/auth/login' && $method === 'POST') {
            (new CampoAuthController())->login();
            exit;
        }
        if ($path === '/campo/auth/me' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoAuthController())->me();
            exit;
        }

        // Google OAuth (publicas)
        if ($path === '/campo/auth/google' && $method === 'GET') {
            (new CampoAuthController())->googleRedirect();
            exit;
        }
        if ($path === '/campo/auth/google/callback' && $method === 'GET') {
            (new CampoAuthController())->googleCallback();
            exit;
        }

        // CONVITES
        // criar (diretor/tecnico)
        if ($path === '/campo/convites' && $method === 'POST') {
            CampoMiddleware::auth(['diretor', 'tecnico']);
            (new CampoConviteController())->store();
            exit;
        }
        // validar (publico)
        if (preg_match('#^/campo/convites/([a-f0-9]+)$#', $path, $m) && $method === 'GET') {
            (new CampoConviteController())->validate($m[1]);
            exit;
        }
        // ativar (publico)
        if (preg_match('#^/campo/convites/([a-f0-9]+)/ativar$#', $path, $m) && $method === 'POST') {
            (new CampoConviteController())->ativar($m[1]);
            exit;
        }

        // ELENCO
        if ($path === '/campo/jogadores' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoJogadorController())->index();
            exit;
        }
        if ($path === '/campo/jogadores' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoJogadorController())->store();
            exit;
        }
        if (preg_match('#^/campo/jogadores/(\d+)$#', $path, $m) && $method === 'PUT') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoJogadorController())->update((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/jogadores/(\d+)$#', $path, $m) && $method === 'DELETE') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoJogadorController())->destroy((int) $m[1]);
            exit;
        }
        if ($path === '/campo/upload' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoJogadorController())->uploadFoto();
            exit;
        }

        // RELATORIOS
        if ($path === '/campo/relatorios' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoRelatorioController())->geral();
            exit;
        }

        // ADVERSARIOS
        if ($path === '/campo/adversarios' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoAdversarioController())->index();
            exit;
        }
        if ($path === '/campo/adversarios' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAdversarioController())->store();
            exit;
        }
        if (preg_match('#^/campo/adversarios/(\d+)$#', $path, $m) && $method === 'PUT') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAdversarioController())->update((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/adversarios/(\d+)$#', $path, $m) && $method === 'DELETE') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAdversarioController())->destroy((int) $m[1]);
            exit;
        }

        // PARTIDAS
        if ($path === '/campo/partidas' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoPartidaController())->index();
            exit;
        }
        if ($path === '/campo/partidas' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoPartidaController())->store();
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)$#', $path, $m) && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoPartidaController())->show((int) $m[1]);
            exit;
        }
        // escalacao
        if (preg_match('#^/campo/partidas/(\d+)/escalacao$#', $path, $m) && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoPartidaController())->escalacaoGet((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)/escalacao$#', $path, $m) && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoPartidaController())->escalacaoSave((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)/finalizar$#', $path, $m) && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoPartidaController())->finalizar((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)/relatorio$#', $path, $m) && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoPartidaController())->relatorio((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)$#', $path, $m) && $method === 'PUT') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoPartidaController())->update((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/partidas/(\d+)$#', $path, $m) && $method === 'DELETE') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoPartidaController())->destroy((int) $m[1]);
            exit;
        }

        // FORMACOES / ESTRATEGIA (board tatico)
        if ($path === '/campo/formacoes' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoFormacaoController())->index();
            exit;
        }
        if ($path === '/campo/formacoes' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoFormacaoController())->store();
            exit;
        }
        if (preg_match('#^/campo/formacoes/(\d+)$#', $path, $m) && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoFormacaoController())->show((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/formacoes/(\d+)$#', $path, $m) && $method === 'PUT') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoFormacaoController())->update((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/formacoes/(\d+)$#', $path, $m) && $method === 'DELETE') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoFormacaoController())->destroy((int) $m[1]);
            exit;
        }

        // AGENDA (qualquer um le; diretor/tecnico cria/edita/exclui)
        if ($path === '/campo/agenda' && $method === 'GET') {
            CampoMiddleware::auth();
            (new CampoAgendaController())->index();
            exit;
        }
        if ($path === '/campo/agenda' && $method === 'POST') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAgendaController())->store();
            exit;
        }
        if (preg_match('#^/campo/agenda/(\d+)$#', $path, $m) && $method === 'PUT') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAgendaController())->update((int) $m[1]);
            exit;
        }
        if (preg_match('#^/campo/agenda/(\d+)$#', $path, $m) && $method === 'DELETE') {
            CampoMiddleware::auth(['tecnico', 'diretor']);
            (new CampoAgendaController())->destroy((int) $m[1]);
            exit;
        }

        throw new HttpError("Rota /campo não encontrada: [{$method}] {$path}", 404);
    }

    // =========================================================
    // LENDAS BETS
    // =========================================================
    if ($path === '/bets/carteira' && $method === 'GET') {
        AuthMiddleware::handle();
        (new BetsController())->getCarteira();
        exit;
    }
    // Rotas Públicas / App
    if ($path === '/bets/ranking' && $method === 'GET') {
        (new BetsController())->getRanking();
        exit;
    }
    if ($path === '/bets/mercados' && $method === 'GET') {
        (new BetsController())->getMercados();
        exit;
    }
    if ($path === '/bets/apostar' && $method === 'POST') {
        AuthMiddleware::handle();
        (new BetsController())->fazerAposta();
        exit;
    }
    if ($path === '/bets/historico' && $method === 'GET') {
        AuthMiddleware::handle();
        (new BetsController())->getHistoricoApostas();
        exit;
    }
    if ($path === '/bets/admin/criar-mercado' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminCriarMercadoGols();
        exit;
    }
    if ($path === '/bets/admin/stats-times' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminGetStatsTimes();
        exit;
    }
    if ($path === '/bets/admin/stats-goleiros' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminGetStatsGoleiros();
        exit;
    }
    if ($path === '/bets/admin/criar-mercado-goleiro' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminCriarMercadoGoleiro();
        exit;
    }

    // Rotas de Gestão de Mercados (Admin)
    if ($path === '/bets/admin/mercados' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminGetMercados();
        exit;
    }
    if ($path === '/bets/admin/mercados/novo' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminCriarMercadoGenerico();
        exit;
    }
    if (preg_match('#^/bets/admin/mercados/(\d+)$#', $path, $matches) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminExcluirMercado($matches[1]);
        exit;
    }
    if (preg_match('#^/bets/admin/mercados/(\d+)/status$#', $path, $matches) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminAtualizarMercadoStatus($matches[1]);
        exit;
    }
    if (preg_match('#^/bets/admin/opcoes/(\d+)$#', $path, $matches) && $method === 'PUT') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminAtualizarOpcao($matches[1]);
        exit;
    }
    if ($path === '/bets/admin/add-saldo' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminAddSaldo();
        exit;
    }

    if ($path === '/bets/admin/mercados/pote' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminCriarMercadoPote();
        exit;
    }
    if (preg_match('#^/bets/admin/mercados/(\d+)/apurar-pote$#', $path, $matches) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminApurarPote($matches[1]);
        exit;
    }

    if ($path === '/bets/admin/apurar/' && false) {}
    if (preg_match('#^/bets/admin/gerar-automatico$#', $path) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminGerarMercadosAutomaticos();
        exit;
    }
    if (preg_match('#^/bets/admin/apurar/(\d+)$#', $path, $matches) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new BetsController())->adminApurarRodada($matches[1]);
        exit;
    }

    // =========================================================
    // VINCULACAO BIDIRECIONAL DE JOGADORES
    // =========================================================
    if ($path === '/vinculacao/auto/consultar' && $method === 'POST') {
        AuthMiddleware::handle();
        (new VinculacaoController())->autoConsultar(); exit;
    }
    if ($path === '/vinculacao/auto/confirmar' && $method === 'POST') {
        AuthMiddleware::handle();
        (new VinculacaoController())->autoConfirmar(); exit;
    }
    if ($path === '/vinculacao/minhas-solicitacoes' && $method === 'GET') {
        AuthMiddleware::handle();
        (new VinculacaoController())->minhasSolicitacoes(); exit;
    }
    if (preg_match('#^/vinculacao/solicitacoes/(\d+)/responder$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::handle();
        (new VinculacaoController())->responderSolicitacao((int)$m[1]); exit;
    }

    if (preg_match('#^/admin/jogadores/(\d+)/codigo-vinculacao$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->gerarCodigo((int)$m[1]); exit;
    }
    if (preg_match('#^/admin/jogadores/(\d+)/codigo-vinculacao$#', $path, $m) && $method === 'DELETE') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->revogarCodigo((int)$m[1]); exit;
    }
    if ($path === '/admin/vinculacao/contas' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->buscarContas(); exit;
    }
    if ($path === '/admin/vinculacao/solicitar' && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->solicitarPeloOrganizador(); exit;
    }
    if (preg_match('#^/admin/vinculacao/solicitacoes/(\d+)/confirmar-assistido$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->confirmarAssistido((int)$m[1]); exit;
    }
    if (preg_match('#^/admin/vinculacao/solicitacoes/(\d+)/cancelar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::isAdmin();
        (new VinculacaoController())->cancelarSolicitacao((int)$m[1]); exit;
    }

    // Confirmacao de posse de contatos (e-mail / WhatsApp) do titular autenticado
    if ($path === '/conta/contatos/solicitar-verificacao' && $method === 'POST') {
        AuthMiddleware::handle();
        (new VinculacaoController())->solicitarVerificacaoContato(); exit;
    }
    if ($path === '/conta/contatos/confirmar-verificacao' && $method === 'POST') {
        AuthMiddleware::handle();
        (new VinculacaoController())->confirmarVerificacaoContato(); exit;
    }

    // =========================================================
    // MODULO FINANCEIRO — RECARGAS PIX (MERCADO PAGO ORDERS) & EXTRATO
    // =========================================================
    if ($path === '/financeiro/pacotes' && $method === 'GET') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->pacotes(); exit;
    }
    if ($path === '/financeiro/carteira' && $method === 'GET') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->carteira(); exit;
    }
    if ($path === '/financeiro/extrato' && $method === 'GET') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->extrato(); exit;
    }
    if ($path === '/financeiro/recargas' && $method === 'GET') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->minhasRecargas(); exit;
    }
    if ($path === '/financeiro/recargas' && $method === 'POST') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->criarRecarga(); exit;
    }
    if (preg_match('#^/financeiro/recargas/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->consultarRecarga((int)$m[1]); exit;
    }
    if (preg_match('#^/financeiro/recargas/(\d+)/cancelar$#', $path, $m) && $method === 'POST') {
        AuthMiddleware::handle();
        (new FinanceiroRecargaController())->cancelarRecarga((int)$m[1]); exit;
    }
    if ($path === '/webhooks/mercadopago/orders' && $method === 'POST') {
        (new FinanceiroRecargaController())->webhookOrders(); exit;
    }
    if ($path === '/admin/financeiro/recargas' && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new FinanceiroRecargaController())->adminListar(); exit;
    }
    if (preg_match('#^/admin/financeiro/recargas/(\d+)$#', $path, $m) && $method === 'GET') {
        AuthMiddleware::isAdmin();
        (new FinanceiroRecargaController())->adminDetalhe((int)$m[1]); exit;
    }

    // =========================================================
    // XP DE CARREIRA, NÍVEIS & RECOMPENSAS
    // =========================================================
    if ($path === '/xp/status' && $method === 'GET') {
        AuthMiddleware::handle();
        (new XpController())->status(); exit;
    }
    if ($path === '/xp/recompensas/marcar-visto' && $method === 'POST') {
        AuthMiddleware::handle();
        (new XpController())->marcarVisto(); exit;
    }

    // =========================================================
    // ROTA NÃO ENCONTRADA
    // =========================================================
    throw new HttpError("Rota não encontrada: [{$method}] {$path}", 404);

} catch (Throwable $e) {
    sendApiError($e);
}
