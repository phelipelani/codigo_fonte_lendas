<?php
$file = '/var/www/api/src/controllers/RodadaController.php';
$content = file_get_contents($file);

$search = <<<'EOF'
        $jogadores = $this->db->fetchAll("
            SELECT
                ep.jogador_id,
                j.nome,
                j.joga_recuado,
                SUM(ep.gols)          AS gols,
                SUM(ep.assistencias)  AS assists,
                SUM(ep.clean_sheet)   AS clean_sheets,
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

        // Calcula pontuação de cada jogador
        $pontuados = [];
        foreach ($jogadores as $j) {
            $gols    = (int)$j['gols'];
            $assists = (int)$j['assists'];
            $cs      = (int)$j['clean_sheets'];
            $v       = (int)$j['vitorias'];
            $e       = (int)$j['empates'];
            $d       = (int)$j['derrotas'];
            $isRec   = (int)$j['joga_recuado'] === 1;
            $isGol   = (int)$j['is_goleiro'] > 0;

            if ($isGol || $isRec) {
                $pts = Pontos::calcularJogadorRecuado($cs, $v, $e, $d);
            } else {
                $pts = Pontos::calcularJogadorLinha($gols, $assists, 0, $v, $e, $d);
            }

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
EOF;

$replace = <<<'EOF'
        $jogadores = $this->db->fetchAll("
            SELECT
                ep.jogador_id,
                j.nome,
                j.joga_recuado,
                SUM(ep.gols)          AS gols,
                SUM(ep.assistencias)  AS assists,
                SUM(ep.clean_sheet)   AS clean_sheets,
                SUM(COALESCE(ep.cartao_amarelo, 0)) AS amarelos,
                SUM(COALESCE(ep.cartao_azul, 0))    AS azuis,
                SUM(COALESCE(ep.cartao_vermelho, 0)) AS vermelhos,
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

        // Calcula pontuação de cada jogador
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
                $pts = Pontos::calcularJogadorRecuado($cs, $v, $e, $d);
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
EOF;

// Normalize line endings
$search = str_replace("\r\n", "\n", $search);
$content = str_replace("\r\n", "\n", $content);

$newContent = str_replace($search, $replace, $content);

if ($newContent !== $content) {
    file_put_contents($file, $newContent);
    echo "Substituição realizada com sucesso na salvarPremiosRodada!\n";
} else {
    echo "Falha: Texto de busca não encontrado.\n";
}
