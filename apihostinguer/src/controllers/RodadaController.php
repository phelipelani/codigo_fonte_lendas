<?php
/**
 * Arquivo: src/controllers/RodadaController.php
 *
 * Rotas cobertas:
 * POST   /rodadas/liga/:ligaId            â†’ createForLiga()
 * POST   /rodadas/campeonato/:campId      â†’ createForCampeonato()
 * GET    /rodadas/liga/:ligaId            â†’ listByLiga()
 * GET    /rodadas/campeonato/:campId      â†’ listByCampeonato()
 * GET    /rodadas/:id                     â†’ show()
 * PUT    /rodadas/:id                     â†’ update()
 * DELETE /rodadas/:id                     â†’ destroy()
 * POST   /rodadas/:id/finalizar           â†’ finalizar()
 *
 * GET    /rodadas/:id/jogadores           â†’ jogadores()
 * POST   /rodadas/:id/sync-jogadores      â†’ syncJogadores()
 * PUT    /jogadores/batch                 â†’ updateJogadoresBatch()
 *
 * GET    /rodadas/:id/times              â†’ getTimes()
 * POST   /rodadas/:id/times              â†’ saveTimes()
 *
 * POST   /rodadas/:id/partidas           â†’ createPartida()  â† cria partida vazia
 * GET    /campeonatos/rodada/:id/partidas â†’ getPartidas()   â† histÃ³rico
 * POST   /campeonatos/rodada/:id/partida  â†’ salvarPartida() â† salva resultado completo
 * PUT    /partidas/:id/finalizar         â†’ finalizarPartida()
 * GET    /partidas/:id/detalhes          â†’ detalhesPartida()
 * PUT    /partidas/:id                   â†’ editarPartida()
 * DELETE /partidas/:id                   â†’ deletarPartida()
 * GET    /partidas/globais               â†’ partidasGlobais()
 *
 * POST   /rodadas/:id/substituicao       â†’ substituicao()
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/Pontos.php';
require_once __DIR__ . '/../utils/CartolendaEventos.php';

class RodadaController
{

    // =========================================================
    // RACHÕES INDEPENDENTES
    // =========================================================

    public function createRachao(): void
    {
        $input = $this->json();
        if (empty($input['data'])) throw new HttpError('Data é obrigatória.', 400);

        $numTimes = isset($input['num_times']) ? (int)$input['num_times'] : 4;
        $jogadoresPorTime = isset($input['jogadores_por_time']) ? (int)$input['jogadores_por_time'] : 5;
        $configTimes = !empty($input['config_times']) ? (is_string($input['config_times']) ? $input['config_times'] : json_encode($input['config_times'], JSON_UNESCAPED_UNICODE)) : null;

        $this->db->execute(
            "INSERT INTO rodadas (data, status, num_times, jogadores_por_time, config_times) VALUES (?, 'aberta', ?, ?, ?)",
            [$input['data'], $numTimes, $jogadoresPorTime, $configTimes]
        );

        $id = (int)$this->db->lastInsertId();
        $rodada = $this->getRodadaOr404($id);

        http_response_code(201);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }

    public function listRachoes(): void
    {
        $sql = "
            SELECT 
                r.id,
                r.data,
                r.status,
                r.num_times,
                r.jogadores_por_time,
                r.config_times,
                r.liga_id,
                r.campeonato_id,
                COUNT(DISTINCT rj.jogador_id) AS total_participantes,
                COUNT(DISTINCT rt.numero_time) AS total_times,
                (SELECT COUNT(*) FROM campeonato_partidas cp WHERE cp.rodada_id = r.id) AS total_partidas_evento,
                (SELECT COUNT(*) FROM campeonato_partidas cp WHERE cp.rodada_id = r.id AND cp.status = 'finalizada') AS total_partidas_finalizadas,
                (SELECT COALESCE(SUM(cp.placar_timeA + cp.placar_timeB), 0) FROM campeonato_partidas cp WHERE cp.rodada_id = r.id AND cp.status = 'finalizada') AS total_gols
            FROM rodadas r
            LEFT JOIN rodada_jogadores rj ON rj.rodada_id = r.id
            LEFT JOIN rodada_times rt ON rt.rodada_id = r.id
            WHERE r.campeonato_id IS NULL AND (r.liga_id IS NULL OR r.liga_id = 0)
            GROUP BY r.id, r.data, r.status, r.num_times, r.jogadores_por_time, r.config_times, r.liga_id, r.campeonato_id
            ORDER BY r.data DESC, r.id DESC
        ";
        $rachoes = $this->db->fetchAll($sql);

        $result = array_map(function($r) {
            $formatted = $this->formatRodada($r);
            $formatted['total_participantes'] = (int)($r['total_participantes'] ?? 0);
            $formatted['total_times'] = (int)($r['total_times'] ?? 0);
            $formatted['total_partidas'] = (int)($r['total_partidas_evento'] ?? 0);
            $formatted['total_partidas_finalizadas'] = (int)($r['total_partidas_finalizadas'] ?? 0);
            $formatted['total_gols'] = (int)($r['total_gols'] ?? 0);
            $formatted['num_times'] = (int)($r['num_times'] ?? 4);
            $formatted['jogadores_por_time'] = (int)($r['jogadores_por_time'] ?? 5);
            $formatted['config_times'] = !empty($r['config_times']) ? (is_string($r['config_times']) ? json_decode($r['config_times'], true) : $r['config_times']) : null;
            return $formatted;
        }, $rachoes);

        http_response_code(200);
        echo json_encode($result, JSON_UNESCAPED_UNICODE);
    }

    public function rachoesStats(): void
    {
        $stats = $this->db->fetchOne("
            SELECT 
              (SELECT COUNT(*) FROM rodadas WHERE campeonato_id IS NULL AND (liga_id IS NULL OR liga_id = 0)) AS total_rachoes,
              (SELECT COUNT(*) FROM campeonato_partidas cp JOIN rodadas r ON r.id = cp.rodada_id WHERE cp.status = 'finalizada' AND r.campeonato_id IS NULL AND (r.liga_id IS NULL OR r.liga_id = 0)) AS total_partidas,
              (SELECT COALESCE(SUM(cp.placar_timeA + cp.placar_timeB), 0) FROM campeonato_partidas cp JOIN rodadas r ON r.id = cp.rodada_id WHERE cp.status = 'finalizada' AND r.campeonato_id IS NULL AND (r.liga_id IS NULL OR r.liga_id = 0)) AS total_gols,
              (SELECT COUNT(DISTINCT rj.jogador_id) FROM rodada_jogadores rj JOIN rodadas r ON r.id = rj.rodada_id WHERE r.campeonato_id IS NULL AND (r.liga_id IS NULL OR r.liga_id = 0)) AS total_jogadores
        ");

        http_response_code(200);
        echo json_encode([
            'total_rachoes' => (int)($stats['total_rachoes'] ?? 0),
            'total_partidas' => (int)($stats['total_partidas'] ?? 0),
            'total_gols' => (int)($stats['total_gols'] ?? 0),
            'total_jogadores' => (int)($stats['total_jogadores'] ?? 0)
        ], JSON_UNESCAPED_UNICODE);
    }

    public function updateRachaoConfig(int $id): void
    {
        $this->getRodadaOr404($id);
        $input = $this->json();

        $numTimes = isset($input['num_times']) ? (int)$input['num_times'] : 4;
        $jogadoresPorTime = isset($input['jogadores_por_time']) ? (int)$input['jogadores_por_time'] : 5;
        $configTimes = !empty($input['config_times']) ? (is_string($input['config_times']) ? $input['config_times'] : json_encode($input['config_times'], JSON_UNESCAPED_UNICODE)) : null;

        $this->db->execute(
            "UPDATE rodadas SET num_times = ?, jogadores_por_time = ?, config_times = ? WHERE id = ?",
            [$numTimes, $jogadoresPorTime, $configTimes, $id]
        );

        $rodada = $this->getRodadaOr404($id);
        http_response_code(200);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }


    private $db;

    public function __construct()
    {
        $this->db = Database::getInstance();
    }

    // =========================================================
    // CRIAR RODADA PARA LIGA
    // POST /rodadas/liga/:ligaId   body: { data }
    // =========================================================
    public function createForLiga(int $ligaId): void
    {
        $liga = $this->db->fetchOne("SELECT id FROM ligas WHERE id = ?", [$ligaId]);
        if (!$liga) throw new HttpError('Liga nÃ£o encontrada.', 404);

        $input = $this->json();
        if (empty($input['data'])) throw new HttpError('Data Ã© obrigatÃ³ria.', 400);

        $this->db->execute(
            "INSERT INTO rodadas (liga_id, data, status) VALUES (?, ?, 'aberta')",
            [$ligaId, $input['data']]
        );

        $id = (int)$this->db->lastInsertId();
        $rodada = $this->getRodadaOr404($id);

        http_response_code(201);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // CRIAR RODADA PARA CAMPEONATO
    // POST /rodadas/campeonato/:campId   body: { data }
    // =========================================================
    public function createForCampeonato(int $campId): void
    {
        $camp = $this->db->fetchOne("SELECT id FROM campeonatos WHERE id = ?", [$campId]);
        if (!$camp) throw new HttpError('Campeonato nÃ£o encontrado.', 404);

        $input = $this->json();
        if (empty($input['data'])) throw new HttpError('Data Ã© obrigatÃ³ria.', 400);

        $this->db->execute(
            "INSERT INTO rodadas (campeonato_id, data, status) VALUES (?, ?, 'aberta')",
            [$campId, $input['data']]
        );

        $id = (int)$this->db->lastInsertId();
        $rodada = $this->getRodadaOr404($id);

        // Gera automaticamente os mercados e odds do LendaBets para a nova rodada
        try {
            require_once __DIR__ . '/BetsController.php';
            (new BetsController())->gerarMercadosAutomaticosRodada($campId, $id);
        } catch (\Throwable $e) {
            error_log("Auto-gerar LendaBets rodada {$id}: " . $e->getMessage());
        }

        http_response_code(201);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // LISTAR RODADAS DA LIGA
    // GET /rodadas/liga/:ligaId
    // =========================================================
    public function listByLiga(int $ligaId): void
    {
        $rodadas = $this->db->fetchAll(
            "SELECT * FROM rodadas WHERE liga_id = ? ORDER BY data DESC",
            [$ligaId]
        );
        http_response_code(200);
        echo json_encode(array_map(fn($r) => $this->formatRodada($r), $rodadas), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // LISTAR RODADAS DO CAMPEONATO
    // GET /rodadas/campeonato/:campId
    // =========================================================
    public function listByCampeonato(int $campId): void
    {
        $rodadas = $this->db->fetchAll(
            "SELECT * FROM rodadas WHERE campeonato_id = ? ORDER BY data DESC",
            [$campId]
        );
        http_response_code(200);
        echo json_encode(array_map(fn($r) => $this->formatRodada($r), $rodadas), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // BUSCAR RODADA
    // GET /rodadas/:id
    // =========================================================
    public function show(int $id): void
    {
        $rodada = $this->getRodadaOr404($id);
        http_response_code(200);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // BUSCAR PREMIOS DA RODADA
    // GET /rodadas/:id/premios
    // =========================================================
    public function getPremios(int $id): void
    {
        // Garante que a rodada existe
        $this->getRodadaOr404($id);
        
        $premios = $this->db->fetchAll(
            "SELECT p.*, j.nome as jogador_nome, j.foto_url 
             FROM premios_rodada p 
             JOIN jogadores j ON j.id = p.jogador_id 
             WHERE p.rodada_id = ?",
            [$id]
        );
        http_response_code(200);
        echo json_encode($premios, JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // ATUALIZAR RODADA
    // PUT /rodadas/:id   body: { data?, status? }
    // =========================================================
    public function update(int $id): void
    {
        $this->getRodadaOr404($id);
        $input = $this->json();

        $fields = []; $params = [];
        if (isset($input['data']))   { $fields[] = 'data = ?';   $params[] = $input['data']; }
        if (isset($input['status'])) { $fields[] = 'status = ?'; $params[] = $input['status']; }

        if (empty($fields)) throw new HttpError('Nenhum campo para atualizar.', 400);

        $params[] = $id;
        $this->db->execute("UPDATE rodadas SET " . implode(', ', $fields) . " WHERE id = ?", $params);

        $rodada = $this->getRodadaOr404($id);
        http_response_code(200);
        echo json_encode($this->formatRodada($rodada), JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // DELETAR RODADA (inclusive finalizadas)
    // DELETE /rodadas/:id
    // =========================================================
    public function destroy(int $id, bool $apenasRachao = false): void
    {
        $rodada = $this->getRodadaOr404($id);

        // PROTEÇÃO ABSOLUTA CONTRA EXCLUSÃO DE CAMPEONATOS OU LIGAS OFICIAIS PELO MÓDULO DE RACHÕES
        if ($apenasRachao && !empty($rodada['campeonato_id'])) {
            throw new HttpError('Operação bloqueada: Esta rodada pertence ao Campeonato #' . $rodada['campeonato_id'] . ' e não pode ser excluída pelo módulo de Rachões.', 403);
        }
        if ($apenasRachao && !empty($rodada['liga_id']) && (int)$rodada['liga_id'] > 0) {
            throw new HttpError('Operação bloqueada: Esta rodada pertence à Liga #' . $rodada['liga_id'] . ' e não pode ser excluída pelo módulo de Rachões.', 403);
        }

        // Busca partidas desta rodada para limpar estatÃ­sticas e eventos
        $partidas = $this->db->fetchAll(
            "SELECT id FROM campeonato_partidas WHERE rodada_id = ?", [$id]
        );
        $partidaIds = array_map(fn($p) => (int)$p['id'], $partidas);

        // Limpa dados de partidas (estatÃ­sticas + eventos)
        foreach ($partidaIds as $pid) {
            $this->db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id = ?", [$pid]);
            $this->db->execute("DELETE FROM campeonato_eventos_partida WHERE partida_id = ?", [$pid]);
        }

        // Limpa partidas
        $this->db->execute("DELETE FROM campeonato_partidas WHERE rodada_id = ?", [$id]);

        // Limpa elenco da rodada
        $this->db->execute("DELETE FROM campeonato_rodada_elencos WHERE rodada_id = ?", [$id]);

        // Limpa dados Cartolendas desta rodada
        $cartolendaTimes = $this->db->fetchAll(
            "SELECT id FROM cartolendas_times WHERE rodada_id = ?", [$id]
        );
        foreach ($cartolendaTimes as $ct) {
            $this->db->execute("DELETE FROM cartolendas_escalacao WHERE cartolendas_time_id = ?", [(int)$ct['id']]);
        }
        $this->db->execute("DELETE FROM cartolendas_times WHERE rodada_id = ?", [$id]);
        $this->db->execute("DELETE FROM cartolendas_capitao WHERE rodada_id = ?", [$id]);
        $this->db->execute("DELETE FROM cartolendas_precos WHERE rodada_id = ?", [$id]);
        $this->db->execute("DELETE FROM cartolendas_historico_precos WHERE rodada_id = ?", [$id]);

        // Limpa dados de liga (fluxo antigo)
        $this->db->execute("DELETE FROM rodada_jogadores WHERE rodada_id = ?", [$id]);
        $this->db->execute("DELETE FROM rodada_times WHERE rodada_id = ?", [$id]);
        $this->db->execute("DELETE FROM premios_rodada WHERE rodada_id = ?", [$id]);

        // Deleta a rodada
        $this->db->execute("DELETE FROM rodadas WHERE id = ?", [$id]);

        http_response_code(200);
        echo json_encode(['success' => true, 'message' => 'Rodada deletada com sucesso.']);
    }

    // =========================================================
    // FINALIZAR RODADA
    // POST /rodadas/:id/finalizar
    // =========================================================
    public function finalizar(int $id): void
    {
        $rodada = $this->getRodadaOr404($id);

        // Se já está finalizada, responde sucesso idempotente
        if (($rodada['status'] ?? '') === 'finalizada') {
            http_response_code(200);
            echo json_encode(['success' => true, 'message' => 'Rodada já estava finalizada.']);
            return;
        }

        // Validação: não permite finalizar rodada se houver partida em andamento
        $emAndamentoRow = $this->db->fetchOne(
            "SELECT COUNT(*) AS total FROM campeonato_partidas WHERE rodada_id = ? AND status = 'em_andamento'",
            [$id]
        );
        $emAndamento = (int)($emAndamentoRow['total'] ?? 0);
        if ($emAndamento > 0) {
            throw new HttpError('Não é possível finalizar a rodada com partidas em andamento.', 400);
        }

        $this->db->execute(
            "UPDATE rodadas SET status = 'finalizada' WHERE id = ?",
            [$id]
        );

        // Salva prêmios se houver partidas finalizadas
        $this->salvarPremiosRodada($id);

        // Se for um RACHÃO independente (sem campeonato oficial), encerra com sucesso aqui
        if (empty($rodada['campeonato_id'])) {
            http_response_code(200);
            echo json_encode(['success' => true, 'message' => 'Rachão finalizado com sucesso.']);
            return;
        }

        // ── Cartolendas: rotinas exclusivas de campeonatos oficiais ──
        $this->carryOverEscalacao($id);
        $this->calcularPontosCartolendas($id);
        $this->atualizarPrecosCartolendas($id);
        $this->calcularPatrimonioRodada($id);

        CartolendaEventos::fire('rodada_finalizada', ['rodada_id' => $id]);
        CartolendaEventos::fire('precos_atualizados', ['rodada_id' => $id]);
        CartolendaEventos::fire('ranking_atualizado', ['rodada_id' => $id]);

        http_response_code(200);
        echo json_encode(['success' => true]);
    }

    /**
     * Calcula e salva os prÃªmios da rodada (MVP, Artilheiro, GarÃ§om, PÃ© de Rato,
     * Melhor Goleiro, Melhor Zagueiro) na tabela premios_rodada.
     * Usa Pontos.php como source of truth para cÃ¡lculo de pontuaÃ§Ã£o.
     */
    private function salvarPremiosRodada(int $rodadaId): void
    {
        // Remove prÃªmios anteriores desta rodada (caso re-finalize)
        $this->db->execute(
            "DELETE FROM premios_rodada WHERE rodada_id = ?",
            [$rodadaId]
        );

        // Busca todos os jogadores que participaram das partidas desta rodada
        $jogadores = $this->db->fetchAll("
            SELECT
                ep.jogador_id,
                j.nome,
                j.joga_recuado,
                SUM(ep.gols)          AS gols,
                SUM(ep.assistencias)  AS assists,
                SUM(ep.clean_sheet)   AS clean_sheets,
                SUM(COALESCE(ep.cartoes_amarelos, 0)) AS amarelos,
                SUM(COALESCE(ep.cartoes_azuis, 0))    AS azuis,
                SUM(COALESCE(ep.cartoes_vermelhos, 0)) AS vermelhos,
                SUM(CASE WHEN (ep.time_id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB)
                              OR (ep.time_id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA)
                         THEN 1 ELSE 0 END) AS vitorias,
                SUM(CASE WHEN cp.placar_timeA = cp.placar_timeB
                         THEN 1 ELSE 0 END) AS empates,
                SUM(CASE WHEN (ep.time_id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB)
                              OR (ep.time_id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA)
                         THEN 1 ELSE 0 END) AS derrotas,
                (SELECT COUNT(*) FROM campeonato_partidas gp
                 WHERE gp.rodada_id = ?
                   AND gp.status = 'finalizada'
                   AND (gp.goleiro_timeA_id = ep.jogador_id OR gp.goleiro_timeB_id = ep.jogador_id)
                ) AS is_goleiro
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id
               AND cp.rodada_id = ? AND cp.status = 'finalizada'
            JOIN jogadores j ON j.id = ep.jogador_id
            GROUP BY ep.jogador_id, j.nome, j.joga_recuado
        ", [$rodadaId, $rodadaId]);

        if (empty($jogadores)) return;

        // Calcula pontuaÃ§Ã£o de cada jogador
        $pontuados = [];
        foreach ($jogadores as $j) {
            $gols    = (int)$j['gols'];
            $assists = (int)$j['assists'];
            $cs      = (int)$j['clean_sheets'];
            $v       = (int)$j['vitorias'];
            $e       = (int)$j['empates'];
            $d       = (int)$j['derrotas'];
            $am      = (int)$j['amarelos'];
            $az      = (int)$j['azuis'];
            $verm    = (int)$j['vermelhos'];
            $isRec   = (int)$j['joga_recuado'] === 1;
            $isGol   = (int)$j['is_goleiro'] > 0;

            if ($isGol || $isRec) {
                $pts = Pontos::calcularJogadorRecuado($cs, $v, $e, $d, 0, $gols, $assists);
            } else {
                $pts = Pontos::calcularJogadorLinha($gols, $assists, 0, $v, $e, $d);
            }

            // Desconta cartões
            $pts += ($am * Pontos::PUNICAO_CARTAO_AMARELO_OVERALL);
            $pts += ($az * Pontos::PUNICAO_CARTAO_AZUL_OVERALL);
            $pts += ($verm * Pontos::PUNICAO_CARTAO_VERMELHO_OVERALL);

            $pontuados[] = [
                'jogador_id' => (int)$j['jogador_id'],
                'nome'       => $j['nome'],
                'pts'        => $pts,
                'gols'       => $gols,
                'assists'    => $assists,
                'cs'         => $cs,
                'is_goleiro' => $isGol,
                'is_recuado' => $isRec,
            ];
        }

        // Helper: insere prÃªmio para TODOS os empatados no topo (ou fundo)
        $insertTied = function (array $lista, string $tipo, string $campo, bool $asc = false) use ($rodadaId) {
            if (empty($lista)) return;
            $arr = array_values($lista);
            usort($arr, fn($a, $b) => $asc ? ($a[$campo] <=> $b[$campo]) : ($b[$campo] <=> $a[$campo]));
            $topVal = $arr[0][$campo];
            foreach ($arr as $p) {
                if ($p[$campo] != $topVal) break;
                $this->db->execute(
                    "INSERT INTO premios_rodada (rodada_id, jogador_id, tipo_premio, pontuacao) VALUES (?, ?, ?, ?)",
                    [$rodadaId, $p['jogador_id'], $tipo, $p[$campo]]
                );
            }
        };

        // â”€â”€ MVP da Rodada (maior pontuaÃ§Ã£o entre jogadores de LINHA) â”€â”€
        $linhaParaMvp = array_values(array_filter($pontuados, fn($p) => !$p['is_goleiro']));
        if (empty($linhaParaMvp)) {
            $linhaParaMvp = $pontuados; // fallback se sÃ³ houver goleiros
        }
        $insertTied($linhaParaMvp, 'mvp_rodada', 'pts');

        // â”€â”€ Artilheiro da Rodada (mais gols) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $artilheiros = array_values(array_filter($pontuados, fn($p) => $p['gols'] > 0));
        $insertTied($artilheiros, 'artilheiro_rodada', 'gols');

        // â”€â”€ GarÃ§om da Rodada (mais assists) â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $garcons = array_values(array_filter($pontuados, fn($p) => $p['assists'] > 0));
        $insertTied($garcons, 'garcom_rodada', 'assists');

        // â”€â”€ Melhor Goleiro da Rodada â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $goleiros = array_values(array_filter($pontuados, fn($p) => $p['is_goleiro']));
        $insertTied($goleiros, 'melhor_goleiro_rodada', 'pts');

        // â”€â”€ Melhor Zagueiro/Recuado da Rodada â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€â”€
        $recuados = array_values(array_filter($pontuados, fn($p) => $p['is_recuado'] && !$p['is_goleiro']));
        $insertTied($recuados, 'melhor_zagueiro_rodada', 'pts');

        // â”€â”€ PÃ© de Rato da Rodada (menor pontuaÃ§Ã£o entre jogadores de linha) â”€â”€
        $linha = array_values(array_filter($pontuados, fn($p) => !$p['is_goleiro'] && !$p['is_recuado']));
        if (count($linha) > 1) {
            $insertTied($linha, 'pe_de_rato_rodada', 'pts', true); // asc = menor pts
        }
    }

    /**
     * Carry-over automÃ¡tico: para tÃ©cnicos que escalaram na rodada anterior
     * mas NÃƒO escalaram nesta rodada, herda a escalaÃ§Ã£o anterior.
     * Inspirado no Cartola FC â€” se o tÃ©cnico nÃ£o mexer, mantÃ©m o time.
     */
    private function carryOverEscalacao(int $rodadaId): void
    {
        // Descobre o campeonato desta rodada
        $rodada = $this->db->fetchOne(
            "SELECT campeonato_id FROM rodadas WHERE id = ?",
            [$rodadaId]
        );
        if (!$rodada) return;
        $campId = (int)$rodada['campeonato_id'];

        // Busca a rodada finalizada anterior (do mesmo campeonato)
        $rodadaAnterior = $this->db->fetchOne("
            SELECT id FROM rodadas
            WHERE campeonato_id = ? AND id < ? AND status = 'finalizada'
            ORDER BY data DESC, id DESC LIMIT 1
        ", [$campId, $rodadaId]);

        if (!$rodadaAnterior) return; // primeira rodada, sem carry-over
        $rodadaAnteriorId = (int)$rodadaAnterior['id'];

        // Busca tÃ©cnicos que escalaram na rodada anterior
        $timesAnteriores = $this->db->fetchAll("
            SELECT usuario_id, id AS time_id, orcamento_gasto
            FROM cartolendas_times
            WHERE rodada_id = ? AND calculado = 1
        ", [$rodadaAnteriorId]);

        if (empty($timesAnteriores)) return;

        // Busca quem JÃ escalou nesta rodada
        $jaEscalaram = $this->db->fetchAll("
            SELECT usuario_id FROM cartolendas_times WHERE rodada_id = ?
        ", [$rodadaId]);
        $jaEscalaramIds = array_column($jaEscalaram, 'usuario_id');

        foreach ($timesAnteriores as $ta) {
            $userId = (int)$ta['usuario_id'];

            // Pula se jÃ¡ escalou nesta rodada
            if (in_array($userId, $jaEscalaramIds)) continue;

            // Cria time nesta rodada
            $this->db->execute("
                INSERT INTO cartolendas_times (usuario_id, rodada_id, nome_time, orcamento_gasto, calculado, created_at, updated_at)
                VALUES (?, ?, 'Meu Time', ?, 0, NOW(), NOW())
            ", [$userId, $rodadaId, $ta['orcamento_gasto']]);
            $newTimeId = (int)$this->db->lastInsertId();

            // Copia escalaÃ§Ã£o da rodada anterior
            $escalacaoAnt = $this->db->fetchAll("
                SELECT jogador_id, posicao, eh_reserva, preco_na_escalacao
                FROM cartolendas_escalacao
                WHERE cartolendas_time_id = ?
            ", [$ta['time_id']]);

            foreach ($escalacaoAnt as $esc) {
                $this->db->execute("
                    INSERT INTO cartolendas_escalacao (cartolendas_time_id, jogador_id, posicao, eh_reserva, preco_na_escalacao, pontos_obtidos, jogou, created_at)
                    VALUES (?, ?, ?, ?, ?, 0, 0, NOW())
                ", [$newTimeId, $esc['jogador_id'], $esc['posicao'], $esc['eh_reserva'], $esc['preco_na_escalacao']]);
            }

            // Copia capitÃ£o
            $capAnt = $this->db->fetchOne("
                SELECT jogador_id FROM cartolendas_capitao
                WHERE cartolendas_time_id = ? AND rodada_id = ?
            ", [$ta['time_id'], $rodadaAnteriorId]);

            if ($capAnt) {
                $this->db->execute("
                    INSERT INTO cartolendas_capitao (cartolendas_time_id, jogador_id, rodada_id)
                    VALUES (?, ?, ?)
                ", [$newTimeId, $capAnt['jogador_id'], $rodadaId]);
            }

            error_log("[Cartolendas] Carry-over: user {$userId} herdou escalaÃ§Ã£o da rodada {$rodadaAnteriorId} â†’ {$rodadaId} (time {$newTimeId})");
        }
    }

    /**
     * Calcula pontos Cartolendas para todos os times da rodada.
     * Chamado automaticamente ao finalizar rodada.
     */
    private function calcularPontosCartolendas(int $rodadaId): void
    {
        // Busca times Cartolendas que ainda nÃ£o foram calculados
        $times = $this->db->fetchAll("
            SELECT id, usuario_id
            FROM cartolendas_times
            WHERE rodada_id = ? AND calculado = 0
        ", [$rodadaId]);

        if (empty($times)) return;

        // Busca todas as partidas finalizadas desta rodada
        $partidas = $this->db->fetchAll("
            SELECT id, timeA_id, timeB_id, placar_timeA, placar_timeB,
                   goleiro_timeA_id, goleiro_timeB_id
            FROM campeonato_partidas
            WHERE rodada_id = ? AND status = 'finalizada'
        ", [$rodadaId]);

        if (empty($partidas)) return;

        // Monta mapa: jogador_id â†’ stats agregadas (gols, assistencias, resultado)
        $statsMap = [];

        // Identifica jogadores que REALMENTE participaram (tÃªm eventos ou sÃ£o goleiros)
        // Isso evita dar V/E/D a jogadores ausentes que estÃ£o no elenco
        $jogadoresComEvento = [];
        foreach ($partidas as $p) {
            $pid = (int)$p['id'];
            // Jogadores com gol ou assistÃªncia (eventos)
            $eventos = $this->db->fetchAll("
                SELECT DISTINCT jogador_id FROM campeonato_eventos_partida WHERE partida_id = ?
                UNION
                SELECT DISTINCT assist_por_jogador_id FROM campeonato_eventos_partida
                WHERE partida_id = ? AND assist_por_jogador_id IS NOT NULL
            ", [$pid, $pid]);
            foreach ($eventos as $ev) {
                $jogadoresComEvento[(int)$ev['jogador_id']] = true;
            }
            // Goleiros sempre participaram
            if ($p['goleiro_timeA_id']) $jogadoresComEvento[(int)$p['goleiro_timeA_id']] = true;
            if ($p['goleiro_timeB_id']) $jogadoresComEvento[(int)$p['goleiro_timeB_id']] = true;
        }

        foreach ($partidas as $p) {
            $partidaId = (int)$p['id'];
            $placarA   = (int)$p['placar_timeA'];
            $placarB   = (int)$p['placar_timeB'];
            $goleiroA  = $p['goleiro_timeA_id'] ? (int)$p['goleiro_timeA_id'] : null;
            $goleiroB  = $p['goleiro_timeB_id'] ? (int)$p['goleiro_timeB_id'] : null;

            // Resultado por time
            $resultadoA = $placarA > $placarB ? 'vitoria' : ($placarA === $placarB ? 'empate' : 'derrota');
            $resultadoB = $placarB > $placarA ? 'vitoria' : ($placarB === $placarA ? 'empate' : 'derrota');

            // Clean sheet: time nÃ£o sofreu gol
            $cleanSheetA = ($placarB === 0) ? 1 : 0;
            $cleanSheetB = ($placarA === 0) ? 1 : 0;

            // Busca stats individuais da partida
            $estatisticas = $this->db->fetchAll("
                SELECT ep.jogador_id, ep.time_id, ep.gols, ep.assistencias,
                       j.posicao, j.joga_recuado
                FROM campeonato_estatisticas_partida ep
                JOIN jogadores j ON j.id = ep.jogador_id
                WHERE ep.partida_id = ?
            ", [$partidaId]);

            foreach ($estatisticas as $ep) {
                $jid    = (int)$ep['jogador_id'];
                $timeId = (int)$ep['time_id'];
                $gols   = (int)$ep['gols'];
                $assists = (int)$ep['assistencias'];

                // Determina resultado e clean sheet baseado no time
                if ($timeId === (int)$p['timeA_id']) {
                    $resultado  = $resultadoA;
                    $cleanSheet = $cleanSheetA;
                    $ehGoleiro  = ($goleiroA === $jid);
                } else {
                    $resultado  = $resultadoB;
                    $cleanSheet = $cleanSheetB;
                    $ehGoleiro  = ($goleiroB === $jid);
                }

                // Determina tipo de jogador
                $posicao     = $ep['posicao'];
                $jogaRecuado = !empty($ep['joga_recuado']);

                // Jogador de linha com 0 gols/assists e sem eventos â†’ provavelmente ausente
                // NÃ£o recebe V/E/D (fica com 0 pts no Cartolendas)
                $temContribuicao = ($gols > 0 || $assists > 0 || $ehGoleiro || $jogaRecuado || isset($jogadoresComEvento[$jid]));

                // Calcula pontos usando Pontos.php
                $vitorias = $resultado === 'vitoria' ? 1 : 0;
                $empates  = $resultado === 'empate'  ? 1 : 0;
                $derrotas = $resultado === 'derrota' ? 1 : 0;

                if (!$temContribuicao) {
                    // Jogador sem contribuiÃ§Ã£o â†’ 0 pontos (provÃ¡vel ausente)
                    $pts = 0.0;
                } elseif ($posicao === 'goleiro' || $ehGoleiro) {
                    // Goleiro: CS valorizado + penalidade por gols sofridos
                    $golsSofridos = ($timeId === (int)$p['timeA_id']) ? $placarB : $placarA;
                    $pts = Pontos::cartolendas_goleiro($cleanSheet, $golsSofridos, $vitorias, $empates, $derrotas);
                } elseif ($jogaRecuado) {
                    // Zagueiro: CS + gols/assists super valorizados
                    $pts = Pontos::cartolendas_zagueiro($gols, $assists, $cleanSheet, $vitorias, $empates, $derrotas);
                } else {
                    // Linha: gols e assists sÃ£o o foco
                    $pts = Pontos::cartolendas_linha($gols, $assists, $vitorias, $empates, $derrotas);
                }

                // Acumula (jogador pode ter jogado mÃºltiplas partidas na rodada)
                if (!isset($statsMap[$jid])) {
                    $statsMap[$jid] = 0.0;
                }
                $statsMap[$jid] += $pts;
            }
        }

        // â”€â”€ Mapa de substituiÃ§Ãµes do check-in â”€â”€
        // Quando um jogador Ã© substituÃ­do na rodada (ex: Lani â†’ Luis),
        // campeonato_rodada_elencos guarda jogador_original_id = Lani, jogador_id = Luis
        // Isso permite que no Cartolendas, quem escalou Lani receba os pontos de Luis.
        $subsRows = $this->db->fetchAll("
            SELECT jogador_original_id, jogador_id
            FROM campeonato_rodada_elencos
            WHERE rodada_id = ? AND jogador_original_id IS NOT NULL
        ", [$rodadaId]);
        $subMap = []; // original_id â†’ substituto_id
        foreach ($subsRows as $sr) {
            $subMap[(int)$sr['jogador_original_id']] = (int)$sr['jogador_id'];
        }

        // Agora calcula para cada time Cartolendas
        foreach ($times as $time) {
            $timeId  = (int)$time['id'];
            $userId  = (int)$time['usuario_id'];

            // Busca escalaÃ§Ã£o (titulares + reservas)
            $escalacao = $this->db->fetchAll("
                SELECT jogador_id, eh_reserva
                FROM cartolendas_escalacao
                WHERE cartolendas_time_id = ?
            ", [$timeId]);

            // Busca capitÃ£o
            $capRow = $this->db->fetchOne("
                SELECT jogador_id FROM cartolendas_capitao
                WHERE cartolendas_time_id = ? AND rodada_id = ?
            ", [$timeId, $rodadaId]);
            $capitaoId = $capRow ? (int)$capRow['jogador_id'] : 0;

            // Separa titulares e reservas
            $titulares = [];
            $reservas  = [];
            foreach ($escalacao as $esc) {
                if ((int)$esc['eh_reserva']) {
                    $reservas[] = (int)$esc['jogador_id'];
                } else {
                    $titulares[] = (int)$esc['jogador_id'];
                }
            }

            // â”€â”€ Calcula pontos de cada titular (com mapa de substituiÃ§Ã£o) â”€â”€
            $titularPontos = []; // jid â†’ pts (jÃ¡ considerando substituiÃ§Ã£o do check-in)
            foreach ($titulares as $jid) {
                // Se o jogador escalado foi substituÃ­do no check-in, usa os pontos do substituto
                $lookupId = $subMap[$jid] ?? $jid;
                $pts = $statsMap[$lookupId] ?? 0.0;
                $titularPontos[$jid] = $pts;
            }

            // â”€â”€ Nova lÃ³gica de reserva â”€â”€
            // Reserva substitui o titular com MENOR pontuaÃ§Ã£o,
            // mas SOMENTE se o reserva pontuou mais que esse titular.
            $reservaUsado       = false;
            $reservaJogId       = !empty($reservas) ? $reservas[0] : null;
            $titularSubstituido = null;
            $ptsReserva         = 0.0;

            if ($reservaJogId) {
                $lookupReserva = $subMap[$reservaJogId] ?? $reservaJogId;
                $ptsReserva    = $statsMap[$lookupReserva] ?? 0.0;

                // Encontra o titular com a menor pontuaÃ§Ã£o
                $menorPts = null;
                $menorJid = null;
                foreach ($titularPontos as $jid => $pts) {
                    if ($menorPts === null || $pts < $menorPts) {
                        $menorPts = $pts;
                        $menorJid = $jid;
                    }
                }

                // Reserva entra se pontuou MAIS que o pior titular
                if ($menorJid !== null && $ptsReserva > $menorPts) {
                    $titularSubstituido = $menorJid;
                    $reservaUsado = true;

                    // Marca substituiÃ§Ã£o na escalaÃ§Ã£o
                    $this->db->execute("
                        UPDATE cartolendas_escalacao
                        SET jogou = 0, substituido_por_id = ?
                        WHERE cartolendas_time_id = ? AND jogador_id = ?
                    ", [$reservaJogId, $timeId, $menorJid]);

                    $this->db->execute("
                        UPDATE cartolendas_escalacao
                        SET jogou = 1
                        WHERE cartolendas_time_id = ? AND jogador_id = ?
                    ", [$timeId, $reservaJogId]);
                }
            }

            $totalPontos = 0.0;

            // Calcula pontos dos titulares
            foreach ($titulares as $jid) {
                $lookupId = $subMap[$jid] ?? $jid;
                $jogou    = isset($statsMap[$lookupId]);
                $pts      = $titularPontos[$jid];

                // Se titular foi substituÃ­do pela reserva â†’ 0 pts (reserva assume)
                if ($jid === $titularSubstituido) {
                    $pts   = 0.0;
                    $jogou = false;
                }

                // CapitÃ£o: pontos dobrados
                if ($jid === $capitaoId && $jogou) {
                    $pts *= 2;
                }

                // Atualiza pontos individuais
                $this->db->execute("
                    UPDATE cartolendas_escalacao
                    SET pontos_obtidos = ?, jogou = ?
                    WHERE cartolendas_time_id = ? AND jogador_id = ?
                ", [$pts, $jogou ? 1 : 0, $timeId, $jid]);

                $totalPontos += $pts;
            }

            // Calcula pontos da reserva
            if ($reservaJogId) {
                $ptsReservaFinal = $reservaUsado ? $ptsReserva : 0.0;

                $this->db->execute("
                    UPDATE cartolendas_escalacao
                    SET pontos_obtidos = ?, jogou = ?
                    WHERE cartolendas_time_id = ? AND jogador_id = ?
                ", [$ptsReservaFinal, $reservaUsado ? 1 : 0, $timeId, $reservaJogId]);

                $totalPontos += $ptsReservaFinal;
            }

            // Atualiza total do time
            $this->db->execute("
                UPDATE cartolendas_times
                SET total_pontos = ?, calculado = 1
                WHERE id = ?
            ", [$totalPontos, $timeId]);

            // Atualiza ranking global do usuÃ¡rio
            $this->db->execute("
                INSERT INTO cartolendas_ranking (usuario_id, pontos_total, rodadas_jogadas, melhor_rodada_pts)
                VALUES (?, ?, 1, ?)
                ON DUPLICATE KEY UPDATE
                    pontos_total    = pontos_total + VALUES(pontos_total),
                    rodadas_jogadas = rodadas_jogadas + 1,
                    melhor_rodada_pts = GREATEST(melhor_rodada_pts, VALUES(melhor_rodada_pts))
            ", [$userId, $totalPontos, $totalPontos]);

            // Atualiza divisÃ£o baseada em pontos
            $rankRow = $this->db->fetchOne("
                SELECT pontos_total, lendas_coins FROM cartolendas_ranking WHERE usuario_id = ?
            ", [$userId]);
            if ($rankRow) {
                $pontosTotal = (float)$rankRow['pontos_total'];
                $divisao = 'Bronze';
                if ($pontosTotal >= 1500) $divisao = 'Lenda';
                elseif ($pontosTotal >= 800) $divisao = 'Ouro';
                elseif ($pontosTotal >= 300) $divisao = 'Prata';

                $this->db->execute("
                    UPDATE cartolendas_ranking SET divisao = ? WHERE usuario_id = ?
                ", [$divisao, $userId]);

                // Salva snapshot do saldo LC no time para tracking de evoluÃ§Ã£o
                $saldoLC = (float)($rankRow['lendas_coins'] ?? 100.0);
                $this->db->execute("
                    UPDATE cartolendas_times SET saldo_lc_apos = ? WHERE id = ?
                ", [$saldoLC, $timeId]);
            }

            // â”€â”€ PATRIMÃ”NIO: soma dos preÃ§os atuais dos jogadores escalados â”€â”€
            // Busca preÃ§os atualizados (apÃ³s atualizarPrecosCartolendas rodar)
            // Como esta funÃ§Ã£o roda ANTES de atualizarPrecos, usamos um callback
            // que serÃ¡ chamado depois. Por ora, salvamos o timeId para calcular depois.
            // O patrimÃ´nio serÃ¡ calculado no recalcularCartolendas e no finalizar.
        }
    }

    /**
     * Atualiza preÃ§os dos jogadores apÃ³s finalizar rodada.
     * FÃ³rmula: variaÃ§Ã£o = (pontos_rodada - mÃ©dia_geral) Ã— 0.5
     * Limites: variaÃ§Ã£o Â±3.00 por rodada, preÃ§o entre 5.00 e 25.00
     * Jogador que nÃ£o jogou: -0.50
     */
    private function atualizarPrecosCartolendas(int $rodadaId): void
    {
        // Busca o campeonato desta rodada
        $rodadaInfo = $this->db->fetchOne("SELECT campeonato_id FROM rodadas WHERE id = ?", [$rodadaId]);
        if (!$rodadaInfo) return;
        $campeonatoId = (int)$rodadaInfo['campeonato_id'];

        // Busca jogadores que REALMENTE participaram:
        // 1. TÃªm eventos (gol, assistÃªncia) OU
        // 2. SÃ£o goleiros designados OU
        // 3. SÃ£o recuados com stats OU
        // 4. TÃªm gols ou assistÃªncias nas stats
        // Isso evita dar valorizaÃ§Ã£o a jogadores ausentes
        $jogadoresComEvento = $this->db->fetchAll("
            SELECT DISTINCT ev.jogador_id
            FROM campeonato_eventos_partida ev
            JOIN campeonato_partidas cp ON cp.id = ev.partida_id
            WHERE cp.rodada_id = ? AND cp.status = 'finalizada'
            UNION
            SELECT DISTINCT ev.assist_por_jogador_id
            FROM campeonato_eventos_partida ev
            JOIN campeonato_partidas cp ON cp.id = ev.partida_id
            WHERE cp.rodada_id = ? AND cp.status = 'finalizada' AND ev.assist_por_jogador_id IS NOT NULL
            UNION
            SELECT goleiro_timeA_id FROM campeonato_partidas WHERE rodada_id = ? AND status = 'finalizada' AND goleiro_timeA_id IS NOT NULL
            UNION
            SELECT goleiro_timeB_id FROM campeonato_partidas WHERE rodada_id = ? AND status = 'finalizada' AND goleiro_timeB_id IS NOT NULL
        ", [$rodadaId, $rodadaId, $rodadaId, $rodadaId]);

        // TambÃ©m inclui TODOS os jogadores que tÃªm estatÃ­sticas nas partidas
        // (inclui jogadores de linha que jogaram mas nÃ£o fizeram gol/assist)
        $jogadoresComStats = $this->db->fetchAll("
            SELECT DISTINCT ep.jogador_id
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id
            WHERE cp.rodada_id = ? AND cp.status = 'finalizada'
        ", [$rodadaId]);

        $jogadoresQueJogaram = [];
        foreach ($jogadoresComEvento as $jr) {
            $jogadoresQueJogaram[(int)$jr['jogador_id']] = true;
        }
        foreach ($jogadoresComStats as $jr) {
            $jogadoresQueJogaram[(int)$jr['jogador_id']] = true;
        }

        if (empty($jogadoresQueJogaram)) return;

        // Calcula pontos REAIS de cada jogador nesta rodada baseado na performance em partidas
        // (NÃƒO usa cartolendas_escalacao â€” isso daria pontos de substitutos ao jogador original)
        $partidas = $this->db->fetchAll("
            SELECT id, timeA_id, timeB_id, placar_timeA, placar_timeB,
                   goleiro_timeA_id, goleiro_timeB_id
            FROM campeonato_partidas
            WHERE rodada_id = ? AND status = 'finalizada'
        ", [$rodadaId]);

        $pontosReais = []; // jogador_id => pontos reais da rodada
        foreach ($partidas as $p) {
            $partidaId = (int)$p['id'];
            $placarA   = (int)$p['placar_timeA'];
            $placarB   = (int)$p['placar_timeB'];
            $goleiroA  = $p['goleiro_timeA_id'] ? (int)$p['goleiro_timeA_id'] : null;
            $goleiroB  = $p['goleiro_timeB_id'] ? (int)$p['goleiro_timeB_id'] : null;

            $resultadoA = $placarA > $placarB ? 'vitoria' : ($placarA === $placarB ? 'empate' : 'derrota');
            $resultadoB = $placarB > $placarA ? 'vitoria' : ($placarB === $placarA ? 'empate' : 'derrota');
            $cleanSheetA = ($placarB === 0) ? 1 : 0;
            $cleanSheetB = ($placarA === 0) ? 1 : 0;

            $estatisticas = $this->db->fetchAll("
                SELECT ep.jogador_id, ep.time_id, ep.gols, ep.assistencias,
                       COALESCE(ep.gols_contra, 0) AS gols_contra,
                       j.joga_recuado
                FROM campeonato_estatisticas_partida ep
                JOIN jogadores j ON j.id = ep.jogador_id
                WHERE ep.partida_id = ?
            ", [$partidaId]);

            foreach ($estatisticas as $ep) {
                $jid = (int)$ep['jogador_id'];

                // SÃ³ calcula pontos para quem REALMENTE jogou
                if (!isset($jogadoresQueJogaram[$jid])) continue;

                $timeId = (int)$ep['time_id'];
                $gols   = (int)$ep['gols'];
                $assists = (int)$ep['assistencias'];
                $gc     = (int)$ep['gols_contra'];

                if ($timeId === (int)$p['timeA_id']) {
                    $resultado  = $resultadoA;
                    $cleanSheet = $cleanSheetA;
                    $ehGoleiro  = ($goleiroA === $jid);
                } else {
                    $resultado  = $resultadoB;
                    $cleanSheet = $cleanSheetB;
                    $ehGoleiro  = ($goleiroB === $jid);
                }

                $jogaRecuado = !empty($ep['joga_recuado']);
                $vitorias = $resultado === 'vitoria' ? 1 : 0;
                $empates  = $resultado === 'empate'  ? 1 : 0;
                $derrotas = $resultado === 'derrota' ? 1 : 0;

                if ($ehGoleiro) {
                    $golsSofridos = ($timeId === (int)$p['timeA_id']) ? $placarB : $placarA;
                    $pts = Pontos::cartolendas_goleiro($cleanSheet, $golsSofridos, $vitorias, $empates, $derrotas);
                } elseif ($jogaRecuado) {
                    $pts = Pontos::cartolendas_zagueiro($gols, $assists, $cleanSheet, $vitorias, $empates, $derrotas, $gc);
                } else {
                    $pts = Pontos::cartolendas_linha($gols, $assists, $vitorias, $empates, $derrotas, $gc);
                }

                if (!isset($pontosReais[$jid])) {
                    $pontosReais[$jid] = 0.0;
                }
                $pontosReais[$jid] += $pts;
            }
        }

        if (empty($pontosReais)) return;

        // Calcula mÃ©dia geral da rodada (baseada nos pontos REAIS dos jogadores que jogaram)
        $somaTotal = 0.0;
        $countTotal = 0;
        foreach ($pontosReais as $jid => $pts) {
            $somaTotal += $pts;
            $countTotal++;
        }

        $mediaGeral = $countTotal > 0 ? $somaTotal / $countTotal : 0.0;

        // Busca rodada anterior DO MESMO CAMPEONATO para pegar preÃ§o base
        $rodadaAnterior = $this->db->fetchOne("
            SELECT id FROM rodadas
            WHERE id < ? AND campeonato_id = ? AND status = 'finalizada'
            ORDER BY id DESC LIMIT 1
        ", [$rodadaId, $campeonatoId]);
        $rodadaAnteriorId = $rodadaAnterior ? (int)$rodadaAnterior['id'] : null;

        // Busca jogadores inscritos no campeonato, os que jogaram esta rodada, e os que tinham preco na rodada anterior
        $jids = [];
        $inscritos = $this->db->fetchAll("
            SELECT DISTINCT ce.jogador_id AS id
            FROM campeonato_elencos ce
            WHERE ce.campeonato_id = ?
        ", [$campeonatoId]);
        foreach ($inscritos as $j) $jids[(int)$j['id']] = true;

        if ($rodadaAnteriorId) {
            $prev = $this->db->fetchAll("SELECT jogador_id FROM cartolendas_precos WHERE rodada_id = ?", [$rodadaAnteriorId]);
            foreach ($prev as $p) $jids[(int)$p['jogador_id']] = true;
        }

        foreach ($pontosReais as $jid => $pts) {
            $jids[(int)$jid] = true;
        }

        $todosJogadores = [];
        foreach ($jids as $jid => $v) {
            $todosJogadores[] = ['id' => $jid];
        }

        foreach ($todosJogadores as $jog) {
            $jid = (int)$jog['id'];

            // PreÃ§o anterior (da rodada anterior, ou 10.00 se primeira rodada)
            $precoAnterior = 10.00;
            if ($rodadaAnteriorId) {
                $precoRow = $this->db->fetchOne("
                    SELECT preco FROM cartolendas_precos
                    WHERE jogador_id = ? AND rodada_id = ?
                ", [$jid, $rodadaAnteriorId]);
                if ($precoRow) {
                    $precoAnterior = (float)$precoRow['preco'];
                }
            }

            // Calcula variaÃ§Ã£o â€” baseada na performance REAL do jogador
            // Fator 0.3 (era 0.5) porque pontos Cartolendas sÃ£o maiores
            if (isset($pontosReais[$jid])) {
                // Expectativa Cartola: Preco / 2.5
                $expectativa = $precoAnterior / 2.5;
                $variacao = ($pontosReais[$jid] - $expectativa) * 0.3;
            } else {
                // Nao jogou = variacao zero
                $variacao = 0.00;
            }

            // Limita variaÃ§Ã£o: mÃ¡ximo Â±5.00 por rodada (era Â±3.00)
            $variacao = max(-5.00, min(5.00, $variacao));

            // Calcula novo preÃ§o com limites: 3.00 a 35.00 (era 5.00 a 25.00)
            $novoPreco = $precoAnterior + $variacao;
            $novoPreco = max(3.00, min(35.00, $novoPreco));

            // VariaÃ§Ã£o real (pode ser diferente da calculada por causa dos limites)
            $variacaoReal = round($novoPreco - $precoAnterior, 2);

            // Calcula mÃ©dia de pontos (mÃ©dia ponderada com histÃ³rico)
            $mediaRow = $this->db->fetchOne("
                SELECT AVG(pontos_rodada) AS media
                FROM cartolendas_precos
                WHERE jogador_id = ? AND pontos_rodada IS NOT NULL
            ", [$jid]);
            $mediaHistorica = $mediaRow && $mediaRow['media'] !== null ? (float)$mediaRow['media'] : 0.0;
            // SÃ³ atribui pontos se o jogador realmente jogou
            $pontosRodadaAtual = isset($pontosReais[$jid]) ? $pontosReais[$jid] : 0.0;
            // MÃ©dia simples: (histÃ³rica + atual) / 2, ou sÃ³ atual se nÃ£o tem histÃ³rico
            $mediaPontos = $mediaHistorica > 0
                ? round(($mediaHistorica + $pontosRodadaAtual) / 2, 2)
                : round($pontosRodadaAtual, 2);

            // Upsert preÃ§o para esta rodada
            $this->db->execute("
                INSERT INTO cartolendas_precos (jogador_id, rodada_id, preco, variacao, pontos_rodada, media_pontos)
                VALUES (?, ?, ?, ?, ?, ?)
                ON DUPLICATE KEY UPDATE
                    preco = VALUES(preco),
                    variacao = VALUES(variacao),
                    pontos_rodada = VALUES(pontos_rodada),
                    media_pontos = VALUES(media_pontos)
            ", [$jid, $rodadaId, round($novoPreco, 2), $variacaoReal, $pontosRodadaAtual, $mediaPontos]);

            // Registra histÃ³rico de preÃ§os
            $this->db->execute("
                INSERT INTO cartolendas_historico_precos (jogador_id, rodada_id, preco_antes, preco_depois, variacao)
                VALUES (?, ?, ?, ?, ?)
            ", [$jid, $rodadaId, $precoAnterior, round($novoPreco, 2), $variacaoReal]);
        }
    }

    // =========================================================
    // RECALCULAR CARTOLENDAS â€” recalcula pontos e preÃ§os
    // para TODAS as rodadas finalizadas (corrige dados antigos)
    // =========================================================
    public function recalcularCartolendas(): array
    {
        $log = [];

        // 1. Busca todas as rodadas finalizadas em ordem
        $rodadas = $this->db->fetchAll("
            SELECT id, data, campeonato_id FROM rodadas
            WHERE status = 'finalizada'
            ORDER BY id ASC
        ");

        if (empty($rodadas)) {
            return ['message' => 'Nenhuma rodada finalizada encontrada.'];
        }

        $log[] = count($rodadas) . ' rodadas finalizadas encontradas.';

        // 2. Reset: marca todos os cartolendas_times como nÃ£o calculados
        $this->db->execute("UPDATE cartolendas_times SET calculado = 0, total_pontos = 0");
        $log[] = 'Reset: calculado = 0 em todos os cartolendas_times.';

        // 3. Reset: zera ranking global para recalcular do zero
        // IMPORTANTE: lendas_coins volta para 100.00 (valor inicial) para acumular deltas do zero
        $this->db->execute("UPDATE cartolendas_ranking SET pontos_total = 0, rodadas_jogadas = 0, melhor_rodada_pts = 0, lendas_coins = 100.00, patrimonio = 0, patrimonio_anterior = 0");
        $log[] = 'Reset: ranking zerado para recalcular (incluindo lendas_coins â†’ 100).';

        // 4. Reset: apaga todos os preÃ§os e histÃ³rico para recalcular na ordem correta
        $this->db->execute("DELETE FROM cartolendas_precos");
        $this->db->execute("DELETE FROM cartolendas_historico_precos");
        $log[] = 'Reset: preÃ§os e histÃ³rico de preÃ§os apagados.';

        // 5. Reset: limpa pontos e flags de escalaÃ§Ã£o
        $this->db->execute("UPDATE cartolendas_escalacao SET pontos_obtidos = 0, jogou = 0, substituido_por_id = NULL");
        $log[] = 'Reset: escalaÃ§Ãµes zeradas.';

        // 6. Recalcula cada rodada na ordem
        foreach ($rodadas as $rod) {
            $rodId = (int)$rod['id'];
            $dataRod = $rod['data'] ?? '?';

            $this->calcularPontosCartolendas($rodId);
            $this->atualizarPrecosCartolendas($rodId);

            // 6b. Calcula patrimÃ´nio de cada time nesta rodada
            $this->calcularPatrimonioRodada($rodId);

            $log[] = "Rodada {$dataRod} (id={$rodId}): recalculada.";
        }

        // 7. Recalcula divisÃµes
        $rankings = $this->db->fetchAll("SELECT usuario_id, pontos_total FROM cartolendas_ranking");
        foreach ($rankings as $r) {
            $pts = (float)$r['pontos_total'];
            $divisao = 'Bronze';
            if ($pts >= 500) $divisao = 'Lenda';
            elseif ($pts >= 250) $divisao = 'Ouro';
            elseif ($pts >= 100) $divisao = 'Prata';
            $this->db->execute("UPDATE cartolendas_ranking SET divisao = ? WHERE usuario_id = ?", [$divisao, (int)$r['usuario_id']]);
        }
        $log[] = 'DivisÃµes recalculadas.';

        return ['success' => true, 'log' => $log];
    }

    // =========================================================
    // PATRIMÃ”NIO â€” Calcula o valor total do time de cada tÃ©cnico
    // baseado nos preÃ§os atualizados dos jogadores escalados
    // =========================================================
    private function calcularPatrimonioRodada(int $rodadaId): void
    {
        // Busca todos os times desta rodada que foram calculados
        $times = $this->db->fetchAll("
            SELECT id, usuario_id, orcamento_gasto FROM cartolendas_times
            WHERE rodada_id = ? AND calculado = 1
        ", [$rodadaId]);

        foreach ($times as $time) {
            $timeId = (int)$time['id'];
            $userId = (int)$time['usuario_id'];

            // Busca preÃ§os atuais (pÃ³s-rodada) E preÃ§o na escalaÃ§Ã£o (prÃ©-rodada) dos jogadores
            $escalacao = $this->db->fetchAll("
                SELECT e.jogador_id,
                       COALESCE(p.preco, 10.00) AS preco_atual,
                       COALESCE(e.preco_na_escalacao, 10.00) AS preco_compra
                FROM cartolendas_escalacao e
                LEFT JOIN cartolendas_precos p ON p.jogador_id = e.jogador_id AND p.rodada_id = ?
                WHERE e.cartolendas_time_id = ?
            ", [$rodadaId, $timeId]);

            $patrimonio = 0.0;
            $valorAntes = 0.0; // quanto os jogadores valiam na escalaÃ§Ã£o
            $valorDepois = 0.0; // quanto valem agora

            foreach ($escalacao as $esc) {
                $precoAtual  = (float)$esc['preco_atual'];
                $precoCompra = (float)$esc['preco_compra'];

                $patrimonio  += $precoAtual;
                $valorAntes  += $precoCompra;
                $valorDepois += $precoAtual;

                // Salva preco_apos_rodada em cada escalaÃ§Ã£o (para histÃ³rico)
                $this->db->execute("
                    UPDATE cartolendas_escalacao
                    SET preco_apos_rodada = ?
                    WHERE cartolendas_time_id = ? AND jogador_id = ?
                ", [$precoAtual, $timeId, (int)$esc['jogador_id']]);
            }

            // â”€â”€ Reajuste da verba (lendas_coins) â”€â”€
            // Se seus jogadores valorizaram, sua verba sobe.
            // Se desvalorizaram, cai. Estilo Cartola FC.
            //
            // FÃ³rmula: lendas_coins += (valor_depois - valor_antes)
            // Ex: comprou por 95, jogadores agora valem 103 â†’ +8 LC de verba
            $deltaValorizacao = round($valorDepois - $valorAntes, 2);

            if ($deltaValorizacao != 0) {
                $this->db->execute("
                    UPDATE cartolendas_ranking
                    SET lendas_coins = GREATEST(50.00, lendas_coins + ?),
                        patrimonio_anterior = patrimonio
                    WHERE usuario_id = ?
                ", [$deltaValorizacao, $userId]);

                error_log("[Cartolendas] Reajuste verba user {$userId}: antes={$valorAntes} depois={$valorDepois} delta={$deltaValorizacao}");
            }

            // Salva patrimÃ´nio no time
            $this->db->execute("
                UPDATE cartolendas_times SET patrimonio_apos = ? WHERE id = ?
            ", [round($patrimonio, 2), $timeId]);

            // Atualiza patrimÃ´nio no ranking global
            $this->db->execute("
                UPDATE cartolendas_ranking SET patrimonio = ? WHERE usuario_id = ?
            ", [round($patrimonio, 2), $userId]);
        }
    }

    // =========================================================
    // JOGADORES DA RODADA
    // GET /rodadas/:id/jogadores
    // =========================================================
    public function jogadores(int $id): void
    {
        $this->getRodadaOr404($id);

        $jogadores = $this->db->fetchAll("
            SELECT j.id, j.nome, j.nivel, j.foto_url, j.posicao, j.joga_recuado,
                   j.nota_ultima_rodada,
                   COALESCE(rj.is_craque, 0) AS is_craque,
                   COALESCE(rj.is_pe_de_rato, 0) AS is_pe_de_rato,
                   rj.overall_snapshot
            FROM rodada_jogadores rj
            JOIN jogadores j ON j.id = rj.jogador_id
            WHERE rj.rodada_id = ?
            ORDER BY j.nome ASC
        ", [$id]);

        http_response_code(200);
        echo json_encode($jogadores, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    // =========================================================
    // SYNC JOGADORES
    // POST /rodadas/:id/sync-jogadores   body: { nomes: [] }
    // Encontra ou cria jogadores, vincula Ã  rodada
    // =========================================================
    public function syncJogadores(int $id): void
    {
        $this->getRodadaOr404($id);
        $input = $this->json();

        $jogadorIds = $input['jogador_ids'] ?? [];
        $jogadoresInput = $input['jogadores'] ?? [];
        $nomes = $input['nomes'] ?? [];

        if (empty($jogadorIds) && empty($jogadoresInput) && empty($nomes)) {
            throw new HttpError('Parâmetro jogador_ids[], jogadores[] ou nomes[] é obrigatório.', 400);
        }

        // Limpa vínculos anteriores desta rodada
        $this->db->execute("DELETE FROM rodada_jogadores WHERE rodada_id = ?", [$id]);

        $jogadoresVinculados = [];
        $idsProcessados = [];
        $naoEncontrados = [];
        $ambiguos = [];

        // Modo A: Objetos de jogadores estruturados com ID permanente
        if (!empty($jogadoresInput)) {
            foreach ($jogadoresInput as $ji) {
                $jId = (int)($ji['id'] ?? 0);
                if (!$jId || in_array($jId, $idsProcessados)) continue;
                $idsProcessados[] = $jId;

                $jRow = $this->db->fetchOne(
                    "SELECT id, nome, nivel, foto_url, posicao, joga_recuado, nota_ultima_rodada
                     FROM jogadores WHERE id = ?",
                    [$jId]
                );
                if ($jRow) {
                    $isCraque = !empty($ji['is_craque']) ? 1 : 0;
                    $isPeDeRato = !empty($ji['is_pe_de_rato']) ? 1 : 0;
                    $ovrSnap = isset($ji['overall']) ? (int)$ji['overall'] : (isset($ji['overall_snapshot']) ? (int)$ji['overall_snapshot'] : ($jRow['nivel'] ? (int)$jRow['nivel'] : null));

                    $this->db->execute(
                        "INSERT IGNORE INTO rodada_jogadores (rodada_id, jogador_id, is_craque, is_pe_de_rato, overall_snapshot) VALUES (?, ?, ?, ?, ?)",
                        [$id, $jId, $isCraque, $isPeDeRato, $ovrSnap]
                    );

                    $jRow['is_craque'] = $isCraque;
                    $jRow['is_pe_de_rato'] = $isPeDeRato;
                    $jRow['overall_snapshot'] = $ovrSnap;
                    $jogadoresVinculados[] = $jRow;
                }
            }
        } elseif (!empty($jogadorIds)) {
            // Modo B: Lista de IDs permanentes
            foreach ($jogadorIds as $jId) {
                $jId = (int)$jId;
                if (!$jId || in_array($jId, $idsProcessados)) continue;
                $idsProcessados[] = $jId;

                $jRow = $this->db->fetchOne(
                    "SELECT id, nome, nivel, foto_url, posicao, joga_recuado, nota_ultima_rodada
                     FROM jogadores WHERE id = ?",
                    [$jId]
                );
                if ($jRow) {
                    $ovrSnap = $jRow['nivel'] ? (int)$jRow['nivel'] : null;
                    $this->db->execute(
                        "INSERT IGNORE INTO rodada_jogadores (rodada_id, jogador_id, is_craque, is_pe_de_rato, overall_snapshot) VALUES (?, ?, 0, 0, ?)",
                        [$id, $jId, $ovrSnap]
                    );
                    $jRow['is_craque'] = 0;
                    $jRow['is_pe_de_rato'] = 0;
                    $jRow['overall_snapshot'] = $ovrSnap;
                    $jogadoresVinculados[] = $jRow;
                }
            }
        } elseif (!empty($nomes)) {
            // Modo C: Resolução inteligente de nomes sem criar duplicatas silenciosas
            $allJogadores = $this->db->fetchAll(
                "SELECT id, nome, nivel, foto_url, posicao, joga_recuado, nota_ultima_rodada FROM jogadores"
            );

            $normalizar = function($str) {
                $str = mb_strtolower(trim($str), 'UTF-8');
                $str = preg_replace('/[áàâãä]/u', 'a', $str);
                $str = preg_replace('/[éèêë]/u', 'e', $str);
                $str = preg_replace('/[íìîï]/u', 'i', $str);
                $str = preg_replace('/[óòôõö]/u', 'o', $str);
                $str = preg_replace('/[úùûü]/u', 'u', $str);
                $str = preg_replace('/[ç]/u', 'c', $str);
                $str = preg_replace('/[^a-z0-9 ]/u', '', $str);
                return trim(preg_replace('/\s+/', ' ', $str));
            };

            foreach ($nomes as $nomeRaw) {
                $nomeLimpo = trim($nomeRaw);
                if (!$nomeLimpo) continue;
                $nomeNorm = $normalizar($nomeLimpo);
                if (!$nomeNorm) continue;

                $matches = [];
                foreach ($allJogadores as $aj) {
                    $ajNorm = $normalizar($aj['nome']);
                    if ($ajNorm === $nomeNorm) {
                        $matches = [$aj];
                        break;
                    }
                    if (strpos($ajNorm, $nomeNorm) !== false || strpos($nomeNorm, $ajNorm) !== false) {
                        $matches[] = $aj;
                    }
                }

                if (count($matches) === 1) {
                    $matchedJogador = $matches[0];
                    if (!in_array($matchedJogador['id'], $idsProcessados)) {
                        $idsProcessados[] = $matchedJogador['id'];
                        $ovrSnap = $matchedJogador['nivel'] ? (int)$matchedJogador['nivel'] : null;

                        $this->db->execute(
                            "INSERT IGNORE INTO rodada_jogadores (rodada_id, jogador_id, is_craque, is_pe_de_rato, overall_snapshot) VALUES (?, ?, 0, 0, ?)",
                            [$id, $matchedJogador['id'], $ovrSnap]
                        );

                        $matchedJogador['is_craque'] = 0;
                        $matchedJogador['is_pe_de_rato'] = 0;
                        $matchedJogador['overall_snapshot'] = $ovrSnap;
                        $jogadoresVinculados[] = $matchedJogador;
                    }
                } elseif (count($matches) > 1) {
                    $ambiguos[] = [
                        'entrada' => $nomeLimpo,
                        'candidatos' => $matches,
                    ];
                } else {
                    $naoEncontrados[] = $nomeLimpo;
                }
            }
        }

        http_response_code(200);
        echo json_encode([
            'jogadores'       => $jogadoresVinculados,
            'vinculados'      => count($jogadoresVinculados),
            'nao_encontrados' => $naoEncontrados,
            'ambiguos'        => $ambiguos,
            'novos'           => 0,
            'existentes'      => count($jogadoresVinculados),
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    // =========================================================
    // UPDATE BATCH DE JOGADORES (notas/recuado)
    // PUT /jogadores/batch   body: { jogadores: [{id, nivel, nota_ultima_rodada, joga_recuado}] }
    // =========================================================
    public function updateJogadoresBatch(): void
    {
        $input = $this->json();
        $jogadores = $input['jogadores'] ?? [];

        if (empty($jogadores)) throw new HttpError('jogadores[] Ã© obrigatÃ³rio.', 400);

        foreach ($jogadores as $j) {
            if (empty($j['id'])) continue;

            $fields = []; $params = [];
            if (isset($j['nivel']))              { $fields[] = 'nivel = ?';              $params[] = (int)$j['nivel']; }
            if (isset($j['nota_ultima_rodada'])) { $fields[] = 'nota_ultima_rodada = ?'; $params[] = (int)$j['nota_ultima_rodada']; }
            if (isset($j['joga_recuado']))       { $fields[] = 'joga_recuado = ?';       $params[] = $j['joga_recuado'] ? 1 : 0; }

            if (!empty($fields)) {
                $params[] = (int)$j['id'];
                $this->db->execute(
                    "UPDATE jogadores SET " . implode(', ', $fields) . " WHERE id = ?",
                    $params
                );
            }
        }

        http_response_code(200);
        echo json_encode(['success' => true]);
    }

    // =========================================================
    // GET TIMES DA RODADA
    // GET /rodadas/:id/times
    // Retorna jogadores com numero_time e nome_time
    // =========================================================
    public function getTimes(int $id): void
    {
        $this->getRodadaOr404($id);

        $jogadores = $this->db->fetchAll("
            SELECT j.id, j.nome, j.nivel, j.posicao, j.foto_url, j.joga_recuado,
                   rt.numero_time, rt.nome_time,
                   COALESCE(rt.is_craque, 0) AS is_craque,
                   COALESCE(rt.is_pe_de_rato, 0) AS is_pe_de_rato,
                   rt.overall_snapshot
            FROM rodada_times rt
            JOIN jogadores j ON j.id = rt.jogador_id
            WHERE rt.rodada_id = ?
            ORDER BY rt.numero_time ASC, j.nome ASC
        ", [$id]);

        http_response_code(200);
        echo json_encode($jogadores, JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    // =========================================================
    // SALVAR TIMES DA RODADA (sorteio/manual)
    // POST /rodadas/:id/times
    // body: { times: [{ nome: string, jogadores: [{id}] }] }
    // =========================================================
    public function saveTimes(int $id): void
    {
        $this->getRodadaOr404($id);
        $input = $this->json();
        $times = $input['times'] ?? [];

        if (empty($times)) throw new HttpError('times[] é obrigatório.', 400);

        // Limpa times anteriores da rodada
        $this->db->execute("DELETE FROM rodada_times WHERE rodada_id = ?", [$id]);

        $alocados = [];

        foreach ($times as $idx => $time) {
            $numeroTime = $idx + 1;
            $nomeTime   = $time['nome'] ?? "Time {$numeroTime}";

            foreach ($time['jogadores'] ?? [] as $j) {
                $jogadorId = (int)($j['id'] ?? 0);
                // Previne estritamente alocação duplicada na mesma rodada
                if (!$jogadorId || in_array($jogadorId, $alocados)) continue;
                $alocados[] = $jogadorId;

                $isCraque = !empty($j['is_craque']) ? 1 : 0;
                $isPeDeRato = !empty($j['is_pe_de_rato']) ? 1 : 0;
                $overallSnapshot = isset($j['overall']) ? (int)$j['overall'] : (isset($j['overall_snapshot']) ? (int)$j['overall_snapshot'] : (isset($j['nivel']) ? (int)$j['nivel'] : null));

                $this->db->execute(
                    "INSERT INTO rodada_times (rodada_id, jogador_id, numero_time, nome_time, is_craque, is_pe_de_rato, overall_snapshot) VALUES (?, ?, ?, ?, ?, ?, ?)",
                    [$id, $jogadorId, $numeroTime, $nomeTime, $isCraque, $isPeDeRato, $overallSnapshot]
                );

                // Sincroniza marcações na tabela rodada_jogadores também
                $this->db->execute(
                    "INSERT INTO rodada_jogadores (rodada_id, jogador_id, is_craque, is_pe_de_rato, overall_snapshot) 
                     VALUES (?, ?, ?, ?, ?)
                     ON DUPLICATE KEY UPDATE is_craque = VALUES(is_craque), is_pe_de_rato = VALUES(is_pe_de_rato), overall_snapshot = VALUES(overall_snapshot)",
                    [$id, $jogadorId, $isCraque, $isPeDeRato, $overallSnapshot]
                );
            }
        }

        http_response_code(201);
        echo json_encode([
            'success'         => true,
            'message'         => 'Times e marcações salvos com sucesso!',
            'total_jogadores' => count($alocados)
        ], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
    }

    // =========================================================
    // CRIAR PARTIDA VAZIA
    // POST /rodadas/:id/partidas
    // O front cria a partida vazia e depois atualiza via PUT /partidas/:id/finalizar
    // =========================================================
    /**
     * Resolve o ID de um time no banco (tabela times) para evitar erros de Foreign Key.
     */
    private function resolveTimeId(int $rodadaId, ?int $timeNumOrId): ?int
    {
        if (!$timeNumOrId) return null;

        // 1. Tenta buscar o nome_time em rodada_times pelo numero_time
        $rt = $this->db->fetchOne(
            "SELECT nome_time FROM rodada_times WHERE rodada_id = ? AND numero_time = ? LIMIT 1",
            [$rodadaId, $timeNumOrId]
        );
        if ($rt && !empty($rt['nome_time'])) {
            $tByName = $this->db->fetchOne("SELECT id FROM times WHERE nome = ? LIMIT 1", [$rt['nome_time']]);
            if ($tByName) {
                return (int)$tByName['id'];
            }
        }

        // 2. Se o próprio ID já existe na tabela times
        $check = $this->db->fetchOne("SELECT id FROM times WHERE id = ?", [$timeNumOrId]);
        if ($check) {
            return (int)$check['id'];
        }

        // 3. Fallback seguro: primeiro time existente para não quebrar FK NOT NULL
        $fallback = $this->db->fetchOne("SELECT id FROM times LIMIT 1");
        return $fallback ? (int)$fallback['id'] : null;
    }

    // =========================================================
    // CRIAR PARTIDA VAZIA
    // POST /rodadas/:id/partidas
    // O front cria a partida vazia e depois atualiza via PUT /partidas/:id/finalizar
    // =========================================================
    public function createPartida(int $id): void
    {
        $rodada = $this->getRodadaOr404($id);
        $campId = !empty($rodada['campeonato_id']) ? (int)$rodada['campeonato_id'] : null;

        $input = $this->json();
        $rawTimeA = $input['timeA_id'] ?? $input['time1_id'] ?? null;
        $rawTimeB = $input['timeB_id'] ?? $input['time2_id'] ?? null;

        $timeAId = $rawTimeA !== null ? $this->resolveTimeId($id, (int)$rawTimeA) : null;
        $timeBId = $rawTimeB !== null ? $this->resolveTimeId($id, (int)$rawTimeB) : null;

        $rawGolA = $input['goleiro1_id'] ?? $input['goleiro_timeA_id'] ?? null;
        $rawGolB = $input['goleiro2_id'] ?? $input['goleiro_timeB_id'] ?? null;

        if ($rawGolA === null || $rawGolA === '' || $rawGolB === null || $rawGolB === '') {
            throw new HttpError('É obrigatório definir os dois goleiros antes de iniciar a partida.', 400);
        }

        $goleiroAId = !empty($rawGolA) ? (int)$rawGolA : null;
        $goleiroBId = !empty($rawGolB) ? (int)$rawGolB : null;

        // Se o goleiro for Substituto (-1 ou <= 0), salva como NULL no banco para não violar FK
        if ($goleiroAId !== null && $goleiroAId <= 0) $goleiroAId = null;
        if ($goleiroBId !== null && $goleiroBId <= 0) $goleiroBId = null;

        $fase = $campId ? 'futlendao' : 'rachao';

        $this->db->execute(
            "INSERT INTO campeonato_partidas
                (campeonato_id, rodada_id, fase, timeA_id, timeB_id, goleiro_timeA_id, goleiro_timeB_id, status)
             VALUES (?, ?, ?, ?, ?, ?, ?, 'em_andamento')",
            [$campId, $id, $fase, $timeAId, $timeBId, $goleiroAId, $goleiroBId]
        );

        $partidaId = (int)$this->db->lastInsertId();

        http_response_code(201);
        echo json_encode(['id' => $partidaId, 'rodada_id' => $id, 'status' => 'em_andamento']);
    }

    // =========================================================
    // FINALIZAR PARTIDA
    // PUT /partidas/:id/finalizar
    // body: { placar_time1, placar_time2, jogadores_time1[], jogadores_time2[] }
    // =========================================================
    public function finalizarPartida(int $id): void
    {
        $partida = $this->db->fetchOne("SELECT * FROM campeonato_partidas WHERE id = ?", [$id]);
        if (!$partida) throw new HttpError('Partida nÃ£o encontrada.', 404);

        $input   = $this->json();
        $placarA = (int)($input['placar_timeA'] ?? $input['placar_time1'] ?? 0);
        $placarB = (int)($input['placar_timeB'] ?? $input['placar_time2'] ?? 0);
        $rodadaId = (int)($partida['rodada_id'] ?? 0);
        $rawTimeA = $input['timeA_id'] ?? $input['time1_id'] ?? $partida['timeA_id'];
        $rawTimeB = $input['timeB_id'] ?? $input['time2_id'] ?? $partida['timeB_id'];
        $timeAId = $rawTimeA !== null ? $this->resolveTimeId($rodadaId, (int)$rawTimeA) : null;
        $timeBId = $rawTimeB !== null ? $this->resolveTimeId($rodadaId, (int)$rawTimeB) : null;

        $goleiroAId = !empty($input['goleiro1_id'] ?? $input['goleiro_timeA_id']) ? (int)($input['goleiro1_id'] ?? $input['goleiro_timeA_id']) : (!empty($partida['goleiro_timeA_id']) ? (int)$partida['goleiro_timeA_id'] : null);
        $goleiroBId = !empty($input['goleiro2_id'] ?? $input['goleiro_timeB_id']) ? (int)($input['goleiro2_id'] ?? $input['goleiro_timeB_id']) : (!empty($partida['goleiro_timeB_id']) ? (int)$partida['goleiro_timeB_id'] : null);
        if ($goleiroAId !== null && $goleiroAId <= 0) $goleiroAId = null;
        if ($goleiroBId !== null && $goleiroBId <= 0) $goleiroBId = null;

        // Penaltis (para mata-mata)
        $isMataMata = ($partida['fase'] ?? '') === 'mata_mata';
        $penA = (isset($input['placar_penaltis_timeA']) && $input['placar_penaltis_timeA'] !== null && $input['placar_penaltis_timeA'] !== '') ? (int)$input['placar_penaltis_timeA'] : null;
        $penB = (isset($input['placar_penaltis_timeB']) && $input['placar_penaltis_timeB'] !== null && $input['placar_penaltis_timeB'] !== '') ? (int)$input['placar_penaltis_timeB'] : null;

        if ($isMataMata && $placarA === $placarB) {
            if ($penA === null || $penB === null || $penA === $penB) {
                throw new HttpError('Partidas eliminatórias de mata-mata não podem terminar empatadas. Informe o resultado das cobranças de pênalti.', 400);
            }
        }

        $this->db->execute("
            UPDATE campeonato_partidas
            SET placar_timeA = ?, placar_timeB = ?,
                placar_penaltis_timeA = ?, placar_penaltis_timeB = ?,
                timeA_id = ?, timeB_id = ?,
                goleiro_timeA_id = ?, goleiro_timeB_id = ?,
                status = 'finalizada', fim_em = NOW()
            WHERE id = ?
        ", [$placarA, $placarB, $penA, $penB, $timeAId, $timeBId, $goleiroAId, $goleiroBId, $id]);

        // Salva estatÃ­sticas individuais
        $this->db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id = ?", [$id]);

        $jogTime1 = $input['jogadores_time1'] ?? $input['timeA_jogadores'] ?? [];
        $jogTime2 = $input['jogadores_time2'] ?? $input['timeB_jogadores'] ?? [];

        // Calcula clean_sheet: time nÃ£o sofreu gol
        $csTimeA = ($placarB == 0) ? 1 : 0;
        $csTimeB = ($placarA == 0) ? 1 : 0;

        foreach ([[$jogTime1, $timeAId, $csTimeA], [$jogTime2, $timeBId, $csTimeB]] as [$grupo, $timeId, $cs]) {
            foreach ($grupo as $j) {
                $jogId = (int)($j['jogador_id'] ?? $j['id'] ?? 0);
                if (!$jogId) continue;
                $ca = (int)($j['cartoes_amarelos'] ?? 0);
                $caz = (int)($j['cartoes_azuis'] ?? 0);
                $cv = (int)($j['cartoes_vermelhos'] ?? 0);
                $this->db->execute("
                    INSERT INTO campeonato_estatisticas_partida
                        (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra, cartoes_amarelos, cartoes_azuis, cartoes_vermelhos)
                    VALUES (?, ?, ?, ?, ?, ?, 0, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE gols = VALUES(gols), assistencias = VALUES(assistencias), clean_sheet = VALUES(clean_sheet), gols_contra = VALUES(gols_contra), cartoes_amarelos = VALUES(cartoes_amarelos), cartoes_azuis = VALUES(cartoes_azuis), cartoes_vermelhos = VALUES(cartoes_vermelhos)
                ", [$id, $jogId, $timeId, (int)($j['gols'] ?? 0), (int)($j['assistencias'] ?? 0), $cs, $ca, $caz, $cv]);
            }
        }

        // Garante que goleiros tenham registro em stats
        $goleiroAId = !empty($partida['goleiro_timeA_id']) ? (int)$partida['goleiro_timeA_id'] : null;
        $goleiroBId = !empty($partida['goleiro_timeB_id']) ? (int)$partida['goleiro_timeB_id'] : null;
        foreach ([[$goleiroAId, $timeAId, $csTimeA], [$goleiroBId, $timeBId, $csTimeB]] as [$golId, $tId, $cs]) {
            if ($golId) {
                $this->db->execute("
                    INSERT IGNORE INTO campeonato_estatisticas_partida
                        (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra, cartoes_amarelos, cartoes_azuis, cartoes_vermelhos)
                    VALUES (?, ?, ?, 0, 0, ?, 0, 0, 0, 0)
                ", [$id, $golId, $tId, $cs]);
            }
        }

        // Salva eventos em campeonato_eventos_partida
        $this->db->execute("DELETE FROM campeonato_eventos_partida WHERE partida_id = ?", [$id]);

        $rawEventos = $input['eventos'] ?? [];
        if (!empty($rawEventos) && is_array($rawEventos)) {
            foreach ($rawEventos as $e) {
                $jogId = (int)($e['jogador_id'] ?? 0);
                if (!$jogId) continue;
                $rawTId = $e['time_id'] ?? null;
                $tId = ($rawTId !== null) ? $this->resolveTimeId($rodadaId, (int)$rawTId) : $timeAId;
                if (!$tId) $tId = $timeAId;

                $minuto = (int)floor((int)($e['tempo_segundos'] ?? 0) / 60);
                $assistId = !empty($e['assist_por_jogador_id']) ? (int)$e['assist_por_jogador_id'] : (!empty($e['assist_por']) ? (int)$e['assist_por'] : null);
                $tipo = $e['tipo'] ?? 'gol';
                if ($tipo === 'gol_goleiro') $tipo = 'gol';

                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                ", [$id, $jogId, $tId, $tipo, $minuto, $assistId]);
            }
        } else {
            // Se o front não mandou eventos detalhados, sintetiza a partir das estatísticas dos jogadores
            foreach ([[$jogTime1, $timeAId], [$jogTime2, $timeBId]] as [$grupo, $tId]) {
                foreach ($grupo as $j) {
                    $jogId = (int)($j['jogador_id'] ?? $j['id'] ?? 0);
                    if (!$jogId) continue;
                    $gols = (int)($j['gols'] ?? 0);
                    $ca = (int)($j['cartoes_amarelos'] ?? 0);
                    $caz = (int)($j['cartoes_azuis'] ?? 0);
                    $cv = (int)($j['cartoes_vermelhos'] ?? 0);

                    for ($g = 0; $g < $gols; $g++) {
                        $this->db->execute("
                            INSERT INTO campeonato_eventos_partida
                                (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                            VALUES (?, ?, ?, 'gol', 0, NULL)
                        ", [$id, $jogId, $tId]);
                    }
                    for ($c = 0; $c < $ca; $c++) {
                        $this->db->execute("
                            INSERT INTO campeonato_eventos_partida
                                (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                            VALUES (?, ?, ?, 'cartao_amarelo', 0, NULL)
                        ", [$id, $jogId, $tId]);
                    }
                    for ($c = 0; $c < $caz; $c++) {
                        $this->db->execute("
                            INSERT INTO campeonato_eventos_partida
                                (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                            VALUES (?, ?, ?, 'cartao_azul', 0, NULL)
                        ", [$id, $jogId, $tId]);
                    }
                    for ($c = 0; $c < $cv; $c++) {
                        $this->db->execute("
                            INSERT INTO campeonato_eventos_partida
                                (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                            VALUES (?, ?, ?, 'cartao_vermelho', 0, NULL)
                        ", [$id, $jogId, $tId]);
                    }
                }
            }
        }

        // Garante que a quantidade de eventos de gol bata exatamente com o placar oficial
        $golsSalvosA = 0;
        $golsSalvosB = 0;
        $evSalvos = $this->db->fetchAll("SELECT * FROM campeonato_eventos_partida WHERE partida_id = ?", [$id]);
        foreach ($evSalvos as $ev) {
            $tipo = $ev['tipo'] ?? 'gol';
            $tId = (int)($ev['time_id'] ?? 0);
            if ($tipo === 'gol') {
                if ($tId === $timeAId) $golsSalvosA++;
                else if ($tId === $timeBId) $golsSalvosB++;
            } else if ($tipo === 'gol_contra') {
                if ($tId === $timeAId) $golsSalvosB++;
                else if ($tId === $timeBId) $golsSalvosA++;
            }
        }

        if ($golsSalvosA < $placarA) {
            $diffA = $placarA - $golsSalvosA;
            $candidatoA = !empty($jogTime1) ? (int)($jogTime1[0]['jogador_id'] ?? $jogTime1[0]['id'] ?? 0) : (int)($goleiroAId ?? 0);
            for ($k = 0; $k < $diffA; $k++) {
                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, 'gol', 0, NULL)
                ", [$id, $candidatoA, $timeAId]);
            }
        }

        if ($golsSalvosB < $placarB) {
            $diffB = $placarB - $golsSalvosB;
            $candidatoB = !empty($jogTime2) ? (int)($jogTime2[0]['jogador_id'] ?? $jogTime2[0]['id'] ?? 0) : (int)($goleiroBId ?? 0);
            for ($k = 0; $k < $diffB; $k++) {
                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, 'gol', 0, NULL)
                ", [$id, $candidatoB, $timeBId]);
            }
        }

        // AvanÃ§o automÃ¡tico no mata-mata
        if (($partida['fase'] ?? '') === 'mata_mata') {
            $this->avancarVencedorMataMata($partida, $placarA, $placarB, $penA, $penB);
        }

        http_response_code(200);
        echo json_encode(['success' => true]);
    }

    // =========================================================
    // GET PARTIDAS DA RODADA (histÃ³rico)
    // GET /campeonatos/rodada/:id/partidas
    // =========================================================
    public function getPartidas(int $rodadaId): void
    {
        $this->getRodadaOr404($rodadaId);

        $partidas = $this->db->fetchAll("
            SELECT
                p.id, p.rodada_id, p.status,
                p.placar_timeA, p.placar_timeB,
                p.duracao_segundos,
                p.goleiro_timeA_id, p.goleiro_timeB_id,
                t1.id AS timeA_id, t1.nome AS nome_timeA, t1.logo_url AS timeA_logo_url,
                t2.id AS timeB_id, t2.nome AS nome_timeB, t2.logo_url AS timeB_logo_url
            FROM campeonato_partidas p
            LEFT JOIN times t1 ON t1.id = p.timeA_id
            LEFT JOIN times t2 ON t2.id = p.timeB_id
            WHERE p.rodada_id = ? AND p.status = 'finalizada'
            ORDER BY p.id ASC
        ", [$rodadaId]);

        http_response_code(200);
        echo json_encode($partidas, JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // SALVAR PARTIDA COMPLETA (do useSalvarPartidaCampeonato)
    // POST /campeonatos/rodada/:id/partida
    // body: { timeA_id, timeB_id, placar_timeA, placar_timeB,
    //         duracao_segundos, timeA_jogadores[], timeB_jogadores[], eventos[] }
    // =========================================================
    public function salvarPartida(int $rodadaId): void
    {
        $rodada  = $this->getRodadaOr404($rodadaId);
        
        // Congelar mercados de apostas desta rodada
        $this->db->execute("UPDATE bets_mercados SET status = 'pausado' WHERE rodada_id = ? AND status = 'aberto'", [$rodadaId]);

        $input   = $this->json();

        $campId      = (int)($rodada['campeonato_id'] ?? 0);
        $timeAId     = (int)($input['timeA_id'] ?? 0);
        $timeBId     = (int)($input['timeB_id'] ?? 0);
        // Conta gols, assistências e cartões por jogador a partir dos eventos
        $golsPorJogador = [];
        $assistPorJogador = [];
        $amarelosPorJogador = [];
        $azuisPorJogador = [];
        $vermelhosPorJogador = [];
        foreach ($input['eventos'] ?? [] as $e) {
            $jogId = (int)($e['jogador_id'] ?? 0);
            if (!$jogId) continue;
            $tipo = $e['tipo'] ?? '';
            if ($tipo === 'gol' || $tipo === 'gol_contra') {
                $golsPorJogador[$jogId] = ($golsPorJogador[$jogId] ?? 0) + 1;
            }
            // Assistência pode vir como evento separado ou como campo no evento de gol
            if ($tipo === 'assistencia') {
                $assistPorJogador[$jogId] = ($assistPorJogador[$jogId] ?? 0) + 1;
            }
            if (!empty($e['assist_por_jogador_id'])) {
                $aId = (int)$e['assist_por_jogador_id'];
                $assistPorJogador[$aId] = ($assistPorJogador[$aId] ?? 0) + 1;
            }
            if ($tipo === 'cartao_amarelo') {
                $amarelosPorJogador[$jogId] = ($amarelosPorJogador[$jogId] ?? 0) + 1;
            }
            if ($tipo === 'cartao_azul') {
                $azuisPorJogador[$jogId] = ($azuisPorJogador[$jogId] ?? 0) + 1;
            }
            if ($tipo === 'cartao_vermelho') {
                $vermelhosPorJogador[$jogId] = ($vermelhosPorJogador[$jogId] ?? 0) + 1;
            }
        }
        $placarA     = (int)($input['placar_timeA'] ?? 0);
        $placarB     = (int)($input['placar_timeB'] ?? 0);
        $duracao     = (int)($input['duracao_segundos'] ?? 0);
        $goleiroA    = !empty($input['goleiro_timeA_id']) ? (int)$input['goleiro_timeA_id'] : null;
        $goleiroB    = !empty($input['goleiro_timeB_id']) ? (int)$input['goleiro_timeB_id'] : null;
        $jogadoresA  = $input['timeA_jogadores'] ?? [];
        $jogadoresB  = $input['timeB_jogadores'] ?? [];

        if (!$campId) throw new HttpError('Rodada nÃ£o pertence a um campeonato.', 400);
        if (!$timeAId || !$timeBId) throw new HttpError('timeA_id e timeB_id sÃ£o obrigatÃ³rios.', 400);

        // Insere na tabela correta: campeonato_partidas
        $this->db->execute("
            INSERT INTO campeonato_partidas
                (campeonato_id, rodada_id, fase,
                 timeA_id, timeB_id,
                 placar_timeA, placar_timeB,
                 duracao_segundos,
                 goleiro_timeA_id, goleiro_timeB_id,
                 fim_em, status)
            VALUES (?, ?, 'futlendao', ?, ?, ?, ?, ?, ?, ?, NOW(), 'finalizada')
        ", [$campId, $rodadaId, $timeAId, $timeBId, $placarA, $placarB, $duracao, $goleiroA, $goleiroB]);

        $partidaId = (int)$this->db->lastInsertId();

        // Conta gols e assistÃªncias por jogador a partir dos eventos
        $golsPorJogador = [];
        $assistPorJogador = [];
        foreach ($input['eventos'] ?? [] as $e) {
            $jogId = (int)($e['jogador_id'] ?? 0);
            if (!$jogId) continue;
            $tipo = $e['tipo'] ?? '';
            if ($tipo === 'gol' || $tipo === 'gol_contra') {
                $golsPorJogador[$jogId] = ($golsPorJogador[$jogId] ?? 0) + 1;
            }
            // AssistÃªncia pode vir como evento separado ou como campo no evento de gol
            if ($tipo === 'assistencia') {
                $assistPorJogador[$jogId] = ($assistPorJogador[$jogId] ?? 0) + 1;
            }
            if (!empty($e['assist_por_jogador_id'])) {
                $aId = (int)$e['assist_por_jogador_id'];
                $assistPorJogador[$aId] = ($assistPorJogador[$aId] ?? 0) + 1;
            }
        }

        // Salva estatÃ­sticas em campeonato_estatisticas_partida
        $this->db->execute(
            "DELETE FROM campeonato_estatisticas_partida WHERE partida_id = ?",
            [$partidaId]
        );

        // Calcula clean_sheet: time nÃ£o sofreu gol
        $csTimeA = ($placarB == 0) ? 1 : 0;
        $csTimeB = ($placarA == 0) ? 1 : 0;

        // Conta gols_contra por jogador
        $golsContraMap = [];
        foreach ($input['eventos'] ?? [] as $e) {
            if (($e['tipo'] ?? '') === 'gol_contra') {
                $jId = (int)($e['jogador_id'] ?? 0);
                if ($jId) $golsContraMap[$jId] = ($golsContraMap[$jId] ?? 0) + 1;
            }
        }

        foreach ([[$jogadoresA, $timeAId, $csTimeA], [$jogadoresB, $timeBId, $csTimeB]] as [$grupo, $timeId, $cs]) {
            foreach ($grupo as $j) {
                $jogId = (int)($j['id'] ?? $j['jogador_id'] ?? 0);
                if (!$jogId) continue;
                // Prioriza contagem dos eventos, fallback para dados do jogador
                $gols   = $golsPorJogador[$jogId] ?? (int)($j['gols'] ?? 0);
                $assist = $assistPorJogador[$jogId] ?? (int)($j['assistencias'] ?? 0);
                $ca = $amarelosPorJogador[$jogId] ?? (int)($j['cartoes_amarelos'] ?? 0);
                $caz = $azuisPorJogador[$jogId] ?? (int)($j['cartoes_azuis'] ?? 0);
                $cv = $vermelhosPorJogador[$jogId] ?? (int)($j['cartoes_vermelhos'] ?? 0);
                $gc = $golsContraMap[$jogId] ?? 0;
                $this->db->execute("
                    INSERT INTO campeonato_estatisticas_partida
                        (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra, cartoes_amarelos, cartoes_azuis, cartoes_vermelhos)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE gols = VALUES(gols), assistencias = VALUES(assistencias), clean_sheet = VALUES(clean_sheet), gols_contra = VALUES(gols_contra), cartoes_amarelos = VALUES(cartoes_amarelos), cartoes_azuis = VALUES(cartoes_azuis), cartoes_vermelhos = VALUES(cartoes_vermelhos)
                ", [$partidaId, $jogId, $timeId, $gols, $assist, $cs, $gc, $ca, $caz, $cv]);
            }
        }

        // Garante que goleiros tenham registro em stats (podem nÃ£o estar no array de jogadores)
        foreach ([[$goleiroA, $timeAId, $csTimeA], [$goleiroB, $timeBId, $csTimeB]] as [$golId, $timeId, $cs]) {
            if ($golId) {
                $this->db->execute("
                    INSERT IGNORE INTO campeonato_estatisticas_partida
                        (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, gols_contra, cartoes_amarelos, cartoes_azuis, cartoes_vermelhos)
                    VALUES (?, ?, ?, 0, 0, ?, 0, 0, 0, 0)
                ", [$partidaId, $golId, $timeId, $cs]);
            }
        }

        // Salva eventos em campeonato_eventos_partida
        foreach ($input['eventos'] ?? [] as $e) {
            $jogId = (int)($e['jogador_id'] ?? 0);
            if (!$jogId) continue;
            // minuto a partir dos segundos
            $minuto = (int)floor((int)($e['tempo_segundos'] ?? 0) / 60);
            $assistId = !empty($e['assist_por_jogador_id']) ? (int)$e['assist_por_jogador_id'] : null;
            $this->db->execute("
                INSERT INTO campeonato_eventos_partida
                    (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                VALUES (?, ?, ?, ?, ?, ?)
            ", [
                $partidaId,
                $jogId,
                (int)($e['time_id'] ?? 0),
                $e['tipo'] ?? 'gol',
                $minuto,
                $assistId,
            ]);
        }

        // Garante que a quantidade de eventos de gol bata com o placar
        $golsSalvosA = 0;
        $golsSalvosB = 0;
        $evSalvos = $this->db->fetchAll("SELECT * FROM campeonato_eventos_partida WHERE partida_id = ?", [$partidaId]);
        foreach ($evSalvos as $ev) {
            $tipo = $ev['tipo'] ?? 'gol';
            $tId = (int)($ev['time_id'] ?? 0);
            if ($tipo === 'gol') {
                if ($tId === $timeAId) $golsSalvosA++;
                else if ($tId === $timeBId) $golsSalvosB++;
            } else if ($tipo === 'gol_contra') {
                if ($tId === $timeAId) $golsSalvosB++;
                else if ($tId === $timeBId) $golsSalvosA++;
            }
        }

        if ($golsSalvosA < $placarA) {
            $diffA = $placarA - $golsSalvosA;
            $candidatoA = !empty($jogadoresA) ? (int)($jogadoresA[0]['id'] ?? $jogadoresA[0]['jogador_id'] ?? 0) : (int)($goleiroA ?? 0);
            for ($k = 0; $k < $diffA; $k++) {
                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, 'gol', 0, NULL)
                ", [$partidaId, $candidatoA, $timeAId]);
            }
        }

        if ($golsSalvosB < $placarB) {
            $diffB = $placarB - $golsSalvosB;
            $candidatoB = !empty($jogadoresB) ? (int)($jogadoresB[0]['id'] ?? $jogadoresB[0]['jogador_id'] ?? 0) : (int)($goleiroB ?? 0);
            for ($k = 0; $k < $diffB; $k++) {
                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, 'gol', 0, NULL)
                ", [$partidaId, $candidatoB, $timeBId]);
            }
        }

        http_response_code(201);
        echo json_encode(['success' => true, 'partida_id' => $partidaId]);
    }

    // =========================================================
    // DETALHES DA PARTIDA (para ediÃ§Ã£o de sÃºmula)
    // GET /partidas/:id/detalhes
    // =========================================================
    public function detalhesPartida(int $id): void
    {
        $partida = $this->db->fetchOne("
            SELECT p.*,
                t1.nome AS timeA_nome, t1.logo_url AS timeA_logo,
                t2.nome AS timeB_nome, t2.logo_url AS timeB_logo
            FROM campeonato_partidas p
            LEFT JOIN times t1 ON t1.id = p.timeA_id
            LEFT JOIN times t2 ON t2.id = p.timeB_id
            WHERE p.id = ?
        ", [$id]);
        if (!$partida) throw new HttpError('Partida não encontrada.', 404);

        $rodadaId = (int)$partida['rodada_id'];
        $timeAId  = (int)$partida['timeA_id'];
        $timeBId  = (int)$partida['timeB_id'];

        // 1. Coleta atletas para o elenco completo
        $elencoMap = [];

        // a) campeonato_estatisticas_partida
        $statsPartida = $this->db->fetchAll("
            SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                   ep.time_id,
                   CASE WHEN ep.time_id = ? THEN 'timeA' ELSE 'timeB' END AS lado
            FROM campeonato_estatisticas_partida ep
            JOIN jogadores j ON j.id = ep.jogador_id
            WHERE ep.partida_id = ?
        ", [$timeAId, $id]);
        foreach ($statsPartida as $j) {
            $elencoMap[(int)$j['jogador_id']] = $j;
        }

        // b) campeonato_rodada_elencos (campeonatos)
        $creElenco = $this->db->fetchAll("
            SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                   cre.time_id,
                   CASE WHEN cre.time_id = ? THEN 'timeA' ELSE 'timeB' END AS lado
            FROM campeonato_rodada_elencos cre
            JOIN jogadores j ON j.id = cre.jogador_id
            WHERE cre.rodada_id = ? AND cre.time_id IN (?, ?)
        ", [$timeAId, $rodadaId, $timeAId, $timeBId]);
        foreach ($creElenco as $j) {
            $jid = (int)$j['jogador_id'];
            if (!isset($elencoMap[$jid])) {
                $elencoMap[$jid] = $j;
            }
        }

        // c) rodada_times (rachões)
        if (!empty($partida['timeA_nome']) || !empty($partida['timeB_nome'])) {
            $rtElenco = $this->db->fetchAll("
                SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                       rt.nome_time,
                       CASE 
                           WHEN rt.nome_time = ? THEN 'timeA'
                           WHEN rt.nome_time = ? THEN 'timeB'
                           ELSE NULL
                       END AS lado
                FROM rodada_times rt
                JOIN jogadores j ON j.id = rt.jogador_id
                WHERE rt.rodada_id = ? AND (rt.nome_time = ? OR rt.nome_time = ?)
            ", [$partida['timeA_nome'], $partida['timeB_nome'], $rodadaId, $partida['timeA_nome'], $partida['timeB_nome']]);
            foreach ($rtElenco as $j) {
                $jid = (int)$j['jogador_id'];
                if (!isset($elencoMap[$jid]) && !empty($j['lado'])) {
                    $j['time_id'] = ($j['lado'] === 'timeA') ? $timeAId : $timeBId;
                    $elencoMap[$jid] = $j;
                }
            }
        }

        // c2) campeonato_elencos (para copas, pontos corridos e campeonatos sem rodada_id)
        $campId = (int)($partida['campeonato_id'] ?? 0);
        if ($campId > 0 && ($timeAId > 0 || $timeBId > 0)) {
            $campElenco = $this->db->fetchAll("
                SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                       ce.time_id,
                       CASE WHEN ce.time_id = ? THEN 'timeA' ELSE 'timeB' END AS lado
                FROM campeonato_elencos ce
                JOIN jogadores j ON j.id = ce.jogador_id
                WHERE ce.campeonato_id = ? AND ce.time_id IN (?, ?)
            ", [$timeAId, $campId, $timeAId, $timeBId]);
            foreach ($campElenco as $j) {
                $jid = (int)$j['jogador_id'];
                if (!isset($elencoMap[$jid])) {
                    $elencoMap[$jid] = $j;
                }
            }
        }

        // c3) Se algum time ainda não tiver atletas no elenco (ex: times fixos ou campeonatos sem sorteio prévio),
        // busca diretamente de time_jogadores (ou do histórico recente desse time)
        $hasTimeA = false;
        $hasTimeB = false;
        foreach ($elencoMap as $item) {
            if ((int)($item['time_id'] ?? 0) === $timeAId && ($item['lado'] ?? '') === 'timeA') $hasTimeA = true;
            if ((int)($item['time_id'] ?? 0) === $timeBId && ($item['lado'] ?? '') === 'timeB') $hasTimeB = true;
        }

        if ((!$hasTimeA || !$hasTimeB) && ($timeAId > 0 || $timeBId > 0)) {
            $missingTimes = [];
            if (!$hasTimeA && $timeAId > 0) $missingTimes[] = ['time_id' => $timeAId, 'lado' => 'timeA'];
            if (!$hasTimeB && $timeBId > 0) $missingTimes[] = ['time_id' => $timeBId, 'lado' => 'timeB'];

            foreach ($missingTimes as $m) {
                $mTimeId = $m['time_id'];
                $mLado   = $m['lado'];

                // 1. Tenta buscar da base do time (time_jogadores)
                $tjElenco = $this->db->fetchAll("
                    SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                           tj.time_id, tj.is_capitao, tj.is_pe_de_rato
                    FROM time_jogadores tj
                    JOIN jogadores j ON j.id = tj.jogador_id
                    WHERE tj.time_id = ?
                    ORDER BY j.nome ASC
                ", [$mTimeId]);

                // 2. Se time_jogadores estiver vazio, busca do campeonato_elencos mais recente desse time
                if (empty($tjElenco)) {
                    $tjElenco = $this->db->fetchAll("
                        SELECT j.id AS jogador_id, j.nome, j.posicao, j.foto_url, j.joga_recuado, j.nivel,
                               ce.time_id, ce.is_capitao, ce.is_pe_de_rato
                        FROM campeonato_elencos ce
                        JOIN jogadores j ON j.id = ce.jogador_id
                        WHERE ce.time_id = ?
                        ORDER BY ce.campeonato_id DESC, j.nome ASC
                    ", [$mTimeId]);
                }

                foreach ($tjElenco as $j) {
                    $jid = (int)$j['jogador_id'];
                    $j['lado'] = $mLado;
                    if (!isset($elencoMap[$jid])) {
                        $elencoMap[$jid] = $j;
                    }

                    // Se estiver em um campeonato, persiste em campeonato_elencos para consistência
                    if ($campId > 0) {
                        try {
                            $exists = $this->db->fetchOne(
                                "SELECT id FROM campeonato_elencos WHERE campeonato_id = ? AND time_id = ? AND jogador_id = ?",
                                [$campId, $mTimeId, $jid]
                            );
                            if (!$exists) {
                                $this->db->execute(
                                    "INSERT INTO campeonato_elencos (campeonato_id, time_id, jogador_id, is_capitao, is_pe_de_rato) VALUES (?, ?, ?, ?, ?)",
                                    [$campId, $mTimeId, $jid, $j['is_capitao'] ?? 0, $j['is_pe_de_rato'] ?? 0]
                                );
                            }
                        } catch (\Throwable $e) {}
                    }
                }
            }
        }

        // d) Goleiros oficiais da partida se definidos
        if (!empty($partida['goleiro_timeA_id'])) {
            $gidA = (int)$partida['goleiro_timeA_id'];
            if (!isset($elencoMap[$gidA])) {
                $golA = $this->db->fetchOne("SELECT id AS jogador_id, nome, posicao, foto_url, joga_recuado, nivel FROM jogadores WHERE id = ?", [$gidA]);
                if ($golA) {
                    $golA['time_id'] = $timeAId;
                    $golA['lado'] = 'timeA';
                    $elencoMap[$gidA] = $golA;
                }
            }
        }
        if (!empty($partida['goleiro_timeB_id'])) {
            $gidB = (int)$partida['goleiro_timeB_id'];
            if (!isset($elencoMap[$gidB])) {
                $golB = $this->db->fetchOne("SELECT id AS jogador_id, nome, posicao, foto_url, joga_recuado, nivel FROM jogadores WHERE id = ?", [$gidB]);
                if ($golB) {
                    $golB['time_id'] = $timeBId;
                    $golB['lado'] = 'timeB';
                    $elencoMap[$gidB] = $golB;
                }
            }
        }

        $elenco = array_values($elencoMap);

        // Cartões acumulados na rodada
        $cartoesAcumulados = $this->db->fetchAll("
            SELECT ep.jogador_id, 
                   SUM(COALESCE(ep.cartoes_amarelos, 0)) as total_amarelos,
                   SUM(COALESCE(ep.cartoes_azuis, 0)) as total_azuis,
                   SUM(COALESCE(ep.cartoes_vermelhos, 0)) as total_vermelhos
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas p ON p.id = ep.partida_id
            WHERE p.rodada_id = ? AND p.id != ?
            GROUP BY ep.jogador_id
        ", [$rodadaId, $id]);

        $cartoesMap = [];
        foreach ($cartoesAcumulados as $c) {
            $cartoesMap[(int)$c['jogador_id']] = $c;
        }

        foreach ($elenco as &$j) {
            $jid = (int)$j['jogador_id'];
            $j['cartoes_amarelos_rodada']  = (int)($cartoesMap[$jid]['total_amarelos'] ?? 0);
            $j['cartoes_azuis_rodada']     = (int)($cartoesMap[$jid]['total_azuis'] ?? 0);
            $j['cartoes_vermelhos_rodada'] = (int)($cartoesMap[$jid]['total_vermelhos'] ?? 0);
        }
        unset($j);

        // Separa em timeA e timeB para o frontend
        $timeA = array_values(array_filter($elenco, fn($j) => $j['lado'] === 'timeA'));
        $timeB = array_values(array_filter($elenco, fn($j) => $j['lado'] === 'timeB'));

        // Busca eventos gravados com LEFT JOIN para não perder jogadores não cadastrados ou substitutos
        $eventos = $this->db->fetchAll("
            SELECT ev.*,
                   COALESCE(j.nome, 'Atleta / Goleiro') AS jogador_nome,
                   COALESCE(j.nome, 'Atleta / Goleiro') AS nome_jogador,
                   ev.minuto * 60 AS tempo_segundos,
                   ja.nome AS nome_assistente
            FROM campeonato_eventos_partida ev
            LEFT JOIN jogadores j  ON j.id  = ev.jogador_id
            LEFT JOIN jogadores ja ON ja.id = ev.assist_por_jogador_id
            WHERE ev.partida_id = ?
            ORDER BY ev.minuto ASC, ev.id ASC
        ", [$id]);

        $placarA = (int)$partida['placar_timeA'];
        $placarB = (int)$partida['placar_timeB'];

        // Conta quantos gols já existem por time em $eventos
        $golsEvA = 0;
        $golsEvB = 0;
        foreach ($eventos as $ev) {
            $tipo = $ev['tipo'] ?? 'gol';
            $tId  = (int)($ev['time_id'] ?? 0);
            if ($tipo === 'gol') {
                if ($tId === $timeAId) $golsEvA++;
                else if ($tId === $timeBId) $golsEvB++;
            } else if ($tipo === 'gol_contra') {
                if ($tId === $timeAId) $golsEvB++;
                else if ($tId === $timeBId) $golsEvA++;
            }
        }

        $houveInsercao = false;

        // Se faltam gols para o Time A, sintetiza e persiste
        if ($golsEvA < $placarA) {
            $faltamA = $placarA - $golsEvA;
            $statsGolsA = $this->db->fetchAll("
                SELECT ep.jogador_id, ep.gols
                FROM campeonato_estatisticas_partida ep
                WHERE ep.partida_id = ? AND ep.time_id = ? AND ep.gols > 0
            ", [$id, $timeAId]);

            $golsPorJogEvA = [];
            foreach ($eventos as $ev) {
                if (($ev['tipo'] ?? '') === 'gol' && (int)$ev['time_id'] === $timeAId) {
                    $jid = (int)$ev['jogador_id'];
                    $golsPorJogEvA[$jid] = ($golsPorJogEvA[$jid] ?? 0) + 1;
                }
            }

            $candidatosA = [];
            foreach ($statsGolsA as $sga) {
                $jid = (int)$sga['jogador_id'];
                $sobrando = (int)$sga['gols'] - ($golsPorJogEvA[$jid] ?? 0);
                for ($k = 0; $k < $sobrando; $k++) {
                    $candidatosA[] = $jid;
                }
            }

            if (count($candidatosA) < $faltamA) {
                $idsTimeA = array_column($timeA, 'jogador_id');
                while (count($candidatosA) < $faltamA) {
                    $candidatosA[] = !empty($idsTimeA) ? $idsTimeA[array_rand($idsTimeA)] : (int)($partida['goleiro_timeA_id'] ?? 0);
                }
            }

            for ($i = 0; $i < $faltamA; $i++) {
                $jogId = $candidatosA[$i] ?? 0;
                if ($jogId > 0) {
                    $this->db->execute("
                        INSERT INTO campeonato_eventos_partida
                            (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                        VALUES (?, ?, ?, 'gol', 0, NULL)
                    ", [$id, $jogId, $timeAId]);
                    $houveInsercao = true;
                }
            }
        }

        // Se faltam gols para o Time B, sintetiza e persiste
        if ($golsEvB < $placarB) {
            $faltamB = $placarB - $golsEvB;
            $statsGolsB = $this->db->fetchAll("
                SELECT ep.jogador_id, ep.gols
                FROM campeonato_estatisticas_partida ep
                WHERE ep.partida_id = ? AND ep.time_id = ? AND ep.gols > 0
            ", [$id, $timeBId]);

            $golsPorJogEvB = [];
            foreach ($eventos as $ev) {
                if (($ev['tipo'] ?? '') === 'gol' && (int)$ev['time_id'] === $timeBId) {
                    $jid = (int)$ev['jogador_id'];
                    $golsPorJogEvB[$jid] = ($golsPorJogEvB[$jid] ?? 0) + 1;
                }
            }

            $candidatosB = [];
            foreach ($statsGolsB as $sgb) {
                $jid = (int)$sgb['jogador_id'];
                $sobrando = (int)$sgb['gols'] - ($golsPorJogEvB[$jid] ?? 0);
                for ($k = 0; $k < $sobrando; $k++) {
                    $candidatosB[] = $jid;
                }
            }

            if (count($candidatosB) < $faltamB) {
                $idsTimeB = array_column($timeB, 'jogador_id');
                while (count($candidatosB) < $faltamB) {
                    $candidatosB[] = !empty($idsTimeB) ? $idsTimeB[array_rand($idsTimeB)] : (int)($partida['goleiro_timeB_id'] ?? 0);
                }
            }

            for ($i = 0; $i < $faltamB; $i++) {
                $jogId = $candidatosB[$i] ?? 0;
                if ($jogId > 0) {
                    $this->db->execute("
                        INSERT INTO campeonato_eventos_partida
                            (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                        VALUES (?, ?, ?, 'gol', 0, NULL)
                    ", [$id, $jogId, $timeBId]);
                    $houveInsercao = true;
                }
            }
        }

        // Se eventos não tinham cartões mas stats tinham, sintetiza cartões
        $cardsEvCount = 0;
        foreach ($eventos as $ev) {
            if (in_array($ev['tipo'] ?? '', ['cartao_amarelo', 'cartao_azul', 'cartao_vermelho'])) {
                $cardsEvCount++;
            }
        }
        if ($cardsEvCount === 0) {
            $statsCards = $this->db->fetchAll("
                SELECT ep.jogador_id, ep.time_id, ep.cartoes_amarelos, ep.cartoes_azuis, ep.cartoes_vermelhos
                FROM campeonato_estatisticas_partida ep
                WHERE ep.partida_id = ? AND (ep.cartoes_amarelos > 0 OR ep.cartoes_azuis > 0 OR ep.cartoes_vermelhos > 0)
            ", [$id]);
            foreach ($statsCards as $sc) {
                $jid = (int)$sc['jogador_id'];
                $tid = (int)$sc['time_id'];
                for ($c = 0; $c < (int)$sc['cartoes_amarelos']; $c++) {
                    $this->db->execute("INSERT INTO campeonato_eventos_partida (partida_id, jogador_id, time_id, tipo, minuto) VALUES (?, ?, ?, 'cartao_amarelo', 0)", [$id, $jid, $tid]);
                    $houveInsercao = true;
                }
                for ($c = 0; $c < (int)$sc['cartoes_azuis']; $c++) {
                    $this->db->execute("INSERT INTO campeonato_eventos_partida (partida_id, jogador_id, time_id, tipo, minuto) VALUES (?, ?, ?, 'cartao_azul', 0)", [$id, $jid, $tid]);
                    $houveInsercao = true;
                }
                for ($c = 0; $c < (int)$sc['cartoes_vermelhos']; $c++) {
                    $this->db->execute("INSERT INTO campeonato_eventos_partida (partida_id, jogador_id, time_id, tipo, minuto) VALUES (?, ?, ?, 'cartao_vermelho', 0)", [$id, $jid, $tid]);
                    $houveInsercao = true;
                }
            }
        }

        if ($houveInsercao) {
            $eventos = $this->db->fetchAll("
                SELECT ev.*,
                       COALESCE(j.nome, 'Atleta / Goleiro') AS jogador_nome,
                       COALESCE(j.nome, 'Atleta / Goleiro') AS nome_jogador,
                       ev.minuto * 60 AS tempo_segundos,
                       ja.nome AS nome_assistente
                FROM campeonato_eventos_partida ev
                LEFT JOIN jogadores j  ON j.id  = ev.jogador_id
                LEFT JOIN jogadores ja ON ja.id = ev.assist_por_jogador_id
                WHERE ev.partida_id = ?
                ORDER BY ev.minuto ASC, ev.id ASC
            ", [$id]);
        }

        // Monta mapa jogador->time a partir do elenco para corrigir time_id=0
        $jogadorTimeMap = [];
        foreach ($elenco as $j) {
            $jogadorTimeMap[(int)$j['jogador_id']] = (int)$j['time_id'];
        }

        // Resolve time_id=0 nos eventos
        foreach ($eventos as &$ev) {
            if ((int)$ev['time_id'] === 0) {
                $jogId = (int)$ev['jogador_id'];
                $ev['time_id'] = $jogadorTimeMap[$jogId] ?? $timeAId;
            }
        }
        unset($ev);

        http_response_code(200);
        echo json_encode([
            'partida' => $partida,
            'elenco'  => $elenco,
            'timeA'   => $timeA,
            'timeB'   => $timeB,
            'eventos' => $eventos,
        ], JSON_UNESCAPED_UNICODE);
    }

    public function editarPartida(int $id): void
    {
        $partida = $this->db->fetchOne("SELECT * FROM campeonato_partidas WHERE id = ?", [$id]);
        if (!$partida) throw new HttpError('Partida nÃ£o encontrada.', 404);

        $input   = $this->json();
        $placarA = (int)($input['placar_timeA'] ?? $partida['placar_timeA']);
        $placarB = (int)($input['placar_timeB'] ?? $partida['placar_timeB']);

        $timeAId = (int)$partida['timeA_id'];
        $timeBId = (int)$partida['timeB_id'];

        $this->db->execute(
            "UPDATE campeonato_partidas SET placar_timeA = ?, placar_timeB = ? WHERE id = ?",
            [$placarA, $placarB, $id]
        );

        if (isset($input['eventos'])) {
            $this->db->execute("DELETE FROM campeonato_eventos_partida WHERE partida_id = ?", [$id]);
            $this->db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id = ?", [$id]);

            $stats = [];
            foreach ($input['eventos'] as $e) {
                $jogId  = (int)($e['jogador_id'] ?? 0);
                $timeId = (int)($e['time_id'] ?? 0);
                if (!$jogId) continue;

                // Resolve time_id=0 â†’ usa timeA como fallback
                if ($timeId === 0) {
                    $timeId = $timeAId;
                }

                $minuto  = (int)floor((int)($e['tempo_segundos'] ?? 0) / 60);
                $assistId = !empty($e['assist_por_jogador_id']) ? (int)$e['assist_por_jogador_id'] : null;

                $this->db->execute("
                    INSERT INTO campeonato_eventos_partida
                        (partida_id, jogador_id, time_id, tipo, minuto, assist_por_jogador_id)
                    VALUES (?, ?, ?, ?, ?, ?)
                ", [$id, $jogId, $timeId, $e['tipo'] ?? 'gol', $minuto, $assistId]);

                $key = "{$jogId}_{$timeId}";
                if (!isset($stats[$key])) $stats[$key] = ['jogador_id' => $jogId, 'time_id' => $timeId, 'gols' => 0, 'assistencias' => 0];
                if (in_array($e['tipo'] ?? 'gol', ['gol', 'gol_contra'])) $stats[$key]['gols']++;

                if (($e['tipo'] ?? '') === 'cartao_amarelo') {
                    $stats[$key]['cartoes_amarelos'] = ($stats[$key]['cartoes_amarelos'] ?? 0) + 1;
                }
                if (($e['tipo'] ?? '') === 'cartao_vermelho') {
                    $stats[$key]['cartoes_vermelhos'] = ($stats[$key]['cartoes_vermelhos'] ?? 0) + 1;
                }
                if (($e['tipo'] ?? '') === 'cartao_azul') {
                    $stats[$key]['cartoes_azuis'] = ($stats[$key]['cartoes_azuis'] ?? 0) + 1;
                }

                if ($assistId) {
                    $aKey = "{$assistId}_{$timeId}";
                    if (!isset($stats[$aKey])) $stats[$aKey] = ['jogador_id' => $assistId, 'time_id' => $timeId, 'gols' => 0, 'assistencias' => 0, 'cartoes_amarelos' => 0, 'cartoes_vermelhos' => 0, 'cartoes_azuis' => 0];
                    $stats[$aKey]['assistencias']++;
                }
            }

            // Re-insere estatÃ­sticas dos jogadores dos elencos (para nÃ£o perder quem nÃ£o fez gol)
            $rodadaId = (int)$partida['rodada_id'];
            $elencoJogadores = $this->db->fetchAll("
                SELECT jogador_id, time_id FROM campeonato_rodada_elencos
                WHERE rodada_id = ? AND time_id IN (?, ?)
            ", [$rodadaId, $timeAId, $timeBId]);

            foreach ($elencoJogadores as $ej) {
                $jid = (int)$ej['jogador_id'];
                $tid = (int)$ej['time_id'];
                $key = "{$jid}_{$tid}";
                if (!isset($stats[$key])) {
                    $stats[$key] = ['jogador_id' => $jid, 'time_id' => $tid, 'gols' => 0, 'assistencias' => 0];
                }
            }

            // Calcula clean_sheet: time nÃ£o sofreu gol
            $csTimeA = ($placarB == 0) ? 1 : 0;
            $csTimeB = ($placarA == 0) ? 1 : 0;

            foreach ($stats as $s) {
                $cs = ($s['time_id'] === $timeAId) ? $csTimeA : $csTimeB;
                $ca = (int)($s['cartoes_amarelos'] ?? 0);
                $caz = (int)($s['cartoes_azuis'] ?? 0);
                $cv = (int)($s['cartoes_vermelhos'] ?? 0);
                $this->db->execute("
                    INSERT INTO campeonato_estatisticas_partida
                        (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet, cartoes_amarelos, cartoes_azuis, cartoes_vermelhos)
                    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
                    ON DUPLICATE KEY UPDATE gols = VALUES(gols), assistencias = VALUES(assistencias), clean_sheet = VALUES(clean_sheet), cartoes_amarelos = VALUES(cartoes_amarelos), cartoes_azuis = VALUES(cartoes_azuis), cartoes_vermelhos = VALUES(cartoes_vermelhos)
                ", [$id, $s['jogador_id'], $s['time_id'], $s['gols'], $s['assistencias'], $cs, $ca, $caz, $cv]);
            }
        }

        http_response_code(200);
        echo json_encode(['success' => true]);
    }

    public function deletarPartida(int $id): void
    {
        $partida = $this->db->fetchOne("SELECT id FROM campeonato_partidas WHERE id = ?", [$id]);
        if (!$partida) throw new HttpError('Partida nÃ£o encontrada.', 404);

        $this->db->execute("DELETE FROM campeonato_eventos_partida WHERE partida_id = ?", [$id]);
        $this->db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id = ?", [$id]);
        $this->db->execute("DELETE FROM campeonato_partidas WHERE id = ?", [$id]);

        http_response_code(200);
        echo json_encode(['success' => true, 'message' => 'Partida excluÃ­da.']);
    }

    public function partidasGlobais(): void
    {
        $campId = isset($_GET['campeonato_id']) ? (int)$_GET['campeonato_id'] : null;
        $where  = $campId ? "AND p.campeonato_id = {$campId}" : '';

        $partidas = $this->db->fetchAll("
            SELECT
                p.id AS partida_id, p.status,
                p.placar_timeA AS placarA, p.placar_timeB AS placarB,
                p.duracao_segundos,
                r.data,
                c.nome AS nome_competicao,
                t1.nome AS timeA_nome, t1.logo_url AS timeA_logo,
                t2.nome AS timeB_nome, t2.logo_url AS timeB_logo
            FROM campeonato_partidas p
            JOIN rodadas r ON r.id = p.rodada_id
            LEFT JOIN campeonatos c ON c.id = p.campeonato_id
            LEFT JOIN times t1 ON t1.id = p.timeA_id
            LEFT JOIN times t2 ON t2.id = p.timeB_id
            WHERE p.status = 'finalizada' {$where}
            ORDER BY r.data DESC, p.id DESC
            LIMIT 200
        ");

        http_response_code(200);
        echo json_encode($partidas, JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // SUBSTITUIÃ‡ÃƒO NA RODADA
    // POST /rodadas/:id/substituicao
    // body: { time_id, jogador_sai_id, jogador_entra_id }
    // =========================================================
    public function substituicao(int $id): void
    {
        $rodada = $this->getRodadaOr404($id);
        $input  = $this->json();

        $jogadorSaiId   = (int)($input['jogador_sai_id']   ?? 0);
        $jogadorEntraId = (int)($input['jogador_entra_id'] ?? 0);
        $timeId         = (int)($input['time_id']          ?? 0);

        if (!$jogadorSaiId || !$jogadorEntraId) {
            throw new HttpError('jogador_sai_id e jogador_entra_id sÃ£o obrigatÃ³rios.', 400);
        }

        // Rodada de campeonato â†’ altera campeonato_rodada_elencos
        if (!empty($rodada['campeonato_id'])) {
            $updated = $this->db->execute("
                UPDATE campeonato_rodada_elencos
                SET jogador_id = ?, is_capitao = 0, jogador_original_id = ?
                WHERE rodada_id = ? AND time_id = ? AND jogador_id = ?
            ", [$jogadorEntraId, $jogadorSaiId, $id, $timeId, $jogadorSaiId]);

            if ($updated === 0) {
                throw new HttpError('Jogador nÃ£o encontrado nessa rodada/time.', 404);
            }

            http_response_code(200);
            echo json_encode(['success' => true]);
            return;
        }

        // Rodada de liga â†’ altera rodada_times (fluxo antigo)
        $this->db->execute("
            UPDATE rodada_times
            SET jogador_id = ?
            WHERE rodada_id = ? AND jogador_id = ?
        ", [$jogadorEntraId, $id, $jogadorSaiId]);

        http_response_code(200);
        echo json_encode(['success' => true]);
    }

    // =========================================================
    // ELENCO DA RODADA (usado pelo useElencoRodada)
    // GET /rodadas/:id/elenco
    //
    // LÃ³gica:
    // 1. Busca a rodada para saber o campeonato_id
    // 2. Se for rodada de campeonato:
    //    a. Se campeonato_rodada_elencos ainda estÃ¡ vazio para essa rodada,
    //       copia automaticamente do campeonato_elencos (elenco base)
    //    b. Retorna campeonato_rodada_elencos (jÃ¡ com substituiÃ§Ãµes aplicadas)
    // 3. Se for rodada de liga: retorna rodada_times (fluxo antigo)
    // =========================================================
    public function elenco(int $id): void
    {
        $rodada = $this->getRodadaOr404($id);

        // ---- RODADA DE CAMPEONATO ----
        if (!empty($rodada['campeonato_id'])) {
            $campId = (int)$rodada['campeonato_id'];

            // Verifica se jÃ¡ existe elenco para essa rodada
            $count = $this->db->fetchOne(
                "SELECT COUNT(*) AS c FROM campeonato_rodada_elencos WHERE rodada_id = ?",
                [$id]
            );

            // Se vazio, copia o elenco para essa rodada
            if ((int)$count['c'] === 0) {

                // Tenta primeiro campeonato_elencos (fonte preferida)
                $elencoBase = $this->db->fetchAll("
                    SELECT time_id, jogador_id, is_capitao, is_pe_de_rato
                    FROM campeonato_elencos
                    WHERE campeonato_id = ?
                ", [$campId]);

                // Fallback: busca de time_jogadores (times inscritos no campeonato)
                if (empty($elencoBase)) {
                    $elencoBase = $this->db->fetchAll("
                        SELECT tj.time_id, tj.jogador_id,
                               tj.is_capitao, tj.is_pe_de_rato
                        FROM time_jogadores tj
                        JOIN campeonato_times ct ON ct.time_id = tj.time_id
                        WHERE ct.campeonato_id = ?
                    ", [$campId]);
                }

                foreach ($elencoBase as $item) {
                    $this->db->execute(
                        "INSERT INTO campeonato_rodada_elencos (rodada_id, time_id, jogador_id, is_capitao)
                         VALUES (?, ?, ?, ?)",
                        [$id, $item['time_id'], $item['jogador_id'], $item['is_capitao'] ?? 0]
                    );
                }
            }

            // Retorna elenco da rodada com dados completos
            $elenco = $this->db->fetchAll("
                SELECT
                    cre.id        AS vinculo_id,
                    cre.time_id,
                    t.nome        AS nome_time,
                    t.logo_url    AS logo_time,
                    cre.jogador_id,
                    j.nome        AS nome_jogador,
                    j.posicao,
                    j.nivel,
                    j.foto_url,
                    cre.is_capitao,
                    COALESCE(ce.is_pe_de_rato, 0) AS is_pe_de_rato
                FROM campeonato_rodada_elencos cre
                JOIN times t   ON t.id = cre.time_id
                JOIN jogadores j ON j.id = cre.jogador_id
                LEFT JOIN campeonato_elencos ce
                    ON ce.campeonato_id = ? AND ce.time_id = cre.time_id AND ce.jogador_id = cre.jogador_id
                WHERE cre.rodada_id = ?
                ORDER BY t.nome ASC, j.nome ASC
            ", [$campId, $id]);

            http_response_code(200);
            $this->addCartoesRodada($elenco, $id);
            echo json_encode($elenco, JSON_UNESCAPED_UNICODE);
            return;
        }

        // ---- RODADA DE LIGA (fluxo antigo) ----
        $elenco = $this->db->fetchAll("
            SELECT
                rt.id         AS vinculo_id,
                rt.numero_time AS time_id,
                rt.nome_time,
                NULL          AS logo_time,
                j.id          AS jogador_id,
                j.nome        AS nome_jogador,
                j.posicao,
                j.nivel,
                j.foto_url,
                0             AS is_capitao,
                0             AS is_pe_de_rato
            FROM rodada_times rt
            JOIN jogadores j ON j.id = rt.jogador_id
            WHERE rt.rodada_id = ?
            ORDER BY rt.numero_time ASC, j.nome ASC
        ", [$id]);

        http_response_code(200);
        $this->addCartoesRodada($elenco, $id);
        echo json_encode($elenco, JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // HELPERS
    // =========================================================

    private function addCartoesRodada(array &$elenco, int $rodadaId): void
    {
        $cartoesAcumulados = $this->db->fetchAll("
            SELECT ep.jogador_id, 
                   SUM(COALESCE(ep.cartoes_amarelos, 0)) as total_amarelos,
                   SUM(COALESCE(ep.cartoes_azuis, 0)) as total_azuis,
                   SUM(COALESCE(ep.cartoes_vermelhos, 0)) as total_vermelhos
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas p ON p.id = ep.partida_id
            WHERE p.rodada_id = ?
            GROUP BY ep.jogador_id
        ", [$rodadaId]);

        $cartoesMap = [];
        foreach ($cartoesAcumulados as $c) {
            $cartoesMap[(int)$c['jogador_id']] = $c;
        }

        foreach ($elenco as &$j) {
            $jid = (int)$j['jogador_id'];
            $j['cartoes_amarelos_rodada']  = (int)($cartoesMap[$jid]['total_amarelos'] ?? 0);
            $j['cartoes_azuis_rodada']     = (int)($cartoesMap[$jid]['total_azuis'] ?? 0);
            $j['cartoes_vermelhos_rodada'] = (int)($cartoesMap[$jid]['total_vermelhos'] ?? 0);
        }
    }

    private function getRodadaOr404(int $id): array
    {
        $rodada = $this->db->fetchOne("SELECT * FROM rodadas WHERE id = ?", [$id]);
        if (!$rodada) throw new HttpError('Rodada nÃ£o encontrada.', 404);
        return $rodada;
    }

    private function formatRodada(array $r): array
    {
        return [
            'id'                 => (int)$r['id'],
            'liga_id'            => $r['liga_id'] ? (int)$r['liga_id'] : null,
            'campeonato_id'      => $r['campeonato_id'] ? (int)$r['campeonato_id'] : null,
            'data'               => $r['data'],
            'status'             => $r['status'] ?? 'aberta',
            'num_times'          => isset($r['num_times']) ? (int)$r['num_times'] : 4,
            'jogadores_por_time' => isset($r['jogadores_por_time']) ? (int)$r['jogadores_por_time'] : 5,
            'config_times'       => !empty($r['config_times']) ? (is_string($r['config_times']) ? json_decode($r['config_times'], true) : $r['config_times']) : null,
        ];
    }

    // =========================================================
    // AVANÃ‡O AUTOMÃTICO DO VENCEDOR NO MATA-MATA
    // =========================================================

    private function avancarVencedorMataMata(array $partida, int $placarA, int $placarB, ?int $penA, ?int $penB): void
    {
        $campeonatoId = (int)$partida['campeonato_id'];
        $faseMata     = $partida['fase_mata_mata'] ?? '';
        $bracket      = strtolower($partida['bracket'] ?? 'upper');
        $ordem        = (int)($partida['ordem_confronto'] ?? 0);
        $timeAId      = (int)$partida['timeA_id'];
        $timeBId      = (int)$partida['timeB_id'];

        // Determinar vencedor e perdedor
        if ($placarA > $placarB) {
            $vencedorId = $timeAId;
            $perdedorId = $timeBId;
        } elseif ($placarB > $placarA) {
            $vencedorId = $timeBId;
            $perdedorId = $timeAId;
        } elseif ($penA !== null && $penB !== null && $penA > $penB) {
            $vencedorId = $timeAId;
            $perdedorId = $timeBId;
        } elseif ($penA !== null && $penB !== null && $penB > $penA) {
            $vencedorId = $timeBId;
            $perdedorId = $timeAId;
        } else {
            // Empate sem penaltis â€” nÃ£o Ã© possÃ­vel avanÃ§ar
            return;
        }

        // ConfiguraÃ§Ãµes do campeonato
        $camp = $this->db->fetchOne(
            "SELECT tem_repescagem, tem_terceiro_lugar FROM campeonatos WHERE id = ?",
            [$campeonatoId]
        );
        $temRepescagem    = (bool)($camp['tem_repescagem'] ?? false);
        $temTerceiroLugar = (bool)($camp['tem_terceiro_lugar'] ?? false);

        // â”€â”€ Double Elimination (Repescagem) â”€â”€
        if ($temRepescagem) {
            if ($faseMata === 'semifinal' && $bracket === 'upper') {
                // Vencedor â†’ grand_final timeA
                $this->colocarTimeNoSlot($campeonatoId, 'grand_final', 'upper', $vencedorId, 'timeA_id');
                // Perdedor â†’ lower_r2 timeB (enfrenta vencedor do lower_r1)
                $this->colocarTimeNoSlot($campeonatoId, 'lower_r2', 'lower', $perdedorId, 'timeB_id');
            } elseif ($faseMata === 'lower_r1' && $bracket === 'lower') {
                // Vencedor â†’ lower_r2 timeA
                $this->colocarTimeNoSlot($campeonatoId, 'lower_r2', 'lower', $vencedorId, 'timeA_id');
            } elseif ($faseMata === 'lower_r2' && $bracket === 'lower') {
                // Vencedor â†’ grand_final timeB
                $this->colocarTimeNoSlot($campeonatoId, 'grand_final', 'upper', $vencedorId, 'timeB_id');
            }
            // grand_final: sem avanÃ§o
            return;
        }

        // â”€â”€ Single Elimination â”€â”€

        if ($faseMata === 'quartas') {
            // Buscar todas as semifinais ordenadas
            $semis = $this->db->fetchAll(
                "SELECT id, ordem_confronto, timeA_id, timeB_id FROM campeonato_partidas
                 WHERE campeonato_id = ? AND fase = 'mata_mata' AND fase_mata_mata = 'semifinal'
                 ORDER BY ordem_confronto ASC",
                [$campeonatoId]
            );

            // quartas 1,2 â†’ primeira semi; quartas 3,4 â†’ segunda semi
            $semiIdx = ($ordem <= 2) ? 0 : 1;
            $slot    = ($ordem % 2 === 1) ? 'timeA_id' : 'timeB_id';

            if (isset($semis[$semiIdx])) {
                $this->db->execute(
                    "UPDATE campeonato_partidas SET {$slot} = ? WHERE id = ?",
                    [$vencedorId, (int)$semis[$semiIdx]['id']]
                );
            }

        } elseif ($faseMata === 'semifinal') {
            // Vencedor â†’ final
            $final = $this->db->fetchOne(
                "SELECT id, timeA_id, timeB_id FROM campeonato_partidas
                 WHERE campeonato_id = ? AND fase = 'mata_mata' AND fase_mata_mata = 'final'
                 ORDER BY ordem_confronto ASC LIMIT 1",
                [$campeonatoId]
            );

            if ($final) {
                $slot = empty($final['timeA_id']) ? 'timeA_id' : 'timeB_id';
                $this->db->execute(
                    "UPDATE campeonato_partidas SET {$slot} = ? WHERE id = ?",
                    [$vencedorId, (int)$final['id']]
                );
            }

            // Terceiro lugar: perdedores das semis
            if ($temTerceiroLugar) {
                $tc = $this->db->fetchOne(
                    "SELECT id, timeA_id, timeB_id FROM campeonato_partidas
                     WHERE campeonato_id = ? AND fase = 'mata_mata' AND fase_mata_mata = 'terceiro_lugar'
                     LIMIT 1",
                    [$campeonatoId]
                );
                if ($tc) {
                    $slot = empty($tc['timeA_id']) ? 'timeA_id' : 'timeB_id';
                    $this->db->execute(
                        "UPDATE campeonato_partidas SET {$slot} = ? WHERE id = ?",
                        [$perdedorId, (int)$tc['id']]
                    );
                }
            }
        }
        // final / terceiro_lugar: sem avanÃ§o necessÃ¡rio
    }

    /**
     * Coloca um time em um slot de uma partida de mata-mata buscando por fase_mata_mata + bracket.
     */
    private function colocarTimeNoSlot(int $campeonatoId, string $faseMata, string $bracket, int $timeId, string $coluna): void
    {
        $this->db->execute("
            UPDATE campeonato_partidas
            SET {$coluna} = ?
            WHERE campeonato_id = ? AND fase = 'mata_mata' AND fase_mata_mata = ? AND bracket = ?
            LIMIT 1
        ", [$timeId, $campeonatoId, $faseMata, $bracket]);
    }

    private function json(): array
    {
        return json_decode(file_get_contents('php://input'), true) ?? [];
    }
}
