<?php

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../middleware/AuthMiddleware.php';
require_once __DIR__ . '/../services/CarteiraService.php';

class BetsController {

    private Database $db;
    private $pdo;
    private CarteiraService $carteiraService;

    public function __construct(?Database $db = null) {
        $this->db = $db ?? Database::getInstance();
        $this->pdo = $this->db->getConnection();
        $this->carteiraService = new CarteiraService($this->db);
    }

    public function adminAddSaldo() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $usuarioId = (int)($input['usuario_id'] ?? 0);
        $valorRaw = $input['valor'] ?? 0;

        try {
            $valorCents = CarteiraService::parseToCentesimos(is_numeric($valorRaw) ? (string)$valorRaw : '');
        } catch (\Throwable $e) {
            $valorCents = 0;
        }

        if ($usuarioId <= 0 || $valorCents <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Usuário ou valor inválido."]);
            return;
        }

        $motivo = trim((string)($input['motivo'] ?? 'Ajuste administrativo de LendaCoins'));
        $adminId = (int)($user['userId'] ?? 0);
        $ip = $_SERVER['REMOTE_ADDR'] ?? null;

        try {
            $this->pdo->beginTransaction();
            $res = $this->carteiraService->creditarDentroTransacao(
                $usuarioId,
                CarteiraService::formatCentesimos($valorCents),
                'ajuste_admin_credito',
                $motivo,
                'admin_ajuste',
                null,
                null,
                $adminId > 0 ? $adminId : null
            );
            $this->carteiraService->registrarAuditoriaAdmin(
                $adminId,
                'admin_add_saldo',
                $usuarioId,
                null,
                ['valor_lendacoins' => CarteiraService::formatCentesimos($valorCents), 'motivo' => $motivo],
                $ip
            );
            $this->pdo->commit();

            echo json_encode([
                "success"    => true,
                "message"    => "Saldo adicionado com sucesso!",
                "novo_saldo" => $res['saldo_numero'],
            ]);
        } catch (\Throwable $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(500);
            echo json_encode(["error" => "Erro ao adicionar saldo."]);
        }
    }

    // Calcula fatorial
    private function factorial($n) {
        if ($n === 0) return 1;
        $f = 1;
        for ($i = 1; $i <= $n; $i++) {
            $f *= $i;
        }
        return $f;
    }

    // Calcula P(X = k) para Poisson
    private function poissonProbability($lambda, $k) {
        return (pow($lambda, $k) * exp(-$lambda)) / $this->factorial($k);
    }

    // Calcula P(X >= k) - Probabilidade de "Mais de (k-0.5)"
    private function poissonCumulativeGreater($lambda, $k) {
        $cumulativeLess = 0;
        for ($i = 0; $i < $k; $i++) {
            $cumulativeLess += $this->poissonProbability($lambda, $i);
        }
        return 1 - $cumulativeLess;
    }

    public function adminCriarMercadoGols() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $campeonatoId = $input['campeonato_id'] ?? null;
        $rodadaId = $input['rodada_id'] ?? null;
        $timeId = $input['time_id'] ?? null;
        $nomeTime = $input['nome_time'] ?? 'Time';

        if (!$campeonatoId || !$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $campeonatoId = $rodadaAberta['campeonato_id'];
                $rodadaId = $rodadaAberta['id'];
            }
        }

        if (!$campeonatoId || !$rodadaId || !$timeId) {
            http_response_code(400);
            echo json_encode(["error" => "Dados incompletos"]);
            return;
        }

        $stmt = $this->pdo->prepare("
            SELECT AVG(
                CASE 
                    WHEN timeA_id = ? THEN placar_timeA
                    WHEN timeB_id = ? THEN placar_timeB
                    ELSE 0 
                END
            ) as media_gols 
            FROM campeonato_partidas 
            WHERE campeonato_id = ? AND (timeA_id = ? OR timeB_id = ?) AND status = 'finalizada'
        ");
        $stmt->execute([$timeId, $timeId, $campeonatoId, $timeId, $timeId]);
        $row = $stmt->fetch();
        
        $mediaGols = $row ? (float) $row['media_gols'] : 0;
        
        if ($mediaGols <= 0) {
            $mediaGols = 7.5;
        }

        $titulo = "Total de Gols - $nomeTime";

        try {
            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("INSERT INTO bets_mercados (campeonato_id, rodada_id, titulo, regra_categoria, regra_alvo_id, created_at) VALUES (?, ?, ?, 'gols_pro', ?, NOW())");
            $stmt->execute([$campeonatoId, $rodadaId, $titulo, $timeId]);
            $mercadoId = $this->pdo->lastInsertId();

            $baseLine = floor($mediaGols) + 0.5;
            $linhas = [
                $baseLine - 2,
                $baseLine - 1,
                $baseLine,
                $baseLine + 1,
                $baseLine + 2
            ];

            foreach ($linhas as $linha) {
                if ($linha <= 0.5) continue;
                
                $k = ceil($linha); 
                
                $probOver = $this->poissonCumulativeGreater($mediaGols, $k);
                $probUnder = 1 - $probOver;
                
                $margin = 0.90;

                $oddOver = $probOver > 0.05 ? (1 / $probOver) * $margin : 15.00;
                $oddUnder = $probUnder > 0.05 ? (1 / $probUnder) * $margin : 15.00;

                if ($oddOver > 15) $oddOver = 15.00;
                if ($oddOver < 1.05) $oddOver = 1.05;
                if ($oddUnder > 15) $oddUnder = 15.00;
                if ($oddUnder < 1.05) $oddUnder = 1.05;

                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'maior_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Mais de $linha", $linha, round($oddOver, 2)]);
                
                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'menor_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Menos de $linha", $linha, round($oddUnder, 2)]);
            }

            $this->pdo->commit();
            echo json_encode(["success" => true, "mercado_id" => $mercadoId, "message" => "Mercado criado com linhas geradas matematicamente!"]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao criar mercado", "details" => $e->getMessage()]);
        }
    }

    public function adminCriarMercadoGoleiro() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $campeonatoId = $input['campeonato_id'] ?? null;
        $rodadaId = $input['rodada_id'] ?? null;
        $goleiroId = $input['goleiro_id'] ?? null;
        $nomeGoleiro = $input['nome_goleiro'] ?? 'Goleiro';

        if (!$campeonatoId || !$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $campeonatoId = $rodadaAberta['campeonato_id'];
                $rodadaId = $rodadaAberta['id'];
            }
        }

        if (!$campeonatoId || !$rodadaId || !$goleiroId) {
            http_response_code(400);
            echo json_encode(["error" => "Dados incompletos"]);
            return;
        }

        $stmt = $this->pdo->prepare("
            SELECT AVG(
                CASE 
                    WHEN t.id = cp.timeA_id THEN cp.placar_timeB
                    WHEN t.id = cp.timeB_id THEN cp.placar_timeA
                    ELSE 0 
                END
            ) as media_gols 
            FROM jogadores j
            LEFT JOIN time_jogadores tj ON j.id = tj.jogador_id
            LEFT JOIN times t ON tj.time_id = t.id
            LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.status = 'finalizada'
            WHERE j.id = ? AND cp.campeonato_id = ?
        ");
        $stmt->execute([$goleiroId, $campeonatoId]);
        $row = $stmt->fetch();
        
        $mediaGols = $row ? (float) $row['media_gols'] : 0;
        
        if ($mediaGols <= 0) {
            $mediaGols = 4.5; // Goleiros tomam menos gols em média do que o time faz
        }

        $titulo = "Total de Gols Sofridos - $nomeGoleiro";

        try {
            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("INSERT INTO bets_mercados (campeonato_id, rodada_id, titulo, regra_categoria, regra_alvo_id, created_at) VALUES (?, ?, ?, 'gols_sofridos', ?, NOW())");
            $stmt->execute([$campeonatoId, $rodadaId, $titulo, $goleiroId]);
            $mercadoId = $this->pdo->lastInsertId();

            $baseLine = floor($mediaGols) + 0.5;
            $linhas = [
                $baseLine - 2,
                $baseLine - 1,
                $baseLine,
                $baseLine + 1,
                $baseLine + 2
            ];

            foreach ($linhas as $linha) {
                if ($linha <= 0.5) continue;
                
                $k = ceil($linha); 
                
                $probOver = $this->poissonCumulativeGreater($mediaGols, $k);
                $probUnder = 1 - $probOver;
                
                $margin = 0.90;

                $oddOver = $probOver > 0.05 ? (1 / $probOver) * $margin : 15.00;
                $oddUnder = $probUnder > 0.05 ? (1 / $probUnder) * $margin : 15.00;

                if ($oddOver > 15) $oddOver = 15.00;
                if ($oddOver < 1.05) $oddOver = 1.05;
                if ($oddUnder > 15) $oddUnder = 15.00;
                if ($oddUnder < 1.05) $oddUnder = 1.05;

                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'maior_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Mais de $linha", $linha, round($oddOver, 2)]);
                
                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'menor_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Menos de $linha", $linha, round($oddUnder, 2)]);
            }

            $this->pdo->commit();
            echo json_encode(["success" => true, "mercado_id" => $mercadoId, "message" => "Mercado do goleiro criado com linhas geradas matematicamente!"]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao criar mercado de goleiro", "details" => $e->getMessage()]);
        }
    }


    private function enrichPoteMercado(&$mercado, $isAdmin = false) {
        $mercado['is_pote'] = true;
        
        $stmtPote = $this->pdo->prepare("
            SELECT COALESCE(SUM(b.valor_apostado), 0) as pote_total, COUNT(DISTINCT b.id) as total_apostas
            FROM bets_bilhetes b
            JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
            JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
            WHERE bo.mercado_id = ? AND b.status != 'cancelado_reembolsado'
        ");
        $stmtPote->execute([$mercado['id']]);
        $poteData = $stmtPote->fetch(PDO::FETCH_ASSOC);
        $poteTotal = (float)($poteData['pote_total'] ?? 0);
        $mercado['pote_total'] = $poteTotal;
        $mercado['total_apostas'] = (int)($poteData['total_apostas'] ?? 0);

        $numOpcoes = count($mercado['opcoes']);
        foreach ($mercado['opcoes'] as &$opcao) {
            $stmtOpStat = $this->pdo->prepare("
                SELECT COALESCE(SUM(b.valor_apostado), 0) as total_opcao, COUNT(DISTINCT b.usuario_id) as qtd_apostadores
                FROM bets_bilhetes b
                JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                WHERE bbo.opcao_id = ? AND b.status != 'cancelado_reembolsado'
            ");
            $stmtOpStat->execute([$opcao['id']]);
            $opStat = $stmtOpStat->fetch(PDO::FETCH_ASSOC);
            $totalOpcao = (float)($opStat['total_opcao'] ?? 0);
            $qtdApostadores = (int)($opStat['qtd_apostadores'] ?? 0);

            $porcentagem = $poteTotal > 0 ? round(($totalOpcao / $poteTotal) * 100, 1) : ($numOpcoes > 0 ? round(100 / $numOpcoes, 1) : 0);
            $oddDinamica = ($totalOpcao > 0) ? round($poteTotal / $totalOpcao, 2) : 2.00;
            if ($oddDinamica < 1.05) $oddDinamica = 1.05;

            $opcao['total_apostado'] = $totalOpcao;
            $opcao['qtd_apostadores'] = $qtdApostadores;
            $opcao['porcentagem'] = $porcentagem;
            $opcao['odd_atual'] = $oddDinamica;
            $opcao['odd'] = (string)$oddDinamica;

            if ($isAdmin) {
                $stmtApostadores = $this->pdo->prepare("
                    SELECT u.id as usuario_id, u.username, b.valor_apostado, b.created_at
                    FROM bets_bilhetes b
                    JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                    JOIN usuarios u ON b.usuario_id = u.id
                    WHERE bbo.opcao_id = ? AND b.status != 'cancelado_reembolsado'
                    ORDER BY b.created_at DESC
                ");
                $stmtApostadores->execute([$opcao['id']]);
                $opcao['apostadores'] = $stmtApostadores->fetchAll(PDO::FETCH_ASSOC);
            }
        }
    }

    public function getMercados() {
        $campeonatoId = $_GET['campeonato_id'] ?? null;
        $rodadaId = $_GET['rodada_id'] ?? null;

        if (!$campeonatoId || !$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                if (!$campeonatoId) $campeonatoId = $rodadaAberta['campeonato_id'];
                if (!$rodadaId) $rodadaId = $rodadaAberta['id'];
            }
        }

        // Verifica se a rodada ja tem partidas finalizadas (rodada em andamento)
        if ($rodadaId) {
            $stmtRodadaEmAndamento = $this->pdo->prepare("
                SELECT COUNT(*) as total FROM campeonato_partidas
                WHERE rodada_id = ? AND status = 'finalizada'
            ");
            $stmtRodadaEmAndamento->execute([$rodadaId]);
            $rodadaEmAndamento = (int)$stmtRodadaEmAndamento->fetch(PDO::FETCH_ASSOC)['total'] > 0;

            if ($rodadaEmAndamento) {
                // Fecha automaticamente mercados normais desta rodada (exceto 'pote')
                $this->pdo->prepare("UPDATE bets_mercados SET status = 'fechado' WHERE rodada_id = ? AND status = 'aberto' AND regra_categoria != 'pote'")->execute([$rodadaId]);
            }
        }

        $stmt = $this->pdo->prepare("
            SELECT bm.*, 
                   t.logo_url as escudo, 
                   j.foto_url as foto 
            FROM bets_mercados bm
            LEFT JOIN times t ON bm.regra_alvo_id = t.id AND bm.regra_categoria IN ('gols_pro', 'vencedor')
            LEFT JOIN jogadores j ON bm.regra_alvo_id = j.id AND bm.regra_categoria = 'gols_sofridos'
            WHERE (bm.rodada_id = ? OR bm.rodada_id IS NULL OR ? IS NULL)
              AND (bm.campeonato_id = ? OR ? IS NULL OR bm.campeonato_id IS NULL)
              AND bm.status = 'aberto'
            ORDER BY (bm.regra_categoria = 'pote') DESC, bm.created_at DESC
        ");
        $stmt->execute([$rodadaId, $rodadaId, $campeonatoId, $campeonatoId]);
        $mercados = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($mercados as &$mercado) {
            if ($mercado['escudo']) {
                $mercado['imagem'] = $mercado['escudo'];
            } elseif ($mercado['foto']) {
                $mercado['imagem'] = $mercado['foto'];
            }

            $stmtOp = $this->pdo->prepare("SELECT * FROM bets_opcoes WHERE mercado_id = ?");
            $stmtOp->execute([$mercado['id']]);
            $mercado['opcoes'] = $stmtOp->fetchAll(PDO::FETCH_ASSOC);

            if ($mercado['regra_categoria'] === 'pote') {
                $this->enrichPoteMercado($mercado, false);
            }
        }

        echo json_encode($mercados);
    }

    public function adminGetMercados() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $campeonatoId = $_GET['campeonato_id'] ?? null;
        $rodadaId = $_GET['rodada_id'] ?? null;

        if (!$campeonatoId || !$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                if (!$campeonatoId) $campeonatoId = $rodadaAberta['campeonato_id'];
                if (!$rodadaId) $rodadaId = $rodadaAberta['id'];
            }
        }

        $stmt = $this->pdo->prepare("
            SELECT bm.*, 
                   t.logo_url as escudo, 
                   j.foto_url as foto 
            FROM bets_mercados bm
            LEFT JOIN times t ON bm.regra_alvo_id = t.id AND bm.regra_categoria IN ('gols_pro', 'vencedor')
            LEFT JOIN jogadores j ON bm.regra_alvo_id = j.id AND bm.regra_categoria = 'gols_sofridos'
            WHERE (bm.rodada_id = ? OR bm.rodada_id IS NULL OR ? IS NULL)
              AND (bm.campeonato_id = ? OR ? IS NULL OR bm.campeonato_id IS NULL)
            ORDER BY (bm.regra_categoria = 'pote') DESC, bm.created_at DESC
        ");
        $stmt->execute([$rodadaId, $rodadaId, $campeonatoId, $campeonatoId]);
        $mercados = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($mercados as &$mercado) {
            if ($mercado['escudo']) {
                $mercado['imagem'] = $mercado['escudo'];
            } elseif ($mercado['foto']) {
                $mercado['imagem'] = $mercado['foto'];
            }

            $stmtOp = $this->pdo->prepare("SELECT * FROM bets_opcoes WHERE mercado_id = ?");
            $stmtOp->execute([$mercado['id']]);
            $mercado['opcoes'] = $stmtOp->fetchAll(PDO::FETCH_ASSOC);

            if ($mercado['regra_categoria'] === 'pote') {
                $this->enrichPoteMercado($mercado, true);
            }
        }

        echo json_encode($mercados);
    }

    public function getCarteira() {
        $user = $_REQUEST['authUser'] ?? null;
        $carteira = $this->carteiraService->obterCarteira((int)($user['userId'] ?? 0));
        echo json_encode($carteira);
    }

    public function fazerAposta() {
        $user = $_REQUEST['authUser'] ?? null;
        $input = json_decode(file_get_contents('php://input'), true);
        
        $valorApostado = $input['valor'] ?? 0;
        $opcoes = $input['opcoes'] ?? []; 

        if (!is_numeric($valorApostado) || (float)$valorApostado <= 0 || empty($opcoes)) {
            http_response_code(400);
            echo json_encode(["error" => "Valor invalido ou nenhuma selecao feita"]);
            return;
        }

        try {
            $valorCents = CarteiraService::parseToCentesimos(number_format((float)$valorApostado, 2, '.', ''));
        } catch (\Throwable $e) {
            $valorCents = 0;
        }
        if ($valorCents <= 0) {
            http_response_code(400);
            echo json_encode(["error" => "Valor invalido ou nenhuma selecao feita"]);
            return;
        }
        $valorFormatado = CarteiraService::formatCentesimos($valorCents);

        try {
            $this->pdo->beginTransaction();

            $inQuery = implode(',', array_fill(0, count($opcoes), '?'));
            $stmtOps = $this->pdo->prepare("
                SELECT bo.id, bo.odd, bo.mercado_id, bm.regra_categoria, bm.regra_alvo_id, bm.rodada_id, bm.status as mercado_status
                FROM bets_opcoes bo
                JOIN bets_mercados bm ON bo.mercado_id = bm.id
                WHERE bo.id IN ($inQuery)
            ");
            $stmtOps->execute($opcoes);
            $opcoesDB = $stmtOps->fetchAll(PDO::FETCH_ASSOC);

            if (count($opcoesDB) !== count($opcoes)) {
                $this->pdo->rollBack();
                http_response_code(400);
                echo json_encode(["error" => "Alguma opcao invalida foi selecionada"]);
                return;
            }

            // -------------------------------------------------------
            // VALIDACAO POTE: Pote não pode ser combinado com múltiplos
            // -------------------------------------------------------
            $temPote = false;
            foreach ($opcoesDB as $op) {
                if ($op['regra_categoria'] === 'pote') {
                    $temPote = true;
                    break;
                }
            }

            if ($temPote && count($opcoesDB) > 1) {
                $this->pdo->rollBack();
                http_response_code(400);
                echo json_encode(["error" => "Apostas em Bolão de Pote devem ser feitas em bilhetes individuais (não combinadas com outros mercados)."]);
                return;
            }

            // -------------------------------------------------------
            // VALIDACAO 1: Mercado fechado ou rodada em andamento
            // -------------------------------------------------------
            if (!$temPote) {
                $rodadasDaAposta = array_unique(array_filter(array_column($opcoesDB, 'rodada_id')));
                foreach ($rodadasDaAposta as $ridAposta) {
                    $stmtAndamento = $this->pdo->prepare("
                        SELECT COUNT(*) as total FROM campeonato_partidas
                        WHERE rodada_id = ? AND status = 'finalizada'
                    ");
                    $stmtAndamento->execute([$ridAposta]);
                    $qtdFinalizadas = (int)$stmtAndamento->fetch(PDO::FETCH_ASSOC)['total'];
                    if ($qtdFinalizadas > 0) {
                        // Fecha os mercados abertos normais desta rodada automaticamente (exceto pote)
                        $this->pdo->prepare("UPDATE bets_mercados SET status = 'fechado' WHERE rodada_id = ? AND status = 'aberto' AND regra_categoria != 'pote'")->execute([$ridAposta]);
                        $this->pdo->rollBack();
                        http_response_code(400);
                        echo json_encode(["error" => "As apostas para esta rodada foram encerradas pois os jogos já começaram."]);
                        return;
                    }
                }
            }

            // Verificar se algum mercado selecionado já está fechado/apurado
            foreach ($opcoesDB as $op) {
                if ($op['mercado_status'] !== 'aberto') {
                    $this->pdo->rollBack();
                    http_response_code(400);
                    echo json_encode(["error" => "Um ou mais mercados selecionados já estão encerrados."]);
                    return;
                }
            }

            // -------------------------------------------------------
            // VALIDACAO 2: Mercados correlatos (vitorias <-> pontos mesmo time)
            // -------------------------------------------------------
            $GRUPO_CORRELATO = ['vitorias', 'pontos'];
            $alvosPorGrupoCorrelato = []; // [alvo_id => [categoria1, categoria2, ...]]
            foreach ($opcoesDB as $op) {
                $cat = $op['regra_categoria'];
                $alvo = $op['regra_alvo_id'];
                if (in_array($cat, $GRUPO_CORRELATO)) {
                    if (!isset($alvosPorGrupoCorrelato[$alvo])) {
                        $alvosPorGrupoCorrelato[$alvo] = [];
                    }
                    $alvosPorGrupoCorrelato[$alvo][] = $cat;
                }
            }
            foreach ($alvosPorGrupoCorrelato as $alvoId => $cats) {
                if (count(array_unique($cats)) > 1) {
                    $this->pdo->rollBack();
                    http_response_code(400);
                    echo json_encode(["error" => "Você não pode combinar apostas de Vitórias e Pontos do mesmo time no mesmo bilhete, pois são mercados correlacionados (pontos = vitórias × 3)."]);
                    return;
                }
            }

            // -------------------------------------------------------
            // VALIDACAO 3: Duas opcoes do mesmo mercado
            // -------------------------------------------------------
            $mercadosVistos = [];
            $oddTotal = 1.0;
            $oddsPorOpcao = [];

            foreach ($opcoesDB as $op) {
                if (in_array($op['mercado_id'], $mercadosVistos)) {
                    $this->pdo->rollBack();
                    http_response_code(400);
                    echo json_encode(["error" => "Voce nao pode selecionar duas opcoes do mesmo mercado."]);
                    return;
                }
                $mercadosVistos[] = $op['mercado_id'];

                $oddDaOpcao = (float) $op['odd'];
                if ($op['regra_categoria'] === 'pote') {
                    // Buscar odd dinâmica estimada no momento da aposta
                    $stmtPoteCalc = $this->pdo->prepare("
                        SELECT COALESCE(SUM(b.valor_apostado), 0) as pote_total
                        FROM bets_bilhetes b
                        JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                        JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
                        WHERE bo.mercado_id = ? AND b.status != 'cancelado_reembolsado'
                    ");
                    $stmtPoteCalc->execute([$op['mercado_id']]);
                    $pTotal = (float)($stmtPoteCalc->fetch(PDO::FETCH_ASSOC)['pote_total'] ?? 0) + $valorApostado;

                    $stmtOpCalc = $this->pdo->prepare("
                        SELECT COALESCE(SUM(b.valor_apostado), 0) as op_total
                        FROM bets_bilhetes b
                        JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                        WHERE bbo.opcao_id = ? AND b.status != 'cancelado_reembolsado'
                    ");
                    $stmtOpCalc->execute([$op['id']]);
                    $oTotal = (float)($stmtOpCalc->fetch(PDO::FETCH_ASSOC)['op_total'] ?? 0) + $valorApostado;

                    $oddDaOpcao = $oTotal > 0 ? round($pTotal / $oTotal, 2) : 2.00;
                    if ($oddDaOpcao < 1.05) $oddDaOpcao = 1.05;
                }

                $oddsPorOpcao[$op['id']] = $oddDaOpcao;
                $oddTotal *= $oddDaOpcao;
            }

            $retornoPotencial = ((float)$valorFormatado) * $oddTotal;

            $stmtBilhete = $this->pdo->prepare("INSERT INTO bets_bilhetes (usuario_id, valor_apostado, odd_total, retorno_potencial, status, created_at) VALUES (?, ?, ?, ?, 'pendente', NOW())");
            $stmtBilhete->execute([$user['userId'], $valorFormatado, $oddTotal, $retornoPotencial]);
            $bilheteId = (int)$this->pdo->lastInsertId();

            foreach ($opcoesDB as $op) {
                $oddMomento = $oddsPorOpcao[$op['id']] ?? $op['odd'];
                $stmtPerna = $this->pdo->prepare("INSERT INTO bets_bilhete_opcoes (bilhete_id, opcao_id, odd_momento) VALUES (?, ?, ?)");
                $stmtPerna->execute([$bilheteId, $op['id'], $oddMomento]);
            }

            $debito = $this->carteiraService->debitarDentroTransacao(
                (int)$user['userId'],
                $valorFormatado,
                'aposta_debito',
                "Aposta no bilhete #{$bilheteId}",
                'bets_bilhete',
                (string)$bilheteId,
                "aposta_debito:bilhete:{$bilheteId}",
                (int)$user['userId']
            );

            $this->pdo->commit();
            echo json_encode(["success" => true, "bilhete_id" => $bilheteId, "novo_saldo" => $debito['saldo_numero']]);
        } catch (HttpError $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code($e->getStatusCode());
            echo json_encode(["error" => $e->getStatusCode() === 400 ? "Saldo insuficiente" : $e->getMessage()]);
        } catch (Exception $e) {
            if ($this->pdo->inTransaction()) {
                $this->pdo->rollBack();
            }
            http_response_code(500);
            echo json_encode(["error" => "Falha ao registrar aposta", "details" => $e->getMessage()]);
        }
    }
    
    public function getHistoricoApostas() {
        $user = $_REQUEST['authUser'] ?? null;
        $stmt = $this->pdo->prepare("SELECT * FROM bets_bilhetes WHERE usuario_id = ? ORDER BY created_at DESC");
        $stmt->execute([$user['userId']]);
        $bilhetes = $stmt->fetchAll(PDO::FETCH_ASSOC);
        
        foreach ($bilhetes as &$b) {
            $stmtOps = $this->pdo->prepare("
                SELECT bbo.id, bbo.bilhete_id, bbo.opcao_id, bbo.odd_momento,
                       COALESCE(bo.status_resultado, bbo.status_resultado, 'aguardando') as status_resultado,
                       bo.descricao, bo.regra_condicao, bo.regra_valor, bo.mercado_id,
                       bm.titulo, bm.rodada_id as opcao_rodada_id, bm.status as mercado_status, bm.resultado_real, bm.regra_categoria 
                FROM bets_bilhete_opcoes bbo 
                JOIN bets_opcoes bo ON bbo.opcao_id = bo.id 
                JOIN bets_mercados bm ON bo.mercado_id = bm.id
                WHERE bbo.bilhete_id = ?
            ");
            $stmtOps->execute([$b['id']]);
            $b['opcoes'] = $stmtOps->fetchAll(PDO::FETCH_ASSOC);
            $b['rodada_id'] = $b['opcoes'][0]['opcao_rodada_id'] ?? null;

            $temPote = false;
            foreach ($b['opcoes'] as &$opHist) {
                if ($opHist['regra_categoria'] === 'pote') {
                    $temPote = true;
                    // Buscar pote total vivo e total apostado nessa opcao
                    $stmtPote = $this->pdo->prepare("
                        SELECT COALESCE(SUM(bb.valor_apostado), 0) as pote_total
                        FROM bets_bilhetes bb
                        JOIN bets_bilhete_opcoes bbo ON bb.id = bbo.bilhete_id
                        JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
                        WHERE bo.mercado_id = ? AND bb.status != 'cancelado_reembolsado'
                    ");
                    $stmtPote->execute([$opHist['mercado_id']]);
                    $poteTotalVivo = (float)($stmtPote->fetch(PDO::FETCH_ASSOC)['pote_total'] ?? 0);

                    $stmtOpTotal = $this->pdo->prepare("
                        SELECT COALESCE(SUM(bb.valor_apostado), 0) as op_total
                        FROM bets_bilhetes bb
                        JOIN bets_bilhete_opcoes bbo ON bb.id = bbo.bilhete_id
                        WHERE bbo.opcao_id = ? AND bb.status != 'cancelado_reembolsado'
                    ");
                    $stmtOpTotal->execute([$opHist['opcao_id']]);
                    $opTotalVivo = (float)($stmtOpTotal->fetch(PDO::FETCH_ASSOC)['op_total'] ?? 0);

                    $oddAtualPote = $opTotalVivo > 0 ? round($poteTotalVivo / $opTotalVivo, 2) : 2.00;
                    if ($oddAtualPote < 1.05) $oddAtualPote = 1.05;

                    $opHist['odd_momento'] = (string)$oddAtualPote;
                    $opHist['pote_total'] = $poteTotalVivo;
                    $opHist['total_na_opcao'] = $opTotalVivo;
                    $opHist['is_pote'] = true;

                    if ($b['status'] === 'pendente') {
                        $b['is_pote'] = true;
                        $b['pote_total'] = $poteTotalVivo;
                        $b['odd_total'] = (string)$oddAtualPote;
                        $fatia = $opTotalVivo > 0 ? ((float)$b['valor_apostado'] / $opTotalVivo) : 1.0;
                        $b['retorno_potencial'] = round($fatia * $poteTotalVivo, 2);
                    }
                }
            }
            $b['is_pote'] = $temPote;
        }
        
        echo json_encode($bilhetes);
    }

    public function getRanking() {
        $stmt = $this->pdo->prepare("
            SELECT u.id as usuario_id, u.username as nome, u.email, bc.saldo, bc.lucro_prejuizo_total
            FROM bets_carteira bc
            JOIN usuarios u ON bc.usuario_id = u.id
            ORDER BY bc.saldo DESC
            LIMIT 50
        ");
        $stmt->execute();
        $ranking = $stmt->fetchAll(PDO::FETCH_ASSOC);

        // Retornar também a posição
        $pos = 1;
        foreach ($ranking as &$r) {
            $r['posicao'] = $pos++;
        }

        echo json_encode($ranking);
    }

    public function adminGetStatsTimes() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $campeonatoId = $_GET['campeonato_id'] ?? null;
        if (!$campeonatoId) {
            $stmtAtiva = $this->pdo->prepare("SELECT campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $campeonatoId = $rodadaAberta['campeonato_id'];
            } else {
                echo json_encode([]);
                return;
            }
        }

        $stmt = $this->pdo->prepare("
            SELECT t.id, t.nome, t.logo_url as escudo,
                   COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeA ELSE cp.placar_timeB END), 0) as gols_pro,
                   COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                   COUNT(cp.id) as jogos,
                   COUNT(DISTINCT cp.rodada_id) as rodadas_jogadas,
                   COALESCE(SUM(
                       CASE 
                           WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 1
                           ELSE 0
                       END
                   ), 0) as vitorias,
                   COALESCE(SUM(
                       CASE 
                           WHEN (t.id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA) THEN 1
                           ELSE 0
                       END
                   ), 0) as derrotas,
                   COALESCE(SUM(
                       CASE 
                           WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 3
                           WHEN cp.placar_timeA = cp.placar_timeB THEN 1
                           ELSE 0
                       END
                   ), 0) as pontos
            FROM times t
            JOIN campeonato_times ct ON t.id = ct.time_id AND ct.campeonato_id = ?
            LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.status = 'finalizada' AND cp.campeonato_id = ?
            GROUP BY t.id, t.nome, t.logo_url
            ORDER BY pontos DESC, gols_pro DESC
        ");
        $stmt->execute([$campeonatoId, $campeonatoId]);
        $stats = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($stats as &$s) {
            $r = (int)$s['rodadas_jogadas'];
            // Evitar divisão por zero caso o time não tenha jogado rodadas ainda
            $divisor = $r > 0 ? $r : 1; 
            
            $s['media_gols_pro'] = round((int)$s['gols_pro'] / $divisor, 2);
            $s['media_gols_sofridos'] = round((int)$s['gols_sofridos'] / $divisor, 2);
            $s['media_vitorias'] = round((int)$s['vitorias'] / $divisor, 2);
            $s['media_derrotas'] = round((int)$s['derrotas'] / $divisor, 2);
            $s['media_pontos'] = round((int)$s['pontos'] / $divisor, 2);
        }

        echo json_encode($stats);
    }

    public function adminGetStatsGoleiros() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $campeonatoId = $_GET['campeonato_id'] ?? null;
        if (!$campeonatoId) {
            $stmtAtiva = $this->pdo->prepare("SELECT campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY id DESC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $campeonatoId = $rodadaAberta['campeonato_id'];
            } else {
                echo json_encode([]);
                return;
            }
        }

        $stmt = $this->pdo->prepare("
            SELECT j.id, j.nome, j.foto_url as foto, t.nome as time_nome,
                   COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                   COUNT(cp.id) as jogos,
                   COUNT(DISTINCT cp.rodada_id) as rodadas_jogadas
            FROM jogadores j
            JOIN campeonato_elencos ce ON j.id = ce.jogador_id AND ce.campeonato_id = ?
            JOIN times t ON ce.time_id = t.id
            LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.status = 'finalizada' AND cp.campeonato_id = ?
            WHERE j.posicao = 'goleiro'
            GROUP BY j.id, j.nome, j.foto_url, t.nome
            ORDER BY gols_sofridos ASC
        ");
        $stmt->execute([$campeonatoId, $campeonatoId]);
        $stats = $stmt->fetchAll(PDO::FETCH_ASSOC);

        foreach ($stats as &$s) {
            $r = (int)$s['rodadas_jogadas'];
            $divisor = $r > 0 ? $r : 1;
            $s['media_gols_sofridos'] = round((int)$s['gols_sofridos'] / $divisor, 2);
        }

        echo json_encode($stats);
    }

    public function adminExcluirMercado($id) {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        try {
            $this->pdo->beginTransaction();

            // 1. Procurar todos os bilhetes que contém alguma opção desse mercado e ainda estão 'pendente'
            $stmtBilhetes = $this->pdo->prepare("
                SELECT DISTINCT b.id as bilhete_id, b.usuario_id, b.valor_apostado 
                FROM bets_bilhetes b
                JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
                WHERE bo.mercado_id = ? AND b.status = 'pendente'
            ");
            $stmtBilhetes->execute([$id]);
            $bilhetesCancelados = $stmtBilhetes->fetchAll(PDO::FETCH_ASSOC);

            // 2. Cancelar esses bilhetes e devolver o dinheiro via CarteiraService
            foreach ($bilhetesCancelados as $bilhete) {
                $stmtLock = $this->pdo->prepare("SELECT status FROM bets_bilhetes WHERE id = ? LIMIT 1 FOR UPDATE");
                $stmtLock->execute([$bilhete['bilhete_id']]);
                $locked = $stmtLock->fetch(PDO::FETCH_ASSOC);
                if (!$locked || $locked['status'] !== 'pendente') {
                    continue;
                }

                $this->carteiraService->creditarDentroTransacao(
                    (int)$bilhete['usuario_id'],
                    (string)$bilhete['valor_apostado'],
                    'estorno_aposta',
                    "Estorno por exclusão do mercado #{$id} (bilhete #{$bilhete['bilhete_id']})",
                    'bets_bilhete',
                    (string)$bilhete['bilhete_id'],
                    "estorno_mercado:{$id}:bilhete:{$bilhete['bilhete_id']}",
                    isset($user['userId']) ? (int)$user['userId'] : null
                );

                // Marca como cancelado
                $stmtCancel = $this->pdo->prepare("UPDATE bets_bilhetes SET status = 'cancelado_reembolsado' WHERE id = ?");
                $stmtCancel->execute([$bilhete['bilhete_id']]);
            }

            // 3. Excluir opções do mercado
            $stmtDelOpcoes = $this->pdo->prepare("DELETE FROM bets_opcoes WHERE mercado_id = ?");
            $stmtDelOpcoes->execute([$id]);

            // 4. Excluir mercado
            $stmtDelMercado = $this->pdo->prepare("DELETE FROM bets_mercados WHERE id = ?");
            $stmtDelMercado->execute([$id]);

            $this->pdo->commit();
            echo json_encode(["success" => true, "message" => "Mercado excluído. " . count($bilhetesCancelados) . " apostas reembolsadas."]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao excluir mercado e reembolsar", "details" => $e->getMessage()]);
        }
    }

    public function adminAtualizarMercadoStatus($id) {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $status = $input['status'] ?? 'aberto'; // 'aberto' ou 'pausado'

        $stmt = $this->pdo->prepare("UPDATE bets_mercados SET status = ? WHERE id = ?");
        $stmt->execute([$status, $id]);

        echo json_encode(["success" => true]);
    }

    public function adminAtualizarOpcao($id) {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $odd = $input['odd'] ?? null;

        if (!$odd) {
            http_response_code(400);
            return;
        }

        $stmt = $this->pdo->prepare("UPDATE bets_opcoes SET odd = ? WHERE id = ?");
        $stmt->execute([$odd, $id]);

        echo json_encode(["success" => true]);
    }

    public function adminCriarMercadoGenerico() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $campeonatoId = $input['campeonato_id'] ?? null;
        $rodadaId = $input['rodada_id'] ?? null;
        $alvoId = $input['alvo_id'] ?? null;
        $tipoAlvo = $input['tipo_alvo'] ?? 'time'; // time, goleiro
        $categoria = $input['categoria'] ?? 'gols_pro'; // gols_pro, gols_sofridos, vitorias, derrotas, pontos
        $nomeAlvo = $input['nome_alvo'] ?? 'Alvo';

        if (!$campeonatoId || !$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $campeonatoId = $rodadaAberta['campeonato_id'];
                $rodadaId = $rodadaAberta['id'];
            }
        }

        if (!$campeonatoId || !$rodadaId || !$alvoId) {
            http_response_code(400);
            echo json_encode(["error" => "Dados incompletos"]);
            return;
        }

        $media = 0;
        
        if ($tipoAlvo === 'time') {
            $stmt = $this->pdo->prepare("
                SELECT 
                    COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeA ELSE cp.placar_timeB END), 0) as gols_pro,
                    COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                    COUNT(DISTINCT cp.rodada_id) as rodadas_jogadas,
                    COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 1 ELSE 0 END), 0) as vitorias,
                    COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA) THEN 1 ELSE 0 END), 0) as derrotas,
                    COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 3 WHEN cp.placar_timeA = cp.placar_timeB THEN 1 ELSE 0 END), 0) as pontos
                FROM times t
                JOIN campeonato_times ct ON t.id = ct.time_id AND ct.campeonato_id = ?
                LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.campeonato_id = ? AND cp.status = 'finalizada'
                WHERE t.id = ?
                GROUP BY t.id
            ");
            $stmt->execute([$campeonatoId, $campeonatoId, $alvoId]);
            $stats = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($stats) {
                $rodadas = (int)$stats['rodadas_jogadas'] > 0 ? (int)$stats['rodadas_jogadas'] : 1;
                switch ($categoria) {
                    case 'gols_pro': $media = $stats['gols_pro'] / $rodadas; break;
                    case 'gols_sofridos': $media = $stats['gols_sofridos'] / $rodadas; break;
                    case 'vitorias': $media = $stats['vitorias'] / $rodadas; break;
                    case 'derrotas': $media = $stats['derrotas'] / $rodadas; break;
                    case 'pontos': $media = $stats['pontos'] / $rodadas; break;
                }
            }
        } else if ($tipoAlvo === 'goleiro') {
            $stmt = $this->pdo->prepare("
                SELECT 
                    COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                    COUNT(DISTINCT cp.rodada_id) as rodadas_jogadas
                FROM jogadores j
                JOIN campeonato_elencos ce ON j.id = ce.jogador_id AND ce.campeonato_id = ?
                JOIN times t ON ce.time_id = t.id
                LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.campeonato_id = ? AND cp.status = 'finalizada'
                WHERE j.id = ?
                GROUP BY j.id
            ");
            $stmt->execute([$campeonatoId, $campeonatoId, $alvoId]);
            $stats = $stmt->fetch(PDO::FETCH_ASSOC);

            if ($stats) {
                $rodadas = (int)$stats['rodadas_jogadas'] > 0 ? (int)$stats['rodadas_jogadas'] : 1;
                $media = $stats['gols_sofridos'] / $rodadas;
                $categoria = 'gols_sofridos'; // Goleiro só tem gols sofridos
            }
        }

        if ($media <= 0) {
            $media = 2.5; // fallback
        }

        $titulos = [
            'gols_pro' => "Total de Gols - $nomeAlvo",
            'gols_sofridos' => "Gols Sofridos - $nomeAlvo",
            'vitorias' => "Vitórias - $nomeAlvo",
            'derrotas' => "Derrotas - $nomeAlvo",
            'pontos' => "Pontos Feitos - $nomeAlvo"
        ];
        $titulo = $titulos[$categoria] ?? "Mercado - $nomeAlvo";

        try {
            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("INSERT INTO bets_mercados (campeonato_id, rodada_id, titulo, regra_categoria, regra_alvo_id, created_at) VALUES (?, ?, ?, ?, ?, NOW())");
            $stmt->execute([$campeonatoId, $rodadaId, $titulo, $categoria, $alvoId]);
            $mercadoId = $this->pdo->lastInsertId();

            $baseLine = floor($media) + 0.5;
            $linhas = [
                $baseLine - 2,
                $baseLine - 1,
                $baseLine,
                $baseLine + 1,
                $baseLine + 2
            ];

            foreach ($linhas as $linha) {
                if ($linha <= 0.5) continue;
                
                $k = ceil($linha); 
                
                $probOver = $this->poissonCumulativeGreater($media, $k);
                $probUnder = 1 - $probOver;
                
                $margin = 0.90;

                $oddOver = $probOver > 0.05 ? (1 / $probOver) * $margin : 15.00;
                $oddUnder = $probUnder > 0.05 ? (1 / $probUnder) * $margin : 15.00;

                if ($oddOver > 15) $oddOver = 15.00;
                if ($oddOver < 1.05) $oddOver = 1.05;
                if ($oddUnder > 15) $oddUnder = 15.00;
                if ($oddUnder < 1.05) $oddUnder = 1.05;

                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'maior_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Mais de $linha", $linha, round($oddOver, 2)]);
                
                $stmtOp = $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'menor_que', ?, ?)");
                $stmtOp->execute([$mercadoId, "Menos de $linha", $linha, round($oddUnder, 2)]);
            }

            $this->pdo->commit();
            echo json_encode(["success" => true, "mercado_id" => $mercadoId, "message" => "Mercado criado com sucesso!"]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao criar mercado genérico", "details" => $e->getMessage()]);
        }
    }

    public function adminApurarRodada($rodadaId) {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        try {
            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("SELECT * FROM bets_mercados WHERE rodada_id = ?");
            $stmt->execute([$rodadaId]);
            $mercados = $stmt->fetchAll(PDO::FETCH_ASSOC);

            foreach ($mercados as $mercado) {
                // Mercados de Pote são apurados individualmente e manualmente pelo admin
                if ($mercado['regra_categoria'] === 'pote') {
                    continue;
                }

                $alvoId = $mercado['regra_alvo_id'];
                $categoria = $mercado['regra_categoria'];
                $realResult = 0;

                $stmtCheck = $this->pdo->prepare("SELECT id FROM times WHERE id = ?");
                $stmtCheck->execute([$alvoId]);
                $isTime = $stmtCheck->fetch() ? true : false;

                if ($isTime) {
                    $stmtStats = $this->pdo->prepare("
                        SELECT 
                            COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeA ELSE cp.placar_timeB END), 0) as gols_pro,
                            COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                            COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 1 ELSE 0 END), 0) as vitorias,
                            COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA) THEN 1 ELSE 0 END), 0) as derrotas,
                            COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 3 WHEN cp.placar_timeA = cp.placar_timeB THEN 1 ELSE 0 END), 0) as pontos
                        FROM times t
                        JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.rodada_id = ?
                        WHERE t.id = ? AND cp.status IN ('finalizada', 'em_andamento')
                    ");
                    $stmtStats->execute([$mercado['rodada_id'], $alvoId]);
                    $stats = $stmtStats->fetch(PDO::FETCH_ASSOC);
                    
                    if ($stats) {
                        switch ($categoria) {
                            case 'gols_pro': $realResult = $stats['gols_pro']; break;
                            case 'gols_sofridos': $realResult = $stats['gols_sofridos']; break;
                            case 'vitorias': $realResult = $stats['vitorias']; break;
                            case 'derrotas': $realResult = $stats['derrotas']; break;
                            case 'pontos': $realResult = $stats['pontos']; break;
                        }
                    }
                } else {
                    $stmtStats = $this->pdo->prepare("
                        SELECT COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos
                        FROM jogadores j
                        JOIN campeonato_elencos ce ON j.id = ce.jogador_id
                        JOIN times t ON ce.time_id = t.id
                        JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.rodada_id = ?
                        WHERE j.id = ? AND cp.status IN ('finalizada', 'em_andamento')
                    ");
                    $stmtStats->execute([$mercado['rodada_id'], $alvoId]);
                    $stats = $stmtStats->fetch(PDO::FETCH_ASSOC);
                    if ($stats) $realResult = $stats['gols_sofridos'];
                }

                $stmtOps = $this->pdo->prepare("SELECT * FROM bets_opcoes WHERE mercado_id = ?");
                $stmtOps->execute([$mercado['id']]);
                $opcoes = $stmtOps->fetchAll(PDO::FETCH_ASSOC);

                foreach ($opcoes as $op) {
                    $linha = (float)$op['regra_valor'];
                    $condicao = $op['regra_condicao'];
                    
                    $opGanhou = false;
                    if ($condicao === 'maior_que' && $realResult > $linha) $opGanhou = true;
                    if ($condicao === 'menor_que' && $realResult < $linha) $opGanhou = true;

                    $opStatus = $opGanhou ? 'ganhou' : 'perdeu';
                    try {
                        $this->pdo->exec("UPDATE bets_opcoes SET status_resultado = '$opStatus' WHERE id = " . $op['id']);
                        $this->pdo->exec("UPDATE bets_bilhete_opcoes SET status_resultado = '$opStatus' WHERE opcao_id = " . $op['id']);
                    } catch (Exception $e) {}
                }

                $this->pdo->prepare("UPDATE bets_mercados SET status = 'resolvido', resultado_real = ? WHERE id = ?")->execute([$realResult, $mercado['id']]);
            }

            $stmtBilhetes = $this->pdo->prepare("
                SELECT DISTINCT bb.* 
                FROM bets_bilhetes bb 
                JOIN bets_bilhete_opcoes bbo ON bb.id = bbo.bilhete_id 
                JOIN bets_opcoes bo ON bbo.opcao_id = bo.id 
                JOIN bets_mercados bm ON bo.mercado_id = bm.id 
                WHERE bm.rodada_id = ? AND bm.regra_categoria != 'pote'
            ");
            $stmtBilhetes->execute([$rodadaId]);
            $bilhetes = $stmtBilhetes->fetchAll(PDO::FETCH_ASSOC);

            foreach ($bilhetes as $bilhete) {
                $statusAntigo = $bilhete['status'];
                
                $stmtBops = $this->pdo->prepare("
                    SELECT bbo.opcao_id, bo.regra_condicao, bo.regra_valor, bm.regra_categoria, bm.regra_alvo_id, bm.titulo, bm.rodada_id as opcao_rodada_id
                    FROM bets_bilhete_opcoes bbo
                    JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
                    JOIN bets_mercados bm ON bo.mercado_id = bm.id
                    WHERE bbo.bilhete_id = ?
                ");
                $stmtBops->execute([$bilhete['id']]);
                $opcoesBilhete = $stmtBops->fetchAll(PDO::FETCH_ASSOC);

                $bilheteVenceu = true;

                foreach ($opcoesBilhete as $opb) {
                    if ($opb['regra_categoria'] === 'pote') {
                        continue;
                    }

                    $alvoId = $opb['regra_alvo_id'];
                    $categoria = $opb['regra_categoria'];
                    
                    $stmtCheck = $this->pdo->prepare("SELECT id FROM times WHERE id = ?");
                    $stmtCheck->execute([$alvoId]);
                    $isTime = $stmtCheck->fetch() ? true : false;

                    $realResult = 0;
                    if ($isTime) {
                        $stmtStats = $this->pdo->prepare("
                            SELECT 
                                COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeA ELSE cp.placar_timeB END), 0) as gols_pro,
                                COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos,
                                COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 1 ELSE 0 END), 0) as vitorias,
                                COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA) THEN 1 ELSE 0 END), 0) as derrotas,
                                COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 3 WHEN cp.placar_timeA = cp.placar_timeB THEN 1 ELSE 0 END), 0) as pontos
                            FROM times t
                            JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.rodada_id = ?
                            WHERE t.id = ? AND cp.status IN ('finalizada', 'em_andamento')
                        ");
                        $stmtStats->execute([$opb['opcao_rodada_id'], $alvoId]);
                        $s = $stmtStats->fetch(PDO::FETCH_ASSOC);
                        if ($s) {
                            switch ($categoria) {
                                case 'gols_pro': $realResult = $s['gols_pro']; break;
                                case 'gols_sofridos': $realResult = $s['gols_sofridos']; break;
                                case 'vitorias': $realResult = $s['vitorias']; break;
                                case 'derrotas': $realResult = $s['derrotas']; break;
                                case 'pontos': $realResult = $s['pontos']; break;
                            }
                        }
                    } else {
                        $stmtStats = $this->pdo->prepare("
                            SELECT COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeB ELSE cp.placar_timeA END), 0) as gols_sofridos
                            FROM jogadores j
                            JOIN campeonato_elencos ce ON j.id = ce.jogador_id
                            JOIN times t ON ce.time_id = t.id
                            JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.rodada_id = ?
                            WHERE j.id = ? AND cp.status IN ('finalizada', 'em_andamento')
                        ");
                        $stmtStats->execute([$opb['opcao_rodada_id'], $alvoId]);
                        $s = $stmtStats->fetch(PDO::FETCH_ASSOC);
                        if ($s) $realResult = $s['gols_sofridos'];
                    }

                    $linha = (float)$opb['regra_valor'];
                    $cond = $opb['regra_condicao'];
                    
                    $opGanhou = false;
                    if ($cond === 'maior_que' && $realResult > $linha) $opGanhou = true;
                    if ($cond === 'menor_que' && $realResult < $linha) $opGanhou = true;

                    if (!$opGanhou) {
                        $bilheteVenceu = false;
                    }
                }

                $stmtLockBilhete = $this->pdo->prepare("SELECT status, usuario_id, valor_apostado, odd_total FROM bets_bilhetes WHERE id = ? LIMIT 1 FOR UPDATE");
                $stmtLockBilhete->execute([$bilhete['id']]);
                $bilheteLocked = $stmtLockBilhete->fetch(PDO::FETCH_ASSOC);
                if (!$bilheteLocked) {
                    continue;
                }

                $statusAntigo = $bilheteLocked['status'];
                $usuarioBilheteId = (int)$bilheteLocked['usuario_id'];
                $novoStatus = $bilheteVenceu ? 'ganhou' : 'perdeu';
                $aposta = round((float)$bilheteLocked['valor_apostado'], 2);
                $premio = round($aposta * (float)$bilheteLocked['odd_total'], 2);

                if ($statusAntigo !== $novoStatus) {
                    $apostaFmt = number_format($aposta, 2, '.', '');
                    $premioFmt = number_format($premio, 2, '.', '');
                    $negApostaFmt = number_format(-$aposta, 2, '.', '');
                    $negPremioFmt = number_format(-$premio, 2, '.', '');
                    $lucroFmt = number_format($premio - $aposta, 2, '.', '');

                    if ($statusAntigo === 'ganhou' && $novoStatus === 'perdeu') {
                        $this->carteiraService->debitarDentroTransacao(
                            $usuarioBilheteId,
                            $premioFmt,
                            'aposta_reversao_debito',
                            "Reversão de prêmio do bilhete #{$bilhete['id']} após revisão da rodada #{$rodadaId}",
                            'bets_bilhete',
                            (string)$bilhete['id'],
                            null,
                            isset($user['userId']) ? (int)$user['userId'] : null,
                            ['rodada_id' => (int)$rodadaId, 'transicao' => 'ganhou->perdeu'],
                            true,
                            $negPremioFmt
                        );
                    }
                    if ($statusAntigo === 'perdeu' && $novoStatus === 'ganhou') {
                        $this->carteiraService->creditarDentroTransacao(
                            $usuarioBilheteId,
                            $premioFmt,
                            'aposta_premio',
                            "Prêmio do bilhete #{$bilhete['id']} após revisão da rodada #{$rodadaId}",
                            'bets_bilhete',
                            (string)$bilhete['id'],
                            null,
                            isset($user['userId']) ? (int)$user['userId'] : null,
                            ['rodada_id' => (int)$rodadaId, 'transicao' => 'perdeu->ganhou'],
                            $premioFmt
                        );
                    }
                    if ($statusAntigo === 'pendente') {
                        if ($novoStatus === 'ganhou') {
                            $this->carteiraService->creditarDentroTransacao(
                                $usuarioBilheteId,
                                $premioFmt,
                                'aposta_premio',
                                "Prêmio do bilhete #{$bilhete['id']} (rodada #{$rodadaId})",
                                'bets_bilhete',
                                (string)$bilhete['id'],
                                "aposta_premio:bilhete:{$bilhete['id']}",
                                isset($user['userId']) ? (int)$user['userId'] : null,
                                ['rodada_id' => (int)$rodadaId, 'aposta' => $apostaFmt, 'premio' => $premioFmt],
                                $lucroFmt
                            );
                        } else {
                            $this->carteiraService->atualizarLucroPrejuizoDentroTransacao($usuarioBilheteId, $negApostaFmt);
                        }
                    }

                    $this->pdo->prepare("UPDATE bets_bilhetes SET status = ? WHERE id = ?")->execute([$novoStatus, $bilhete['id']]);
                }
            }

            $this->pdo->commit();
            echo json_encode(["success" => true, "message" => "Rodada apurada com sucesso! " . count($bilhetes) . " bilhetes avaliados."]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao apurar rodada", "details" => $e->getMessage()]);
        }
    }

    public function adminCriarMercadoPote() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $titulo = trim($input['titulo'] ?? '');
        $opcoes = $input['opcoes'] ?? [];
        $rodadaId = $input['rodada_id'] ?? null;
        $campeonatoId = $input['campeonato_id'] ?? null;

        if (empty($titulo)) {
            http_response_code(400);
            echo json_encode(["error" => "O título do mercado é obrigatório."]);
            return;
        }

        $opcoesLimpass = array_values(array_filter(array_map('trim', (array)$opcoes), fn($op) => !empty($op)));
        if (count($opcoesLimpass) < 2) {
            http_response_code(400);
            echo json_encode(["error" => "Informe ao menos 2 opções para o Bolão de Pote."]);
            return;
        }

        if (!$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' ORDER BY data ASC, id ASC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $rodadaId = $rodadaAberta['id'];
                if (!$campeonatoId) $campeonatoId = $rodadaAberta['campeonato_id'];
            }
        }

        try {
            $this->pdo->beginTransaction();

            $stmt = $this->pdo->prepare("
                INSERT INTO bets_mercados (campeonato_id, rodada_id, titulo, regra_categoria, status, created_at)
                VALUES (?, ?, ?, 'pote', 'aberto', NOW())
            ");
            $stmt->execute([$campeonatoId, $rodadaId, $titulo]);
            $mercadoId = $this->pdo->lastInsertId();

            $stmtOp = $this->pdo->prepare("
                INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd)
                VALUES (?, ?, 'pote', 0, 2.00)
            ");

            foreach ($opcoesLimpass as $opTexto) {
                $stmtOp->execute([$mercadoId, $opTexto]);
            }

            $this->pdo->commit();
            echo json_encode([
                "success" => true,
                "mercado_id" => $mercadoId,
                "message" => "Mercado de Pote criado com sucesso!"
            ]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao criar mercado de pote", "details" => $e->getMessage()]);
        }
    }

    public function adminApurarPote($mercadoId) {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true);
        $opcaoVencedoraId = $input['opcao_vencedora_id'] ?? null;
        $cancelar = ($input['cancelar'] ?? false) || $opcaoVencedoraId === 'cancelar';

        try {
            $this->pdo->beginTransaction();

            $stmtM = $this->pdo->prepare("SELECT * FROM bets_mercados WHERE id = ? FOR UPDATE");
            $stmtM->execute([$mercadoId]);
            $mercado = $stmtM->fetch(PDO::FETCH_ASSOC);

            if (!$mercado) {
                $this->pdo->rollBack();
                http_response_code(404);
                echo json_encode(["error" => "Mercado não encontrado."]);
                return;
            }

            if ($mercado['regra_categoria'] !== 'pote') {
                $this->pdo->rollBack();
                http_response_code(400);
                echo json_encode(["error" => "Este mercado não é do tipo Pote."]);
                return;
            }

            // Buscar todos os bilhetes pendentes associados a este mercado
            $stmtBilhetes = $this->pdo->prepare("
                SELECT b.id as bilhete_id, b.usuario_id, b.valor_apostado, bbo.opcao_id, bo.descricao as opcao_nome
                FROM bets_bilhetes b
                JOIN bets_bilhete_opcoes bbo ON b.id = bbo.bilhete_id
                JOIN bets_opcoes bo ON bbo.opcao_id = bo.id
                WHERE bo.mercado_id = ? AND b.status = 'pendente'
                FOR UPDATE
            ");
            $stmtBilhetes->execute([$mercadoId]);
            $bilhetes = $stmtBilhetes->fetchAll(PDO::FETCH_ASSOC);

            // CASO 1: Cancelamento com Reembolso Total
            if ($cancelar || empty($opcaoVencedoraId)) {
                foreach ($bilhetes as $b) {
                    $this->carteiraService->creditarDentroTransacao(
                        (int)$b['usuario_id'],
                        (string)$b['valor_apostado'],
                        'estorno_aposta',
                        "Estorno de bolão de pote #{$mercadoId} cancelado (bilhete #{$b['bilhete_id']})",
                        'bets_bilhete',
                        (string)$b['bilhete_id'],
                        "pote_cancel:{$mercadoId}:bilhete:{$b['bilhete_id']}",
                        isset($user['userId']) ? (int)$user['userId'] : null
                    );
                    $this->pdo->prepare("UPDATE bets_bilhetes SET status = 'cancelado_reembolsado' WHERE id = ?")
                        ->execute([$b['bilhete_id']]);
                    $this->pdo->prepare("UPDATE bets_bilhete_opcoes SET status_resultado = 'reembolsado' WHERE bilhete_id = ?")
                        ->execute([$b['bilhete_id']]);
                }

                $this->pdo->prepare("UPDATE bets_mercados SET status = 'cancelado' WHERE id = ?")->execute([$mercadoId]);
                $this->pdo->commit();

                echo json_encode([
                    "success" => true,
                    "message" => "Mercado de Pote cancelado! Todos os " . count($bilhetes) . " bilhetes foram reembolsados integralmente."
                ]);
                return;
            }

            // CASO 2: Apuração com Vencedor
            $opcaoVencedoraId = (int)$opcaoVencedoraId;

            // Verificar se a opção pertence ao mercado
            $stmtCheckOp = $this->pdo->prepare("SELECT id, descricao FROM bets_opcoes WHERE id = ? AND mercado_id = ?");
            $stmtCheckOp->execute([$opcaoVencedoraId, $mercadoId]);
            $opcaoVencRow = $stmtCheckOp->fetch(PDO::FETCH_ASSOC);

            if (!$opcaoVencRow) {
                $this->pdo->rollBack();
                http_response_code(400);
                echo json_encode(["error" => "Opção vencedora inválida para este mercado."]);
                return;
            }

            // Calcular Pote Total e Total Apostado nos Vencedores
            $poteTotal = 0.0;
            $totalVencedores = 0.0;
            $vencedores = [];
            $perdedores = [];

            foreach ($bilhetes as $b) {
                $val = (float)$b['valor_apostado'];
                $poteTotal += $val;
                if ((int)$b['opcao_id'] === $opcaoVencedoraId) {
                    $totalVencedores += $val;
                    $vencedores[] = $b;
                } else {
                    $perdedores[] = $b;
                }
            }

            // Se ninguém apostou na opção vencedora: REEMBOLSAR TODOS!
            if ($totalVencedores <= 0) {
                foreach ($bilhetes as $b) {
                    $this->carteiraService->creditarDentroTransacao(
                        (int)$b['usuario_id'],
                        (string)$b['valor_apostado'],
                        'estorno_aposta',
                        "Estorno de bolão de pote #{$mercadoId} sem vencedores (bilhete #{$b['bilhete_id']})",
                        'bets_bilhete',
                        (string)$b['bilhete_id'],
                        "pote_sem_vencedor:{$mercadoId}:bilhete:{$b['bilhete_id']}",
                        isset($user['userId']) ? (int)$user['userId'] : null
                    );
                    $this->pdo->prepare("UPDATE bets_bilhetes SET status = 'cancelado_reembolsado' WHERE id = ?")
                        ->execute([$b['bilhete_id']]);
                    $this->pdo->prepare("UPDATE bets_bilhete_opcoes SET status_resultado = 'reembolsado' WHERE bilhete_id = ?")
                        ->execute([$b['bilhete_id']]);
                }

                $this->pdo->prepare("UPDATE bets_mercados SET status = 'resolvido', resultado_real = ? WHERE id = ?")
                    ->execute([$opcaoVencedoraId, $mercadoId]);
                $this->pdo->commit();

                echo json_encode([
                    "success" => true,
                    "message" => "Nenhum apostador acertou a opção '{$opcaoVencRow['descricao']}'. Todos os " . count($bilhetes) . " apostadores tiveram seus valores reembolsados!"
                ]);
                return;
            }

            // Distribuir Pote proporcionalmente aos vencedores
            foreach ($vencedores as $v) {
                $aposta = (float)$v['valor_apostado'];
                $fatia = $aposta / $totalVencedores;
                $premio = round($fatia * $poteTotal, 2);
                $lucro = round($premio - $aposta, 2);

                $this->carteiraService->creditarDentroTransacao(
                    (int)$v['usuario_id'],
                    number_format($premio, 2, '.', ''),
                    'aposta_premio',
                    "Prêmio bolão de pote #{$mercadoId} (bilhete #{$v['bilhete_id']})",
                    'bets_bilhete',
                    (string)$v['bilhete_id'],
                    "pote_premio:{$mercadoId}:bilhete:{$v['bilhete_id']}",
                    isset($user['userId']) ? (int)$user['userId'] : null,
                    ['mercado_id' => (int)$mercadoId, 'pote_total' => $poteTotal, 'aposta' => $aposta],
                    number_format($lucro, 2, '.', '')
                );

                $this->pdo->prepare("
                    UPDATE bets_bilhetes 
                    SET status = 'ganhou', retorno_potencial = ? 
                    WHERE id = ?
                ")->execute([$premio, $v['bilhete_id']]);

                $this->pdo->prepare("
                    UPDATE bets_bilhete_opcoes 
                    SET status_resultado = 'ganhou' 
                    WHERE bilhete_id = ? AND opcao_id = ?
                ")->execute([$v['bilhete_id'], $opcaoVencedoraId]);
            }

            // Processar perdedores
            foreach ($perdedores as $p) {
                $aposta = round((float)$p['valor_apostado'], 2);

                $this->carteiraService->atualizarLucroPrejuizoDentroTransacao(
                    (int)$p['usuario_id'],
                    number_format(-$aposta, 2, '.', '')
                );

                $this->pdo->prepare("
                    UPDATE bets_bilhetes 
                    SET status = 'perdeu', retorno_potencial = 0 
                    WHERE id = ?
                ")->execute([$p['bilhete_id']]);

                $this->pdo->prepare("
                    UPDATE bets_bilhete_opcoes 
                    SET status_resultado = 'perdeu' 
                    WHERE bilhete_id = ?
                ")->execute([$p['bilhete_id']]);
            }

            // Atualizar status das opções
            $this->pdo->prepare("UPDATE bets_opcoes SET status_resultado = 'ganhou' WHERE id = ?")->execute([$opcaoVencedoraId]);
            $this->pdo->prepare("UPDATE bets_opcoes SET status_resultado = 'perdeu' WHERE mercado_id = ? AND id != ?")->execute([$mercadoId, $opcaoVencedoraId]);

            // Finalizar mercado
            $this->pdo->prepare("UPDATE bets_mercados SET status = 'resolvido', resultado_real = ? WHERE id = ?")->execute([$opcaoVencedoraId, $mercadoId]);

            $this->pdo->commit();

            echo json_encode([
                "success" => true,
                "message" => "Pote apurado com sucesso! Vencedor: '{$opcaoVencRow['descricao']}'. Pote total de R$ {$poteTotal} distribuído entre " . count($vencedores) . " ganhador(es)."
            ]);
        } catch (Exception $e) {
            $this->pdo->rollBack();
            http_response_code(500);
            echo json_encode(["error" => "Falha ao apurar mercado de pote", "details" => $e->getMessage()]);
        }
    }

    /**
     * Gera automaticamente mercados de Gols, Vitórias (por time) e Gols Sofridos (por goleiro)
     * com odds matemáticas (Poisson) para uma rodada de campeonato, sem duplicar mercados existentes.
     */
    public function gerarMercadosAutomaticosRodada(int $campeonatoId, int $rodadaId): int
    {
        $criados = 0;

        // Helper para inserir mercado + 5 linhas Poisson se ainda não existir
        $criarSeNaoExistir = function (string $categoria, int $alvoId, string $titulo, float $media) use ($campeonatoId, $rodadaId, &$criados) {
            $chk = $this->pdo->prepare("
                SELECT id FROM bets_mercados
                WHERE rodada_id = ? AND regra_categoria = ? AND regra_alvo_id = ?
                LIMIT 1
            ");
            $chk->execute([$rodadaId, $categoria, $alvoId]);
            if ($chk->fetch()) {
                return;
            }

            if ($media <= 0) {
                $media = ($categoria === 'vitorias') ? 1.5 : 2.5;
            }

            $stmt = $this->pdo->prepare("
                INSERT INTO bets_mercados (campeonato_id, rodada_id, titulo, regra_categoria, regra_alvo_id, created_at)
                VALUES (?, ?, ?, ?, ?, NOW())
            ");
            $stmt->execute([$campeonatoId, $rodadaId, $titulo, $categoria, $alvoId]);
            $mercadoId = $this->pdo->lastInsertId();

            $baseLine = floor($media) + 0.5;
            $linhas = [$baseLine - 2, $baseLine - 1, $baseLine, $baseLine + 1, $baseLine + 2];

            foreach ($linhas as $linha) {
                if ($linha <= 0.5) continue;
                $k = ceil($linha);
                $probOver = $this->poissonCumulativeGreater($media, $k);
                $probUnder = 1 - $probOver;
                $margin = 0.90;

                $oddOver = $probOver > 0.05 ? (1 / $probOver) * $margin : 15.00;
                $oddUnder = $probUnder > 0.05 ? (1 / $probUnder) * $margin : 15.00;
                $oddOver = max(1.05, min(15.00, round($oddOver, 2)));
                $oddUnder = max(1.05, min(15.00, round($oddUnder, 2)));

                $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'maior_que', ?, ?)")
                    ->execute([$mercadoId, "Mais de $linha", $linha, $oddOver]);
                $this->pdo->prepare("INSERT INTO bets_opcoes (mercado_id, descricao, regra_condicao, regra_valor, odd) VALUES (?, ?, 'menor_que', ?, ?)")
                    ->execute([$mercadoId, "Menos de $linha", $linha, $oddUnder]);
            }

            $criados++;
        };

        // 1. Times inscritos no campeonato -> Gols Pró e Vitórias
        $stmtTimes = $this->pdo->prepare("
            SELECT
                t.id,
                t.nome,
                COALESCE(SUM(CASE WHEN t.id = cp.timeA_id THEN cp.placar_timeA ELSE cp.placar_timeB END), 0) AS gols_pro,
                COALESCE(SUM(CASE WHEN (t.id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) OR (t.id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) THEN 1 ELSE 0 END), 0) AS vitorias,
                COUNT(DISTINCT cp.rodada_id) AS rodadas_jogadas
            FROM times t
            JOIN campeonato_times ct ON t.id = ct.time_id AND ct.campeonato_id = ?
            LEFT JOIN campeonato_partidas cp ON (t.id = cp.timeA_id OR t.id = cp.timeB_id) AND cp.campeonato_id = ? AND cp.status = 'finalizada'
            GROUP BY t.id, t.nome
        ");
        $stmtTimes->execute([$campeonatoId, $campeonatoId]);
        $times = $stmtTimes->fetchAll(PDO::FETCH_ASSOC);

        foreach ($times as $t) {
            $rodadas = (int)$t['rodadas_jogadas'] > 0 ? (int)$t['rodadas_jogadas'] : 1;
            $mediaGols = (float)$t['gols_pro'] / $rodadas;
            $mediaVit = (float)$t['vitorias'] / $rodadas;

            $criarSeNaoExistir('gols_pro', (int)$t['id'], "Total de Gols - {$t['nome']}", $mediaGols);
            $criarSeNaoExistir('vitorias', (int)$t['id'], "Vitórias - {$t['nome']}", $mediaVit);
        }

        // 2. Goleiros do campeonato (elenco ou atuaram como goleiro no campeonato) -> Gols Sofridos
        $stmtGoleiros = $this->pdo->prepare("
            SELECT DISTINCT j.id, j.nome
            FROM jogadores j
            LEFT JOIN campeonato_elencos ce ON ce.jogador_id = j.id AND ce.campeonato_id = ?
            LEFT JOIN campeonato_partidas cp ON (cp.goleiro_timeA_id = j.id OR cp.goleiro_timeB_id = j.id) AND cp.campeonato_id = ?
            WHERE LOWER(j.posicao) = 'goleiro'
              AND (ce.id IS NOT NULL OR cp.id IS NOT NULL)
        ");
        $stmtGoleiros->execute([$campeonatoId, $campeonatoId]);
        $goleiros = $stmtGoleiros->fetchAll(PDO::FETCH_ASSOC);

        foreach ($goleiros as $gk) {
            $stmtStatsGk = $this->pdo->prepare("
                SELECT
                    COALESCE(SUM(CASE WHEN cp.goleiro_timeA_id = ? THEN cp.placar_timeB WHEN cp.goleiro_timeB_id = ? THEN cp.placar_timeA ELSE 0 END), 0) AS gols_sofridos,
                    COUNT(DISTINCT cp.rodada_id) AS rodadas_jogadas
                FROM campeonato_partidas cp
                WHERE cp.campeonato_id = ? AND cp.status = 'finalizada'
                  AND (cp.goleiro_timeA_id = ? OR cp.goleiro_timeB_id = ?)
            ");
            $stmtStatsGk->execute([$gk['id'], $gk['id'], $campeonatoId, $gk['id'], $gk['id']]);
            $stGk = $stmtStatsGk->fetch(PDO::FETCH_ASSOC);
            $rodadasGk = ($stGk && (int)$stGk['rodadas_jogadas'] > 0) ? (int)$stGk['rodadas_jogadas'] : 1;
            $mediaSofridos = $stGk ? ((float)$stGk['gols_sofridos'] / $rodadasGk) : 4.5;

            $criarSeNaoExistir('gols_sofridos', (int)$gk['id'], "Gols Sofridos - {$gk['nome']}", $mediaSofridos > 0 ? $mediaSofridos : 4.5);
        }

        return $criados;
    }

    public function adminGerarMercadosAutomaticos() {
        $user = $_REQUEST['authUser'] ?? null;
        if (!$user || ($user['role'] !== 'admin' && $user['role'] !== 'dono')) {
            http_response_code(403);
            echo json_encode(["error" => "Acesso negado."]);
            return;
        }

        $input = json_decode(file_get_contents('php://input'), true) ?? [];
        $campeonatoId = !empty($input['campeonato_id']) ? (int)$input['campeonato_id'] : null;
        $rodadaId = !empty($input['rodada_id']) ? (int)$input['rodada_id'] : null;

        if (!$rodadaId) {
            $stmtAtiva = $this->pdo->prepare("SELECT id, campeonato_id FROM rodadas WHERE status = 'aberta' AND campeonato_id IS NOT NULL ORDER BY data ASC, id DESC LIMIT 1");
            $stmtAtiva->execute();
            $rodadaAberta = $stmtAtiva->fetch(PDO::FETCH_ASSOC);
            if ($rodadaAberta) {
                $rodadaId = (int)$rodadaAberta['id'];
                $campeonatoId = (int)$rodadaAberta['campeonato_id'];
            }
        } elseif (!$campeonatoId) {
            $stmtRod = $this->pdo->prepare("SELECT campeonato_id FROM rodadas WHERE id = ? LIMIT 1");
            $stmtRod->execute([$rodadaId]);
            $r = $stmtRod->fetch(PDO::FETCH_ASSOC);
            if ($r) $campeonatoId = (int)$r['campeonato_id'];
        }

        if (!$campeonatoId || !$rodadaId) {
            http_response_code(400);
            echo json_encode(["error" => "Nenhuma rodada aberta de campeonato encontrada para gerar mercados."]);
            return;
        }

        try {
            $criados = $this->gerarMercadosAutomaticosRodada($campeonatoId, $rodadaId);
            echo json_encode([
                "success" => true,
                "criados" => $criados,
                "campeonato_id" => $campeonatoId,
                "rodada_id" => $rodadaId,
                "message" => $criados > 0
                    ? "$criados mercado(s) gerado(s) automaticamente com odds Poisson!"
                    : "Todos os mercados desta rodada já estão criados."
            ]);
        } catch (Exception $e) {
            http_response_code(500);
            echo json_encode(["error" => "Falha ao gerar mercados automáticos", "details" => $e->getMessage()]);
        }
    }
}
