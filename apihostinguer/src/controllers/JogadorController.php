<?php
/**
 * Controller de Jogadores
 * Arquivo: src/controllers/JogadorController.php
 *
 * Rotas:
 *   GET    /jogadores              → Lista todos (suporta ?posicao=goleiro)
 *   GET    /jogadores/{id}         → Detalhes com times vinculados
 *   POST   /jogadores              → Criar
 *   PUT    /jogadores/{id}         → Editar completo
 *   PUT    /jogadores/{id}/details → Editar parcial: nivel, joga_recuado
 *   DELETE /jogadores/{id}         → Deletar
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/Pontos.php';
require_once __DIR__ . '/../services/VinculacaoJogadorService.php';
require_once __DIR__ . '/../services/XpCarreiraService.php';

class JogadorController
{
    private $db;

    public function __construct(?Database $db = null)
    {
        $this->db = $db ?? Database::getInstance();
    }

    // =========================================================
    // GET /jogadores
    // Suporta ?posicao=goleiro para filtrar por posição
    // =========================================================
    public function index(): void
    {
        $where  = [];
        $params = [];

        if (!empty($_GET['posicao'])) {
            $where[]  = "j.posicao = ?";
            $params[] = $_GET['posicao'];
        }

        $vinculacaoService = new VinculacaoJogadorService($this->db);
        $hasNome = $vinculacaoService->hasUsuariosNomeColumn();
        $usuarioNomeSelect = $hasNome ? 'u.nome AS usuarioNome,' : 'NULL AS usuarioNome,';

        $sql = "
            SELECT
                j.id, j.nome, j.posicao, j.nivel,
                j.joga_recuado AS jogarRecuado,
                j.foto_url     AS fotoUrl,
                j.avatar_url   AS avatarUrl,
                j.usuario_id   AS usuarioId,
                u.username     AS usuarioUsername,
                {$usuarioNomeSelect}
                u.role         AS usuarioRole,
                CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS temContaAtiva,
                c.id           AS conviteId,
                c.expira_em    AS conviteExpiraEm,
                c.role         AS conviteRole
            FROM jogadores j
            LEFT JOIN usuarios u ON u.id = j.usuario_id
            LEFT JOIN convites c ON c.jogador_id = j.id AND c.usado = 0 AND c.expira_em > NOW()
        ";

        if ($where) {
            $sql .= " WHERE " . implode(' AND ', $where);
        }

        $sql .= " ORDER BY j.nome ASC";

        $jogadores = $this->db->fetchAll($sql, $params);

        // Carrega codigos ativos e solicitacoes pendentes de vinculacao (se admin)
        $authUser = $_REQUEST['authUser'] ?? null;
        $isAdmin = ($authUser['role'] ?? '') === 'admin';
        $codigosMap = [];
        $solicitacoesMap = [];

        if ($isAdmin) {
            try {
                $codRows = $this->db->fetchAll("
                    SELECT jogador_id, codigo_dica, expira_em
                    FROM jogador_codigos_vinculacao
                    WHERE usado_em IS NULL AND revogado_em IS NULL AND expira_em > NOW()
                    ORDER BY id ASC
                ");
                foreach ($codRows as $cr) {
                    $codigosMap[(int)$cr['jogador_id']] = [
                        'ativo'     => true,
                        'dica'      => $cr['codigo_dica'],
                        'expira_em' => $cr['expira_em'],
                    ];
                }

                $nomeCol = $hasNome ? 'u.nome AS usuario_nome,' : 'NULL AS usuario_nome,';
                $solRows = $this->db->fetchAll("
                    SELECT s.id, s.jogador_id, s.usuario_id, s.modo_autorizacao, s.canal_envio,
                           s.destino_mascarado, s.expira_em, u.username AS usuario_username, {$nomeCol}
                           s.criado_em
                    FROM jogador_vinculacao_solicitacoes s
                    JOIN usuarios u ON u.id = s.usuario_id
                    WHERE s.status = 'pendente' AND s.expira_em > NOW()
                    ORDER BY s.id ASC
                ");
                foreach ($solRows as $sr) {
                    $solicitacoesMap[(int)$sr['jogador_id']] = [
                        'id'                => (int)$sr['id'],
                        'usuario_id'        => (int)$sr['usuario_id'],
                        'usuario_username'  => $sr['usuario_username'],
                        'usuario_nome'      => $sr['usuario_nome'] ?: $sr['usuario_username'],
                        'modo_autorizacao'  => $sr['modo_autorizacao'],
                        'canal_envio'       => $sr['canal_envio'],
                        'destino_mascarado' => $sr['destino_mascarado'],
                        'expira_em'         => $sr['expira_em'],
                    ];
                }
            } catch (Throwable $e) {
                // Fallback seguro caso tabelas de vinculacao ainda nao tenham sido migradas
            }
        }

        $result = array_map(function ($j) use ($codigosMap, $solicitacoesMap, $isAdmin) {
            $jid = (int) $j['id'];
            $hasAccount = !empty($j['usuarioId']);
            $hasConvite = !$hasAccount && !empty($j['conviteId']);
            $statusAcesso = $hasAccount
                ? 'ativo'
                : ($hasConvite ? 'convite_pendente' : 'sem_acesso');

            return [
                'id'           => $jid,
                'nome'         => $j['nome'],
                'posicao'      => $j['posicao'],
                'nivel'        => (int) $j['nivel'],
                'jogarRecuado' => (bool) $j['jogarRecuado'],
                'joga_recuado' => (bool) $j['jogarRecuado'],
                'fotoUrl'      => $j['fotoUrl'],
                'foto_url'     => $j['fotoUrl'],
                'avatarUrl'    => $j['avatarUrl'],
                'usuarioId'    => $hasAccount ? (int) $j['usuarioId'] : null,
                'usuario_id'   => $hasAccount ? (int) $j['usuarioId'] : null,
                'status_acesso'    => $statusAcesso,
                'convite_pendente' => $hasConvite,
                'convite_expira_em'=> $hasConvite ? $j['conviteExpiraEm'] : null,
                'codigo_vinculacao_ativo' => $isAdmin ? ($codigosMap[$jid] ?? null) : null,
                'solicitacao_pendente'    => $isAdmin ? ($solicitacoesMap[$jid] ?? null) : null,
                'usuario'      => $hasAccount ? [
                    'id'              => (int) $j['usuarioId'],
                    'username'        => $j['usuarioUsername'],
                    'nome'            => $j['usuarioNome'] ?: $j['usuarioUsername'],
                    'role'            => $j['usuarioRole'],
                    'tem_conta_ativa' => (bool) $j['temContaAtiva'],
                ] : null,
            ];
        }, $jogadores);

        http_response_code(200);
        echo json_encode($result, JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // GET /jogadores/{id}
    // =========================================================
    public function show(int $id): void
    {
        $vinculacaoService = new VinculacaoJogadorService($this->db);
        $hasNome = $vinculacaoService->hasUsuariosNomeColumn();
        $usuarioNomeSelect = $hasNome ? 'u.nome AS usuarioNome,' : 'NULL AS usuarioNome,';

        $jogador = $this->db->fetchOne("
            SELECT
                j.id, j.nome, j.posicao, j.nivel,
                j.joga_recuado AS jogarRecuado,
                j.foto_url     AS fotoUrl,
                j.avatar_url   AS avatarUrl,
                j.usuario_id   AS usuarioId,
                u.username     AS usuarioUsername,
                {$usuarioNomeSelect}
                u.role         AS usuarioRole,
                CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS temContaAtiva,
                c.id           AS conviteId,
                c.expira_em    AS conviteExpiraEm
            FROM jogadores j
            LEFT JOIN usuarios u ON u.id = j.usuario_id
            LEFT JOIN convites c ON c.jogador_id = j.id AND c.usado = 0 AND c.expira_em > NOW()
            WHERE j.id = ?
        ", [$id]);

        if (!$jogador) {
            throw new HttpError('Jogador não encontrado.', 404);
        }

        $times = $this->db->fetchAll("
            SELECT
                t.id, t.nome,
                t.logo_url      AS logoUrl,
                tj.is_capitao   AS isCapitao,
                tj.is_pe_de_rato AS isPeDeRato
            FROM time_jogadores tj
            JOIN times t ON t.id = tj.time_id
            WHERE tj.jogador_id = ?
            ORDER BY t.nome ASC
        ", [$id]);

        $timesFormatados = array_map(fn($t) => [
            'id'         => (int) $t['id'],
            'nome'       => $t['nome'],
            'logoUrl'    => $t['logoUrl'],
            'logo_url'   => $t['logoUrl'],
            'isCapitao'  => (bool) $t['isCapitao'],
            'isPeDeRato' => (bool) $t['isPeDeRato'],
        ], $times);

        $hasAccount = !empty($jogador['usuarioId']);
        $hasConvite = !$hasAccount && !empty($jogador['conviteId']);
        $statusAcesso = $hasAccount
            ? 'ativo'
            : ($hasConvite ? 'convite_pendente' : 'sem_acesso');

        http_response_code(200);
        echo json_encode([
            'id'           => (int) $jogador['id'],
            'nome'         => $jogador['nome'],
            'posicao'      => $jogador['posicao'],
            'nivel'        => (int) $jogador['nivel'],
            'jogarRecuado' => (bool) $jogador['jogarRecuado'],
            'joga_recuado' => (bool) $jogador['jogarRecuado'],
            'fotoUrl'      => $jogador['fotoUrl'],
            'foto_url'     => $jogador['fotoUrl'],
            'avatarUrl'    => $jogador['avatarUrl'],
            'usuarioId'    => $hasAccount ? (int) $jogador['usuarioId'] : null,
            'usuario_id'   => $hasAccount ? (int) $jogador['usuarioId'] : null,
            'status_acesso'    => $statusAcesso,
            'convite_pendente' => $hasConvite,
            'convite_expira_em'=> $hasConvite ? $jogador['conviteExpiraEm'] : null,
            'usuario'      => $hasAccount ? [
                'id'              => (int) $jogador['usuarioId'],
                'username'        => $jogador['usuarioUsername'],
                'nome'            => $jogador['usuarioNome'] ?: $jogador['usuarioUsername'],
                'role'            => $jogador['usuarioRole'],
                'tem_conta_ativa' => (bool) $jogador['temContaAtiva'],
            ] : null,
            'times'        => $timesFormatados,
        ], JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // POST /jogadores
    // =========================================================
    public function store(): void
    {
        $input = $this->getJsonInput();

        if (empty($input['nome'])) {
            throw new HttpError('Nome é obrigatório.', 400);
        }

        if (empty($input['posicao']) || !in_array($input['posicao'], ['linha', 'goleiro'])) {
            throw new HttpError('Posição inválida. Use "linha" ou "goleiro".', 400);
        }

        // Verifica se nome já existe
        $existing = $this->db->fetchOne('SELECT id FROM jogadores WHERE nome = ? LIMIT 1', [$input['nome']]);
        if ($existing) {
            throw new HttpError('Já existe um jogador com este nome.', 409);
        }

        $nivel       = isset($input['nivel']) ? max(0, min(10, (int) $input['nivel'])) : 5;
        $jogaRecuado = !empty($input['joga_recuado']) || !empty($input['jogarRecuado']);
        $fotoUrl     = $input['foto_url'] ?? $input['fotoUrl'] ?? null;

        // Segurança: nunca vincula conta arbitrariamente na criação do jogador
        $this->db->execute(
            'INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, foto_url, usuario_id) VALUES (?, ?, ?, ?, ?, NULL)',
            [$input['nome'], $input['posicao'], $nivel, $jogaRecuado ? 1 : 0, $fotoUrl]
        );

        $newId = (int) $this->db->lastInsertId();

        http_response_code(201);
        echo json_encode([
            'id'               => $newId,
            'nome'             => $input['nome'],
            'posicao'          => $input['posicao'],
            'nivel'            => $nivel,
            'jogarRecuado'     => $jogaRecuado,
            'joga_recuado'     => $jogaRecuado,
            'fotoUrl'          => $fotoUrl,
            'foto_url'         => $fotoUrl,
            'avatarUrl'        => null,
            'usuarioId'        => null,
            'usuario_id'       => null,
            'status_acesso'    => 'sem_acesso',
            'convite_pendente' => false,
            'usuario'          => null,
        ], JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // PUT /jogadores/{id} — edição controlada (admin ou próprio dono)
    // =========================================================
    public function update(int $id, ?array $inputOverride = null): void
    {
        $authUser = $_REQUEST['authUser'] ?? null;
        if (!$authUser || empty($authUser['userId'])) {
            throw new HttpError('Não autorizado.', 401);
        }

        $jogador = $this->db->fetchOne('SELECT id, usuario_id, foto_url FROM jogadores WHERE id = ?', [$id]);
        if (!$jogador) {
            throw new HttpError('Jogador não encontrado.', 404);
        }

        $isAdmin = ($authUser['role'] ?? '') === 'admin';
        $isOwner = !empty($jogador['usuario_id']) && (int)$jogador['usuario_id'] === (int)$authUser['userId'];

        if (!$isAdmin && !$isOwner) {
            throw new HttpError('Sem permissão para editar este jogador.', 403);
        }

        $input = $inputOverride ?? $this->getJsonInput();
        $storedUsuarioId = ($jogador['usuario_id'] !== null && $jogador['usuario_id'] !== '')
            ? (int)$jogador['usuario_id']
            : null;

        // Compatibilidade segura: aceita usuario_id/usuarioId apenas quando identico ao valor atual (ignora);
        // qualquer tentativa de vincular, desvincular ou trocar o vinculo retorna HTTP 403.
        self::assertCompatibleUsuarioId($input, $storedUsuarioId);

        $fields = [];
        $params = [];
        $fotoAlterada = false;

        if (isset($input['nome'])) {
            $fields[] = 'nome = ?';
            $params[] = trim((string)$input['nome']);
        }

        if (isset($input['foto_url']) || isset($input['fotoUrl'])) {
            $novaFoto = $input['foto_url'] ?? $input['fotoUrl'];
            $fotoAlterada = $novaFoto !== ($jogador['foto_url'] ?? null);
            $fields[] = 'foto_url = ?';
            $params[] = $novaFoto;
        }

        // Campos técnicos exclusivos de administrador
        if ($isAdmin) {
            if (isset($input['posicao'])) {
                if (!in_array($input['posicao'], ['linha', 'goleiro'])) {
                    throw new HttpError('Posição inválida.', 400);
                }
                $fields[] = 'posicao = ?';
                $params[] = $input['posicao'];
            }

            if (isset($input['nivel'])) {
                $fields[] = 'nivel = ?';
                $params[] = max(0, min(10, (int) $input['nivel']));
            }

            if (isset($input['joga_recuado']) || isset($input['jogarRecuado'])) {
                $val      = $input['joga_recuado'] ?? $input['jogarRecuado'];
                $fields[] = 'joga_recuado = ?';
                $params[] = $val ? 1 : 0;
            }
        } elseif (
            isset($input['posicao']) ||
            isset($input['nivel']) ||
            isset($input['joga_recuado']) ||
            isset($input['jogarRecuado'])
        ) {
            throw new HttpError('Apenas administradores podem alterar atributos técnicos.', 403);
        }

        if (empty($fields)) {
            throw new HttpError('Nenhum campo para atualizar.', 400);
        }

        $params[] = $id;
        $this->db->execute('UPDATE jogadores SET ' . implode(', ', $fields) . ' WHERE id = ?', $params);

        if ($fotoAlterada) {
            try {
                $this->db->execute(
                    'UPDATE jogador_vestiario_config SET foto_fundo_removido = 0, foto_recortada_url = NULL WHERE jogador_id = ?',
                    [$id]
                );
            } catch (Throwable $ignore) {
                // Bancos de teste isolados podem não ter a tabela auxiliar do Vestiário
            }
        }

        $updated = $this->db->fetchOne("
            SELECT j.*, u.role AS usuarioRole,
                   CASE WHEN u.id IS NOT NULL THEN 1 ELSE 0 END AS temContaAtiva
            FROM jogadores j
            LEFT JOIN usuarios u ON u.id = j.usuario_id
            WHERE j.id = ?
        ", [$id]);

        http_response_code(200);
        echo json_encode([
            'id'           => (int) $updated['id'],
            'nome'         => $updated['nome'],
            'posicao'      => $updated['posicao'],
            'nivel'        => (int) $updated['nivel'],
            'jogarRecuado' => (bool) $updated['joga_recuado'],
            'joga_recuado' => (bool) $updated['joga_recuado'],
            'fotoUrl'      => $updated['foto_url'],
            'foto_url'     => $updated['foto_url'],
            'avatarUrl'    => $updated['avatar_url'],
            'usuarioId'    => $updated['usuario_id'] ? (int) $updated['usuario_id'] : null,
            'usuario'      => $updated['usuario_id'] ? [
                'role'            => $updated['usuarioRole'],
                'tem_conta_ativa' => (bool) $updated['temContaAtiva'],
            ] : null,
        ], JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // PUT /jogadores/{id}/details — edição parcial
    // =========================================================
    public function updateDetails(int $id): void
    {
        $this->update($id);
    }

    // =========================================================
    // DELETE /jogadores/{id}
    // =========================================================
    public function destroy(int $id): void
    {
        $jogador = $this->db->fetchOne('SELECT id, nome FROM jogadores WHERE id = ?', [$id]);
        if (!$jogador) {
            throw new HttpError('Jogador não encontrado.', 404);
        }

        $this->db->beginTransaction();
        try {
            // Remove registros dependentes antes de deletar o jogador
            $this->db->execute('DELETE FROM time_jogadores WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM campeonato_estatisticas_partida WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM campeonato_vencedores WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM campeonato_premios WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM premios_rodada WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM convites WHERE jogador_id = ?', [$id]);
            $this->db->execute('DELETE FROM jogadores WHERE id = ?', [$id]);

            $this->db->commit();
        } catch (\Exception $e) {
            $this->db->rollBack();
            throw $e;
        }

        http_response_code(200);
        echo json_encode(['success' => true, 'nome' => $jogador['nome']], JSON_UNESCAPED_UNICODE);
    }


    // =========================================================
    // GET /jogadores/{id}/perfil-completo
    // =========================================================
    public function perfilCompleto(int $id): void
    {
        // Dados básicos do jogador
        $jogador = $this->db->fetchOne("
            SELECT id, nome, posicao, nivel, joga_recuado, foto_url, avatar_url
            FROM jogadores WHERE id = ?
        ", [$id]);

        if (!$jogador) throw new HttpError('Jogador não encontrado.', 404);

        // Totais históricos
        $totais = $this->db->fetchOne("
            SELECT
                COUNT(DISTINCT ep.partida_id)  AS jogos,
                COALESCE(SUM(ep.gols), 0)      AS gols,
                COALESCE(SUM(ep.assistencias), 0) AS assists,
                COALESCE(SUM(ep.clean_sheet), 0)  AS clean_sheets
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id AND cp.status = 'finalizada'
            WHERE ep.jogador_id = ?
        ", [$id]);

        // Desempenho (V/E/D)
        $desempenho = $this->db->fetchOne("
            SELECT
                SUM(CASE WHEN (ep.time_id=cp.timeA_id AND cp.placar_timeA>cp.placar_timeB)
                              OR (ep.time_id=cp.timeB_id AND cp.placar_timeB>cp.placar_timeA)
                         THEN 1 ELSE 0 END) AS vitorias,
                SUM(CASE WHEN cp.placar_timeA=cp.placar_timeB THEN 1 ELSE 0 END) AS empates,
                SUM(CASE WHEN (ep.time_id=cp.timeA_id AND cp.placar_timeA<cp.placar_timeB)
                              OR (ep.time_id=cp.timeB_id AND cp.placar_timeB<cp.placar_timeA)
                         THEN 1 ELSE 0 END) AS derrotas
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id AND cp.status = 'finalizada'
            WHERE ep.jogador_id = ?
        ", [$id]);

        // Títulos
        $titulos = $this->db->fetchAll("
            SELECT c.id, c.nome, c.formato
            FROM campeonato_vencedores cv
            JOIN campeonatos c ON c.id = cv.campeonato_id
            WHERE cv.jogador_id = ?
            ORDER BY c.id DESC
        ", [$id]);

        // Prêmios (mvp, artilheiro, garcom, pe_de_rato)
        $premiosCamp = $this->db->fetchAll("
            SELECT tipo_premio, c.nome AS campeonato_nome
            FROM campeonato_premios cp2
            JOIN campeonatos c ON c.id = cp2.campeonato_id
            WHERE cp2.jogador_id = ?
        ", [$id]);

        $premiosRodada = $this->db->fetchAll("
            SELECT tipo_premio
            FROM premios_rodada
            WHERE jogador_id = ?
        ", [$id]);

        // Merge todos os prêmios num array único
        $todosPrems = array_merge(
            array_map(fn($p) => ['tipo_premio' => $p['tipo_premio'], 'origem' => 'campeonato'], $premiosCamp),
            array_map(fn($p) => ['tipo_premio' => $p['tipo_premio'], 'origem' => 'rodada'], $premiosRodada)
        );

        // MVPs semanais (rodada) — reconhece 'mvp' e 'mvp_rodada' sem duplicidade
        $mvpsSemanais = count(array_filter($premiosRodada, fn($p) => in_array($p['tipo_premio'], ['mvp', 'mvp_rodada'], true)));

        // Melhor dupla legada (mantida para compatibilidade)
        $melhorDupla = $this->db->fetchOne("
            SELECT j2.nome, COUNT(*) AS total
            FROM campeonato_estatisticas_partida ep1
            JOIN campeonato_estatisticas_partida ep2
                ON ep2.partida_id = ep1.partida_id
               AND ep2.time_id    = ep1.time_id
               AND ep2.jogador_id <> ep1.jogador_id
            JOIN campeonato_partidas cp ON cp.id = ep1.partida_id AND cp.status = 'finalizada'
            JOIN jogadores j2 ON j2.id = ep2.jogador_id
            WHERE ep1.jogador_id = ?
            GROUP BY ep2.jogador_id, j2.nome
            ORDER BY total DESC
            LIMIT 1
        ", [$id]);

        // ── HISTÓRICO OFICIAL DE PARCERIAS DO VESTIÁRIO ──
        // 1. Partidas, Gols, Vitórias, Empates e Derrotas compartilhadas na mesma equipe
        $parceirosStats = $this->db->fetchAll("
            SELECT 
                j2.id, j2.nome, j2.foto_url,
                COUNT(DISTINCT ep1.partida_id) AS partidas_juntos,
                SUM(ep1.gols + ep2.gols) AS gols_juntos,
                SUM(CASE WHEN (ep1.time_id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB) 
                           OR (ep1.time_id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA) 
                         THEN 1 ELSE 0 END) AS vitorias_juntos,
                SUM(CASE WHEN cp.placar_timeA = cp.placar_timeB THEN 1 ELSE 0 END) AS empates_juntos,
                SUM(CASE WHEN (ep1.time_id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB) 
                           OR (ep1.time_id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA) 
                         THEN 1 ELSE 0 END) AS derrotas_juntos
            FROM campeonato_estatisticas_partida ep1
            JOIN campeonato_estatisticas_partida ep2 
                ON ep2.partida_id = ep1.partida_id 
               AND ep2.time_id = ep1.time_id 
               AND ep2.jogador_id <> ep1.jogador_id
            JOIN campeonato_partidas cp ON cp.id = ep1.partida_id AND cp.status = 'finalizada'
            JOIN jogadores j2 ON j2.id = ep2.jogador_id
            WHERE ep1.jogador_id = ?
            GROUP BY j2.id, j2.nome, j2.foto_url
        ", [$id]);

        // 2. Assistências registradas entre si (A para B + B para A)
        $assistsStats = $this->db->fetchAll("
            SELECT 
                j2.id, j2.nome, j2.foto_url,
                COUNT(*) AS total_assists
            FROM campeonato_eventos_partida ev
            JOIN campeonato_partidas cp ON cp.id = ev.partida_id AND cp.status = 'finalizada'
            JOIN jogadores j2 ON j2.id = (CASE WHEN ev.jogador_id = ? THEN ev.assist_por_jogador_id ELSE ev.jogador_id END)
            WHERE ev.tipo = 'gol'
              AND ev.assist_por_jogador_id IS NOT NULL
              AND (
                  (ev.jogador_id = ? AND ev.assist_por_jogador_id <> ?)
                  OR
                  (ev.assist_por_jogador_id = ? AND ev.jogador_id <> ?)
              )
            GROUP BY j2.id, j2.nome, j2.foto_url
            HAVING total_assists > 0
            ORDER BY total_assists DESC, j2.nome ASC
        ", [$id, $id, $id, $id, $id]);

        $extractLeader = function(array $list, string $key, string $tieKey = 'partidas_juntos') {
            $filtered = array_filter($list, fn($item) => (int)($item[$key] ?? 0) > 0);
            if (empty($filtered)) return null;

            $maxVal = max(array_map(fn($item) => (int)$item[$key], $filtered));
            $tied = array_values(array_filter($filtered, fn($item) => (int)$item[$key] === $maxVal));

            usort($tied, function($a, $b) use ($tieKey) {
                $tieDiff = (int)($b[$tieKey] ?? 0) <=> (int)($a[$tieKey] ?? 0);
                if ($tieDiff !== 0) return $tieDiff;
                return strcmp($a['nome'] ?? '', $b['nome'] ?? '');
            });

            $leader = $tied[0];
            return [
                'id'        => (int)$leader['id'],
                'nome'      => $leader['nome'],
                'foto_url'  => $leader['foto_url'],
                'valor'     => (int)$maxVal,
                'empatados' => count($tied) > 1 ? array_map(fn($p) => [
                    'id'       => (int)$p['id'],
                    'nome'     => $p['nome'],
                    'foto_url' => $p['foto_url'],
                    'partidas' => (int)($p['partidas_juntos'] ?? 0),
                ], $tied) : null,
            ];
        };

        $partidasMap = [];
        foreach ($parceirosStats as $ps) {
            $partidasMap[$ps['id']] = (int)$ps['partidas_juntos'];
        }

        $extractAssistsLeader = function(array $list) use ($partidasMap) {
            $filtered = array_filter($list, fn($item) => (int)($item['total_assists'] ?? 0) > 0);
            if (empty($filtered)) return null;

            $maxVal = max(array_map(fn($item) => (int)$item['total_assists'], $filtered));
            $tied = array_values(array_filter($filtered, fn($item) => (int)$item['total_assists'] === $maxVal));

            usort($tied, function($a, $b) use ($partidasMap) {
                $pA = $partidasMap[$a['id']] ?? 0;
                $pB = $partidasMap[$b['id']] ?? 0;
                $tieDiff = $pB <=> $pA;
                if ($tieDiff !== 0) return $tieDiff;
                return strcmp($a['nome'] ?? '', $b['nome'] ?? '');
            });

            $leader = $tied[0];
            return [
                'id'        => (int)$leader['id'],
                'nome'      => $leader['nome'],
                'foto_url'  => $leader['foto_url'],
                'valor'     => (int)$maxVal,
                'empatados' => count($tied) > 1 ? array_map(fn($p) => [
                    'id'       => (int)$p['id'],
                    'nome'     => $p['nome'],
                    'foto_url' => $p['foto_url'],
                ], $tied) : null,
            ];
        };

        $parcerias = [
            'mais_gols'      => $extractLeader($parceirosStats, 'gols_juntos'),
            'mais_vitorias'  => $extractLeader($parceirosStats, 'vitorias_juntos'),
            'mais_assists'   => $extractAssistsLeader($assistsStats),
            'mais_derrotas'  => $extractLeader($parceirosStats, 'derrotas_juntos'),
            'mais_empates'   => $extractLeader($parceirosStats, 'empates_juntos'),
            'mais_partidas'  => $extractLeader($parceirosStats, 'partidas_juntos'),
        ];

        // Últimas 5 partidas disputadas pelo atleta com resultado e placar
        $ultimasPartidasRaw = $this->db->fetchAll("
            SELECT 
                cp.id AS partida_id,
                cp.rodada_id,
                cr.data,
                ep.time_id AS time_jogador_id,
                tj.nome AS time_jogador_nome,
                CASE 
                    WHEN ep.time_id = cp.timeA_id THEN cp.timeB_id 
                    ELSE cp.timeA_id 
                END AS time_adversario_id,
                CASE 
                    WHEN ep.time_id = cp.timeA_id THEN tB.nome 
                    ELSE tA.nome 
                END AS time_adversario_nome,
                CASE 
                    WHEN ep.time_id = cp.timeA_id THEN cp.placar_timeA 
                    ELSE cp.placar_timeB 
                END AS placar_time,
                CASE 
                    WHEN ep.time_id = cp.timeA_id THEN cp.placar_timeB 
                    ELSE cp.placar_timeA 
                END AS placar_adversario,
                ep.gols AS gols_jogador,
                ep.assistencias AS assistencias_jogador
            FROM campeonato_estatisticas_partida ep
            JOIN campeonato_partidas cp ON cp.id = ep.partida_id AND cp.status = 'finalizada'
            JOIN rodadas cr ON cr.id = cp.rodada_id
            JOIN times tj ON tj.id = ep.time_id
            JOIN times tA ON tA.id = cp.timeA_id
            JOIN times tB ON tB.id = cp.timeB_id
            WHERE ep.jogador_id = ?
            ORDER BY cr.data DESC, cp.id DESC
            LIMIT 5
        ", [$id]);

        $ultimasPartidas = array_map(function($p) {
            $placarTime = (int)$p['placar_time'];
            $placarAdv = (int)$p['placar_adversario'];
            $resultado = 'empate';
            if ($placarTime > $placarAdv) {
                $resultado = 'vitoria';
            } elseif ($placarTime < $placarAdv) {
                $resultado = 'derrota';
            }

            return [
                'partida_id'            => (int)$p['partida_id'],
                'data'                  => $p['data'],
                'time_jogador'          => $p['time_jogador_nome'],
                'time_adversario'       => $p['time_adversario_nome'],
                'placar_time'           => $placarTime,
                'placar_adversario'     => $placarAdv,
                'resultado'             => $resultado,
                'gols_jogador'          => (int)$p['gols_jogador'],
                'assistencias_jogador'  => (int)$p['assistencias_jogador'],
            ];
        }, $ultimasPartidasRaw);

        // Configuração de personalização visual do Vestiário
        $vestiarioConfigRaw = $this->db->fetchOne("
            SELECT nome_exibicao, numero_camisa, brasao_id, moldura, fundo, 
                   foto_scale, foto_offset_x, foto_offset_y, foto_fundo_removido, foto_recortada_url, atualizado_em
            FROM jogador_vestiario_config
            WHERE jogador_id = ?
        ", [$id]);

        $vestiarioConfig = [
            'jogador_id'          => (int)$id,
            'nome_exibicao'       => $vestiarioConfigRaw['nome_exibicao'] ?? null,
            'numero_camisa'       => isset($vestiarioConfigRaw['numero_camisa']) && $vestiarioConfigRaw['numero_camisa'] !== null 
                                      ? (int)$vestiarioConfigRaw['numero_camisa'] 
                                      : null,
            'brasao_id'           => $vestiarioConfigRaw['brasao_id'] ?? 'brasao_0',
            'moldura'             => $vestiarioConfigRaw['moldura'] ?? 'original',
            'fundo'               => $vestiarioConfigRaw['fundo'] ?? 'quadra_noturna',
            'foto_scale'          => isset($vestiarioConfigRaw['foto_scale']) ? (float)$vestiarioConfigRaw['foto_scale'] : 1.0,
            'foto_offset_x'        => isset($vestiarioConfigRaw['foto_offset_x']) ? (float)$vestiarioConfigRaw['foto_offset_x'] : 0.0,
            'foto_offset_y'        => isset($vestiarioConfigRaw['foto_offset_y']) ? (float)$vestiarioConfigRaw['foto_offset_y'] : 0.0,
            'foto_fundo_removido'  => !empty($vestiarioConfigRaw['foto_fundo_removido']),
            'foto_recortada_url'   => $vestiarioConfigRaw['foto_recortada_url'] ?? null,
            'atualizado_em'       => $vestiarioConfigRaw['atualizado_em'] ?? null,
        ];

        // Stats para radar (médias por jogo)
        $jogos = max((int)($totais['jogos'] ?? 1), 1);
        $statsRadar = [
            'gols'         => round((float)($totais['gols'] ?? 0) / $jogos, 2),
            'assists'      => round((float)($totais['assists'] ?? 0) / $jogos, 2),
            'clean_sheets' => round((float)($totais['clean_sheets'] ?? 0) / $jogos, 2),
            'vitorias'     => round((float)($desempenho['vitorias'] ?? 0) / $jogos, 2),
            'jogos'        => (int)$jogos,
        ];

        // Cálculo oficial do XP e Nível de Carreira (separado do nivel técnico 0..10 de sorteio)
        $ehDefensivoXp = (mb_strtolower((string)($jogador['posicao'] ?? ''), 'UTF-8') === 'goleiro')
            || !empty($jogador['joga_recuado']);
        $titulosCopaXp = 0;
        $titulosLigaXp = 0;
        foreach ($titulos as $tRow) {
            if (Pontos::isFormatoCopa((string)($tRow['formato'] ?? ''))) {
                $titulosCopaXp++;
            } else {
                $titulosLigaXp++;
            }
        }
        $premiosCampPositivos = count(array_filter(
            $premiosCamp,
            fn($p) => !str_starts_with(mb_strtolower((string)($p['tipo_premio'] ?? ''), 'UTF-8'), 'pe_de_rato')
        ));
        $premiosRodadaPositivos = count(array_filter(
            $premiosRodada,
            fn($p) => !str_starts_with(mb_strtolower((string)($p['tipo_premio'] ?? ''), 'UTF-8'), 'pe_de_rato')
        ));
        $xpCarreira = XpCarreiraService::calcularXpDeContadores([
            'jogos'              => (int)($totais['jogos'] ?? 0),
            'vitorias'           => (int)($desempenho['vitorias'] ?? 0),
            'empates'            => (int)($desempenho['empates'] ?? 0),
            'derrotas'           => (int)($desempenho['derrotas'] ?? 0),
            'gols'               => (int)($totais['gols'] ?? 0),
            'assists'            => (int)($totais['assists'] ?? 0),
            'clean_sheets'       => (int)($totais['clean_sheets'] ?? 0),
            'premios_rodada'     => $premiosRodadaPositivos,
            'premios_campeonato' => $premiosCampPositivos,
            'titulos_copa'       => $titulosCopaXp,
            'titulos_liga'       => $titulosLigaXp,
        ], $ehDefensivoXp);

        http_response_code(200);
        echo json_encode([
            'id'             => (int)$jogador['id'],
            'nome'           => $jogador['nome'],
            'posicao'        => $jogador['posicao'],
            'nivel'          => (int)$jogador['nivel'],
            'nivel_tecnico'  => (int)$jogador['nivel'],
            'nivel_carreira' => (int)$xpCarreira['nivel'],
            'xp'             => $xpCarreira,
            'jogarRecuado'   => (bool)$jogador['joga_recuado'],
            'joga_recuado'   => (bool)$jogador['joga_recuado'],
            'fotoUrl'      => $jogador['foto_url'],
            'foto_url'     => $jogador['foto_url'],
            'avatarUrl'    => $jogador['avatar_url'],
            'avatar_url'   => $jogador['avatar_url'],
            'vestiario_config' => $vestiarioConfig,
            'ultimas_partidas' => $ultimasPartidas,
            'parcerias'        => $parcerias,
            'stats' => [
                'totais'      => [
                    'jogos'        => (int)($totais['jogos'] ?? 0),
                    'gols'         => (int)($totais['gols'] ?? 0),
                    'assists'      => (int)($totais['assists'] ?? 0),
                    'clean_sheets' => (int)($totais['clean_sheets'] ?? 0),
                ],
                'desempenho'  => [
                    'vitorias' => (int)($desempenho['vitorias'] ?? 0),
                    'empates'  => (int)($desempenho['empates'] ?? 0),
                    'derrotas' => (int)($desempenho['derrotas'] ?? 0),
                ],
                'titulos'          => $titulos,
                'premios'          => $todosPrems,
                'mvpsSemanais'     => $mvpsSemanais,
                'melhorDupla'      => $melhorDupla,
                'parcerias'        => $parcerias,
                'radar'            => $statsRadar,
                'ultimas_partidas' => $ultimasPartidas,
            ],
        ], JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    // PUT /jogadores/{id}/vestiario-config
    // Persistência das preferências do jogador no backend
    // =========================================================
    public function updateVestiarioConfig(int $id, ?array $inputOverride = null): void
    {
        $jogador = $this->db->fetchOne("SELECT id, usuario_id, nivel FROM jogadores WHERE id = ?", [$id]);
        if (!$jogador) {
            throw new HttpError('Jogador não encontrado.', 404);
        }

        $authUser = $_REQUEST['authUser'] ?? null;
        if (!$authUser || empty($authUser['userId'])) {
            throw new HttpError('Não autorizado.', 401);
        }

        $isAdmin = ($authUser['role'] ?? '') === 'admin';
        $isOwner = (!empty($jogador['usuario_id']) && (int)$jogador['usuario_id'] === (int)$authUser['userId'])
            || (isset($authUser['jogadorId']) && (int)$authUser['jogadorId'] === $id);
        if (!$isAdmin && !$isOwner) {
            throw new HttpError('Acesso não autorizado para alterar as preferências deste jogador.', 403);
        }

        $body = $inputOverride ?? $this->getJsonInput();

        // 1. Validação e autorização de Brasão por Nível Mínimo (11 Brasões Oficiais)
        $brasoesNivelMinimo = [
            'brasao_0'  => 1,  // Brasão Raiz (item 1, padrão gratuito)
            'brasao_1'  => 2,  // Neon Cyber Stadium (item 2)
            'brasao_2'  => 3,  // Olimpo dos Deuses (item 3)
            'brasao_3'  => 4,  // Pôr do Sol Tropical (item 4)
            'brasao_4'  => 5,  // Fúria Viking (item 5)
            'brasao_5'  => 6,  // Esparta em Chamas (item 6)
            'brasao_6'  => 7,  // Templo da Floresta (item 7)
            'brasao_7'  => 8,  // Cosmos Infinito (item 8)
            'brasao_8'  => 9,  // Grafite da Quebrada (item 9)
            'brasao_9'  => 10, // Realeza Dourada (item 10)
            'brasao_10' => 12, // Fogo & Gelo (item 11, Lendário)
            // Compatibilidade com IDs legados
            'brasao_padrao'   => 1,
            'brasao_ouro'     => 5,
            'brasao_elite'    => 10,
            'brasao_lendario' => 12,
        ];

        $brasaoId = $body['brasao_id'] ?? 'brasao_0';
        if (!array_key_exists($brasaoId, $brasoesNivelMinimo)) {
            $brasaoId = 'brasao_0';
        }

        $xpJogador      = (new XpCarreiraService($this->db))->calcularXpJogador($id);
        $nivelCarreira  = max(1, (int)($xpJogador['nivel'] ?? 1));
        $nivelExigido   = $brasoesNivelMinimo[$brasaoId];
        $isBrasaoPadrao = in_array($brasaoId, ['brasao_0', 'brasao_padrao'], true);

        if (!$isBrasaoPadrao && $nivelCarreira < $nivelExigido) {
            throw new HttpError("Você precisa atingir o Nível {$nivelExigido} de Carreira para desbloquear este brasão. Seu nível atual é {$nivelCarreira}.", 403);
        }

        $allowedFrames = ['original', 'neon_pink', 'neon_green', 'dark_elite', 'gold', 'classic'];
        $allowedBackgrounds = ['quadra_noturna', 'neon_rua', 'dark_minimal', 'textura_urbana'];

        $moldura = in_array($body['moldura'] ?? '', $allowedFrames, true) ? $body['moldura'] : 'original';
        $fundo = in_array($body['fundo'] ?? '', $allowedBackgrounds, true) ? $body['fundo'] : 'quadra_noturna';

        $nomeExibicao = isset($body['nome_exibicao']) && trim((string)$body['nome_exibicao']) !== ''
            ? mb_substr(trim((string)$body['nome_exibicao']), 0, 30)
            : null;

        $numeroCamisa = isset($body['numero_camisa']) && is_numeric($body['numero_camisa'])
            ? max(1, min(99, (int)$body['numero_camisa']))
            : null;

        // Parâmetros de enquadramento normalizados e recorte de fundo
        $fotoScale = isset($body['foto_scale']) ? max(0.5, min(3.0, (float)$body['foto_scale'])) : 1.0;
        $fotoOffsetX = isset($body['foto_offset_x']) ? (float)$body['foto_offset_x'] : 0.0;
        $fotoOffsetY = isset($body['foto_offset_y']) ? (float)$body['foto_offset_y'] : 0.0;
        $fotoFundoRemovido = !empty($body['foto_fundo_removido']) ? 1 : 0;
        $fotoRecortadaUrl = !empty($body['foto_recortada_url']) ? trim((string)$body['foto_recortada_url']) : null;

        // Atualização da foto principal do atleta, se informada
        if (!empty($body['foto_url'])) {
            $novaFoto = trim((string)$body['foto_url']);
            $this->db->execute("UPDATE jogadores SET foto_url = ? WHERE id = ?", [$novaFoto, $id]);
        }

        $this->db->execute("
            INSERT INTO jogador_vestiario_config (
                jogador_id, nome_exibicao, numero_camisa, brasao_id, moldura, fundo,
                foto_scale, foto_offset_x, foto_offset_y, foto_fundo_removido, foto_recortada_url
            )
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
            ON DUPLICATE KEY UPDATE
                nome_exibicao       = VALUES(nome_exibicao),
                numero_camisa       = VALUES(numero_camisa),
                brasao_id           = VALUES(brasao_id),
                moldura             = VALUES(moldura),
                fundo               = VALUES(fundo),
                foto_scale          = VALUES(foto_scale),
                foto_offset_x       = VALUES(foto_offset_x),
                foto_offset_y       = VALUES(foto_offset_y),
                foto_fundo_removido = VALUES(foto_fundo_removido),
                foto_recortada_url  = VALUES(foto_recortada_url),
                atualizado_em       = NOW()
        ", [
            $id, $nomeExibicao, $numeroCamisa, $brasaoId, $moldura, $fundo,
            $fotoScale, $fotoOffsetX, $fotoOffsetY, $fotoFundoRemovido, $fotoRecortadaUrl
        ]);

        http_response_code(200);
        echo json_encode([
            'success' => true,
            'message' => 'Configurações do Vestiário atualizadas com sucesso.',
            'vestiario_config' => [
                'jogador_id'          => $id,
                'nome_exibicao'       => $nomeExibicao,
                'numero_camisa'       => $numeroCamisa,
                'brasao_id'           => $brasaoId,
                'moldura'             => $moldura,
                'fundo'               => $fundo,
                'foto_scale'          => $fotoScale,
                'foto_offset_x'        => $fotoOffsetX,
                'foto_offset_y'        => $fotoOffsetY,
                'foto_fundo_removido'  => (bool)$fotoFundoRemovido,
                'foto_recortada_url'   => $fotoRecortadaUrl,
            ],
        ], JSON_UNESCAPED_UNICODE);
    }

    // =========================================================
    /**
     * Verifica compatibilidade segura de usuario_id/usuarioId enviado em PUT /jogadores/{id}.
     * Valores idênticos ao vínculo atual são ignorados; qualquer divergência lança HTTP 403.
     */
    public static function assertCompatibleUsuarioId(array $input, ?int $storedUsuarioId): void
    {
        foreach (['usuario_id', 'usuarioId'] as $key) {
            if (!array_key_exists($key, $input)) {
                continue;
            }
            $norm = self::normalizeComparableUsuarioId($input[$key]);
            if (!$norm['valid'] || $norm['value'] !== $storedUsuarioId) {
                throw new HttpError(
                    'Alteração direta de usuario_id não é permitida. Utilize o fluxo oficial de vinculação.',
                    403
                );
            }
        }
    }

    private static function normalizeComparableUsuarioId(mixed $raw): array
    {
        if ($raw === null) {
            return ['valid' => true, 'value' => null];
        }
        if (is_int($raw)) {
            return $raw > 0
                ? ['valid' => true, 'value' => $raw]
                : ['valid' => false, 'value' => null];
        }
        if (is_string($raw)) {
            $trimmed = trim($raw);
            if ($trimmed === '') {
                return ['valid' => true, 'value' => null];
            }
            if (preg_match('/^[1-9]\d*$/', $trimmed) === 1) {
                return ['valid' => true, 'value' => (int)$trimmed];
            }
            return ['valid' => false, 'value' => null];
        }
        return ['valid' => false, 'value' => null];
    }

    private function getJsonInput(): array
    {
        return json_decode(file_get_contents('php://input'), true) ?? [];
    }
}