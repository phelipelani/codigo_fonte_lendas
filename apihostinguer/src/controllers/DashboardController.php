<?php
/**
 * DashboardController.php
 * Endpoint:
 *   GET /dashboard/overview
 *
 * Agrega todas as m�tricas e resumos necess�rios para o centro de comando da Dashboard:
 * - totais (resumo global)
 * - campeonato_atual (informa��es da competi��o ativa, rodadas, l�der)
 * - destaques (MVP, P� de Rato, Artilheiro/Destaque da �ltima rodada)
 * - ultima_rodada (confrontos finalizados com placar e logos)
 * - momentos (maior goleada, jogo mais movimentado, etc.)
 * - tendencias (jogadores em alta e em queda na rodada)
 * - top_jogadores (Top 5 geral para resumo operacional)
 * - campeoes (dados prontos para o Hall dos Campe�es)
 * - historia (legado hist�rico acumulado)
 */

require_once __DIR__ . '/../services/StatsService.php';

class DashboardController
{
    private Database $db;
    private StatsService $stats;

    public function __construct()
    {
        $this->db = Database::getInstance();
        $this->stats = new StatsService($this->db);
    }

    public function overview(): void
    {
        try {
            // 1. Totais Globais
            $totaisRaw = $this->stats->getTotaisGlobais();
            $totalJogos     = (int)($totaisRaw['total_partidas'] ?? 0);
            $totalGols      = (int)($totaisRaw['total_gols'] ?? 0);
            $totalJogadores = (int)($totaisRaw['total_jogadores'] ?? 0);
            $mediaGols      = $totalJogos > 0 ? round($totalGols / $totalJogos, 1) : 0;

            // 2. Campeonato Atual (Ativo) - Somente campeonatos abertos/em andamento sem campe�o coroado
            $campAtivo = $this->db->fetchOne("
                SELECT id, nome, formato, fase_atual, status
                FROM campeonatos
                WHERE status IN ('em_andamento', 'aberto')
                  AND fase_atual NOT IN ('finalizada', 'finalizado', 'encerrado')
                  AND time_campeao_id IS NULL
                ORDER BY data DESC, id DESC
                LIMIT 1
            ");

            $campeonatoAtualData = null;
            if ($campAtivo) {
                $campId = (int)$campAtivo['id'];

                // Total de rodadas e rodada atual
                $todasRodadas = $this->db->fetchAll("SELECT id, data, status FROM rodadas WHERE campeonato_id = ? ORDER BY id ASC", [$campId]);
                $totalRodadas = count($todasRodadas);

                $rodadaAberta = $this->db->fetchOne("SELECT id FROM rodadas WHERE campeonato_id = ? AND status = 'aberta' ORDER BY id ASC LIMIT 1", [$campId]);
                $ultimaFinalizadaCamp = $this->db->fetchOne("SELECT id FROM rodadas WHERE campeonato_id = ? AND status = 'finalizada' ORDER BY id DESC LIMIT 1", [$campId]);

                $rodadaAtualNum = null;
                if ($rodadaAberta) {
                    // Descobre o �ndice da rodada
                    foreach ($todasRodadas as $idx => $r) {
                        if ((int)$r['id'] === (int)$rodadaAberta['id']) {
                            $rodadaAtualNum = $idx + 1;
                            break;
                        }
                    }
                } elseif ($ultimaFinalizadaCamp) {
                    foreach ($todasRodadas as $idx => $r) {
                        if ((int)$r['id'] === (int)$ultimaFinalizadaCamp['id']) {
                            $rodadaAtualNum = $idx + 1;
                            break;
                        }
                    }
                }

                // L�der atual da competi��o (classifica��o por vit�rias = 3, empates = 1)
                $pV = 3;
                $pE = 1;
                $classif = $this->db->fetchAll("
                    SELECT
                        t.id AS time_id, t.nome, t.logo_url,
                        COALESCE(SUM(CASE
                            WHEN (cp.timeA_id = t.id AND cp.placar_timeA > cp.placar_timeB)
                              OR (cp.timeB_id = t.id AND cp.placar_timeB > cp.placar_timeA) THEN {$pV}
                            WHEN cp.placar_timeA IS NOT NULL AND cp.placar_timeA = cp.placar_timeB THEN {$pE}
                            ELSE 0
                        END), 0) AS pontos,
                        COUNT(cp.id) AS jogos
                    FROM times t
                    JOIN campeonato_times ct ON ct.time_id = t.id AND ct.campeonato_id = ?
                    LEFT JOIN campeonato_partidas cp ON (cp.timeA_id = t.id OR cp.timeB_id = t.id)
                        AND cp.campeonato_id = ? AND cp.status = 'finalizada'
                    GROUP BY t.id, t.nome, t.logo_url
                    ORDER BY pontos DESC, jogos ASC, t.nome ASC
                ", [$campId, $campId]);

                $lider = null;
                if (!empty($classif)) {
                    $lider = [
                        'time_id' => (int)$classif[0]['time_id'],
                        'nome'    => $classif[0]['nome'],
                        'escudo'  => $classif[0]['logo_url'],
                        'pontos'  => (int)$classif[0]['pontos'],
                    ];
                }

                // Quantidade de partidas conclu�das na �ltima rodada do campeonato
                $qtdJogosUltima = 0;
                if ($ultimaFinalizadaCamp) {
                    $cntRow = $this->db->fetchOne("SELECT COUNT(*) as c FROM campeonato_partidas WHERE rodada_id = ? AND status = 'finalizada'", [(int)$ultimaFinalizadaCamp['id']]);
                    $qtdJogosUltima = (int)($cntRow['c'] ?? 0);
                }

                $campeonatoAtualData = [
                    'id'            => $campId,
                    'nome'          => $campAtivo['nome'],
                    'formato'       => Pontos::isFormatoCopa($campAtivo['formato'] ?? null) ? 'Copa' : 'Pontos Corridos',
                    'status'        => 'Em andamento',
                    'rodada_atual'  => $rodadaAtualNum,
                    'total_rodadas' => $totalRodadas,
                    'lider'         => $lider,
                    'partidas_ultima_rodada' => $qtdJogosUltima,
                ];
            }

            // Mem�ria Hist�rica: �ltimo Campeonato Encerrado
            $ultimoCampRow = $this->db->fetchOne("
                SELECT c.id, c.nome, c.formato, c.data, c.time_campeao_id,
                       t.nome AS time_campeao_nome, t.logo_url AS time_campeao_logo
                FROM campeonatos c
                LEFT JOIN times t ON t.id = c.time_campeao_id
                WHERE c.time_campeao_id IS NOT NULL OR c.status = 'finalizado' OR c.fase_atual LIKE 'finalizad%'
                ORDER BY c.data DESC, c.id DESC
                LIMIT 1
            ");

            $ultimoCampeonatoData = null;
            if ($ultimoCampRow) {
                $uId = (int)$ultimoCampRow['id'];

                // Artilheiro da edi��o
                $artilheiroCamp = $this->db->fetchOne("
                    SELECT cp.valor AS gols, j.id, j.nome, j.foto_url
                    FROM campeonato_premios cp
                    JOIN jogadores j ON j.id = cp.jogador_id
                    WHERE cp.campeonato_id = ? AND cp.tipo_premio = 'artilheiro'
                    ORDER BY CAST(cp.valor AS UNSIGNED) DESC
                    LIMIT 1
                ", [$uId]);

                if (!$artilheiroCamp) {
                    $artilheiroStats = $this->stats->getArtilheiros($uId, 1);
                    if (!empty($artilheiroStats)) {
                        $artilheiroCamp = [
                            'id' => (int)$artilheiroStats[0]['id'],
                            'nome' => $artilheiroStats[0]['nome'],
                            'foto_url' => $artilheiroStats[0]['foto_url'],
                            'gols' => (int)$artilheiroStats[0]['gols'],
                        ];
                    }
                }

                // MVP da edi��o
                $mvpCamp = $this->db->fetchOne("
                    SELECT cp.valor AS total, j.id, j.nome, j.foto_url
                    FROM campeonato_premios cp
                    JOIN jogadores j ON j.id = cp.jogador_id
                    WHERE cp.campeonato_id = ? AND cp.tipo_premio = 'mvp'
                    ORDER BY CAST(cp.valor AS DECIMAL(10,2)) DESC
                    LIMIT 1
                ", [$uId]);

                $ultimoCampeonatoData = [
                    'id'           => $uId,
                    'nome'         => $ultimoCampRow['nome'],
                    'formato'      => $ultimoCampRow['formato'],
                    'time_campeao' => $ultimoCampRow['time_campeao_id'] ? [
                        'id'     => (int)$ultimoCampRow['time_campeao_id'],
                        'nome'   => $ultimoCampRow['time_campeao_nome'],
                        'escudo' => $ultimoCampRow['time_campeao_logo'],
                    ] : null,
                    'artilheiro'   => $artilheiroCamp ? [
                        'id'       => (int)$artilheiroCamp['id'],
                        'nome'     => $artilheiroCamp['nome'],
                        'foto_url' => $artilheiroCamp['foto_url'],
                        'gols'     => (int)($artilheiroCamp['gols'] ?? 0),
                    ] : null,
                    'mvp'          => $mvpCamp ? [
                        'id'       => (int)$mvpCamp['id'],
                        'nome'     => $mvpCamp['nome'],
                        'foto_url' => $mvpCamp['foto_url'],
                        'total'    => $mvpCamp['total'],
                    ] : null,
                ];
            }

            // Destaques Gerais do Racha (para per�odos entre campeonatos)
            $artilheirosGeral = $this->stats->getArtilheiros(null, 1);
            $artilheiroGeral = !empty($artilheirosGeral) ? [
                'id'       => (int)$artilheirosGeral[0]['id'],
                'nome'     => $artilheirosGeral[0]['nome'],
                'foto_url' => $artilheirosGeral[0]['foto_url'],
                'gols'     => (int)$artilheirosGeral[0]['gols'],
                'jogos'    => (int)$artilheirosGeral[0]['jogos'],
            ] : null;

            $mvpsGeral = $this->stats->getPremiosRanking('mvp_rodada', 'rodada', 1);
            $mvpGeral = !empty($mvpsGeral) ? [
                'id'         => (int)$mvpsGeral[0]['id'],
                'nome'       => $mvpsGeral[0]['nome'],
                'foto_url'   => $mvpsGeral[0]['foto_url'],
                'total_mvps' => (int)$mvpsGeral[0]['total'],
            ] : null;

            $garconsGeral = $this->stats->getGarcons(null, 1);
            $garcomGeral = !empty($garconsGeral) ? [
                'id'           => (int)$garconsGeral[0]['id'],
                'nome'         => $garconsGeral[0]['nome'],
                'foto_url'     => $garconsGeral[0]['foto_url'],
                'assistencias' => (int)$garconsGeral[0]['assistencias'],
                'jogos'        => (int)$garconsGeral[0]['jogos'],
            ] : null;

            $destaquesRachaData = [
                'artilheiro' => $artilheiroGeral,
                'mvp'        => $mvpGeral,
                'garcom'     => $garcomGeral,
            ];

            // 3. �ltima Rodada Finalizada (com partidas e placares)
            $ultimaRodadaInfo = $this->db->fetchOne("
                SELECT r.id, r.data, r.campeonato_id,
                       COALESCE(c.nome, CONCAT('Rachão #', r.id)) AS campeonato_nome
                FROM rodadas r
                LEFT JOIN campeonatos c ON c.id = r.campeonato_id
                WHERE r.status = 'finalizada'
                ORDER BY r.data DESC, r.id DESC
                LIMIT 1
            ");

            $partidasUltimaRodada = [];
            $momentos = null;
            $tendencias = ['em_alta' => [], 'em_queda' => []];

            if ($ultimaRodadaInfo) {
                $rid = (int)$ultimaRodadaInfo['id'];

                $partidasRows = $this->db->fetchAll("
                    SELECT
                        cp.id,
                        cp.placar_timeA AS placarA,
                        cp.placar_timeB AS placarB,
                        cp.status,
                        cp.duracao_segundos,
                        tA.id AS timeA_id, COALESCE(tA.nome, 'Time A') AS timeA_nome, tA.logo_url AS timeA_logo,
                        tB.id AS timeB_id, COALESCE(tB.nome, 'Time B') AS timeB_nome, tB.logo_url AS timeB_logo
                    FROM campeonato_partidas cp
                    LEFT JOIN times tA ON tA.id = cp.timeA_id
                    LEFT JOIN times tB ON tB.id = cp.timeB_id
                    WHERE cp.rodada_id = ? AND cp.status = 'finalizada'
                    ORDER BY cp.id ASC
                ", [$rid]);

                foreach ($partidasRows as $p) {
                    $partidasUltimaRodada[] = [
                        'id'               => (int)$p['id'],
                        'placarA'          => (int)$p['placarA'],
                        'placarB'          => (int)$p['placarB'],
                        'timeA'            => [
                            'id'   => (int)$p['timeA_id'],
                            'nome' => $p['timeA_nome'],
                            'logo' => $p['timeA_logo'],
                        ],
                        'timeB'            => [
                            'id'   => (int)$p['timeB_id'],
                            'nome' => $p['timeB_nome'],
                            'logo' => $p['timeB_logo'],
                        ],
                        'duracao_segundos' => (int)$p['duracao_segundos'],
                    ];
                }

                // C�lculo dos Momentos da Rodada
                if (!empty($partidasRows)) {
                    $maiorGoleadaPartida = null;
                    $maiorDif = -1;
                    $jogoMaisGolsPartida = null;
                    $maxGols = -1;

                    foreach ($partidasRows as $p) {
                        $pA = (int)$p['placarA'];
                        $pB = (int)$p['placarB'];
                        $dif = abs($pA - $pB);
                        $totGols = $pA + $pB;

                        if ($dif > $maiorDif) {
                            $maiorDif = $dif;
                            $maiorGoleadaPartida = "{$p['timeA_nome']} {$pA} x {$pB} {$p['timeB_nome']}";
                        }
                        if ($totGols > $maxGols) {
                            $maxGols = $totGols;
                            $jogoMaisGolsPartida = "{$p['timeA_nome']} {$pA} x {$pB} {$p['timeB_nome']} ({$totGols} gols)";
                        }
                    }

                    $momentos = [
                        'maior_goleada'  => $maiorGoleadaPartida,
                        'jogo_mais_gols' => $jogoMaisGolsPartida,
                    ];
                }

                // Tend�ncias da Rodada: Pontos dos jogadores na rodada
                try {
                    $pontosRodada = $this->stats->getPontosRodada($rid);
                    if (!empty($pontosRodada)) {
                        $alta = array_slice($pontosRodada, 0, 3);
                        foreach ($alta as $a) {
                            $tendencias['em_alta'][] = [
                                'id'     => (int)($a['jogador_id'] ?? $a['id'] ?? 0),
                                'nome'   => $a['nome'],
                                'foto'   => $a['foto_url'],
                                'pontos' => (float)$a['pontos'],
                            ];
                        }
                        // Pior pontua��o (invertida)
                        $reversed = array_reverse($pontosRodada);
                        $queda = array_slice($reversed, 0, 3);
                        foreach ($queda as $q) {
                            $tendencias['em_queda'][] = [
                                'id'     => (int)($q['jogador_id'] ?? $q['id'] ?? 0),
                                'nome'   => $q['nome'],
                                'foto'   => $q['foto_url'],
                                'pontos' => (float)$q['pontos'],
                            ];
                        }
                    }
                } catch (\Throwable $e) {
                    // fallback silencioso se falhar
                }
            }

            // 4. Destaques da Rodada (Todos os MVPs, todos os P�s de Rato e outros pr�mios da rodada)
            $ridPremios = $ultimaRodadaInfo ? (int)$ultimaRodadaInfo['id'] : 0;
            if ($ridPremios > 0) {
                $hasPremios = $this->db->fetchOne("SELECT 1 FROM premios_rodada WHERE rodada_id = ? LIMIT 1", [$ridPremios]);
                if (!$hasPremios) {
                    $rowR = $this->db->fetchOne("SELECT pr.rodada_id FROM premios_rodada pr JOIN rodadas r ON r.id = pr.rodada_id ORDER BY r.data DESC, r.id DESC LIMIT 1");
                    $ridPremios = (int)($rowR['rodada_id'] ?? 0);
                }
            } else {
                $rowR = $this->db->fetchOne("SELECT pr.rodada_id FROM premios_rodada pr JOIN rodadas r ON r.id = pr.rodada_id ORDER BY r.data DESC, r.id DESC LIMIT 1");
                $ridPremios = (int)($rowR['rodada_id'] ?? 0);
            }

            $mvpsList = [];
            $pesDeRatoList = [];
            $outrosDestaques = [];

            if ($ridPremios > 0) {
                $premiosRows = $this->db->fetchAll("
                    SELECT pr.tipo_premio, pr.pontuacao AS total, j.id, j.nome, j.foto_url
                    FROM premios_rodada pr
                    JOIN jogadores j ON j.id = pr.jogador_id
                    WHERE pr.rodada_id = ?
                    ORDER BY pr.tipo_premio, pr.pontuacao DESC
                ", [$ridPremios]);

                foreach ($premiosRows as $pr) {
                    $item = [
                        'id'       => (int)$pr['id'],
                        'nome'     => $pr['nome'],
                        'foto_url' => $pr['foto_url'],
                        'total'    => $pr['total'],
                    ];
                    if ($pr['tipo_premio'] === 'mvp_rodada') {
                        $mvpsList[] = $item;
                    } elseif ($pr['tipo_premio'] === 'pe_de_rato_rodada') {
                        $pesDeRatoList[] = $item;
                    } else {
                        $label = 'Destaque';
                        if ($pr['tipo_premio'] === 'artilheiro_rodada') $label = 'Artilheiro';
                        elseif ($pr['tipo_premio'] === 'garcom_rodada') $label = 'Garçom';
                        elseif ($pr['tipo_premio'] === 'melhor_goleiro_rodada') $label = 'Melhor Goleiro';
                        elseif ($pr['tipo_premio'] === 'melhor_zagueiro_rodada') $label = 'Melhor Zagueiro';

                        $item['tipo'] = $pr['tipo_premio'];
                        $item['label'] = $label;
                        $outrosDestaques[] = $item;
                    }
                }
            }

            $destaquesData = [
                'rodada_id'        => $ridPremios,
                'mvps'             => $mvpsList,
                'pes_de_rato'      => $pesDeRatoList,
                'outros_destaques' => $outrosDestaques,
                // Fallbacks para compatibilidade
                'mvp'              => $mvpsList[0] ?? null,
                'pe_de_rato'       => $pesDeRatoList[0] ?? null,
                'jogador_rodada'   => $outrosDestaques[0] ?? null,
            ];

            // 5. Top 5 Jogadores (Score Lend�rio com link para Analytics)
            $topScoreRaw = $this->stats->getScoreLendario(5);
            $topJogadores = array_map(function ($row) {
                return [
                    'id'           => (int)($row['id'] ?? 0),
                    'nome'         => $row['nome'] ?? '',
                    'foto_url'     => $row['foto_url'] ?? null,
                    'jogos'        => (int)($row['total_jogos'] ?? 0),
                    'pontos'       => (float)($row['score_lendario'] ?? 0),
                    'titulos'      => (int)($row['qtd_titulos'] ?? 0),
                ];
            }, $topScoreRaw);

            // 6. Ranking de Times - Campe�es (Hall dos Campe�es)
            $sqlEhCopa = Pontos::sqlIsFormatoCopa('c.formato');
            $campeoesRaw = $this->db->fetchAll("
                SELECT
                    t.id,
                    t.nome,
                    t.logo_url AS escudo_url,
                    CASE WHEN {$sqlEhCopa} THEN 'mata_mata' ELSE 'pontos_corridos' END AS formato_normalizado,
                    COUNT(c.id) AS titulos,
                    GROUP_CONCAT(c.nome SEPARATOR '||') AS nomes_campeonatos,
                    GROUP_CONCAT(c.data SEPARATOR '||') AS datas_campeonatos
                FROM campeonatos c
                JOIN times t ON t.id = c.time_campeao_id
                WHERE c.status = 'finalizado' OR c.time_campeao_id IS NOT NULL
                GROUP BY t.id, formato_normalizado
            ");

            $campeoes = [];
            foreach ($campeoesRaw as $row) {
                $nomes = explode('||', $row['nomes_campeonatos'] ?? '');
                $datas = explode('||', $row['datas_campeonatos'] ?? '');
                $conquistas = [];
                for ($i = 0; $i < count($nomes); $i++) {
                    if (!empty($nomes[$i])) {
                        $conquistas[] = [
                            'nome' => $nomes[$i],
                            'data' => $datas[$i] ?? ''
                        ];
                    }
                }
                usort($conquistas, function($a, $b) {
                    return strcmp($b['data'], $a['data']);
                });
                $campeoes[] = [
                    'id'         => (int)$row['id'],
                    'nome'       => $row['nome'],
                    'escudo_url' => $row['escudo_url'],
                    'formato'    => $row['formato_normalizado'],
                    'titulos'    => (int)$row['titulos'],
                    'conquistas' => $conquistas
                ];
            }

            // 7. Hist�ria do FutLendas (Legado)
            $campsRealizados = (int)($this->db->fetchOne("SELECT COUNT(*) as c FROM campeonatos WHERE status = 'finalizado' OR time_campeao_id IS NOT NULL")['c'] ?? 0);
            $timesParticiparam = (int)($this->db->fetchOne("SELECT COUNT(DISTINCT time_id) as c FROM campeonato_times")['c'] ?? 0);
            $mvpsDistribuidos = (int)($this->db->fetchOne("SELECT COUNT(*) as c FROM premios_rodada WHERE tipo_premio = 'mvp_rodada'")['c'] ?? 0);

            $historia = [
                'campeonatos_realizados' => $campsRealizados,
                'times_participaram'     => $timesParticiparam,
                'partidas_disputadas'    => $totalJogos,
                'gols_marcados'          => $totalGols,
                'media_gols'             => $mediaGols,
                'mvps_distribuidos'      => $mvpsDistribuidos,
            ];

            http_response_code(200);
            echo json_encode([
                'totais'           => [
                    'total_partidas'  => $totalJogos,
                    'total_gols'      => $totalGols,
                    'total_jogadores' => $totalJogadores,
                    'media_gols'      => $mediaGols,
                ],
                'campeonato_atual'  => $campeonatoAtualData,
                'destaques_racha'   => $destaquesRachaData,
                'ultimo_campeonato' => $ultimoCampeonatoData,
                'destaques'         => $destaquesData,
                'ultima_rodada'    => [
                    'rodada_id'        => $ultimaRodadaInfo ? (int)$ultimaRodadaInfo['id'] : null,
                    'data'             => $ultimaRodadaInfo ? $ultimaRodadaInfo['data'] : null,
                    'campeonato_id'    => $ultimaRodadaInfo && $ultimaRodadaInfo['campeonato_id'] ? (int)$ultimaRodadaInfo['campeonato_id'] : null,
                    'is_rachao'        => empty($ultimaRodadaInfo['campeonato_id']),
                    'campeonato_nome'  => $ultimaRodadaInfo ? $ultimaRodadaInfo['campeonato_nome'] : null,
                    'partidas'         => $partidasUltimaRodada,
                ],
                'momentos'         => $momentos,
                'tendencias'       => $tendencias,
                'top_jogadores'    => $topJogadores,
                'campeoes'         => $campeoes,
                'historia'         => $historia,
            ], JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES | JSON_INVALID_UTF8_SUBSTITUTE);

        } catch (\Throwable $e) {
            error_log('[dashboard/overview] ERROR: ' . $e->getMessage() . ' in ' . $e->getFile() . ':' . $e->getLine());
            http_response_code(500);
            echo json_encode(['error' => $e->getMessage()], JSON_UNESCAPED_UNICODE);
        }
    }
}
