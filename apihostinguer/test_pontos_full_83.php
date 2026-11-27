<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";
require_once "/var/www/api/src/controllers/Pontos.php";
require_once "/var/www/api/src/controllers/RodadaController.php";

$db = Database::getInstance();
$rodadaId = 83;

// get jogadoresQueJogaram
$jogadoresComEvento = $db->fetchAll("
    SELECT DISTINCT ev.jogador_id FROM campeonato_eventos_partida ev JOIN campeonato_partidas cp ON cp.id = ev.partida_id WHERE cp.rodada_id = ? AND cp.status = 'finalizada'
", [$rodadaId]);
$jogadoresComStats = $db->fetchAll("
    SELECT DISTINCT ep.jogador_id FROM campeonato_estatisticas_partida ep JOIN campeonato_partidas cp ON cp.id = ep.partida_id WHERE cp.rodada_id = ? AND cp.status = 'finalizada'
", [$rodadaId]);

$jogadoresQueJogaram = [];
foreach ($jogadoresComEvento as $jr) { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }
foreach ($jogadoresComStats as $jr)  { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }

$partidas = $db->fetchAll("
    SELECT id, timeA_id, timeB_id, placar_timeA, placar_timeB, goleiro_timeA_id, goleiro_timeB_id
    FROM campeonato_partidas WHERE rodada_id = ? AND status = 'finalizada'
", [$rodadaId]);

$pontosReais = [];
foreach ($partidas as $p) {
    $partidaId = (int)$p['id'];
    $placarA = (int)$p['placar_timeA'];
    $placarB = (int)$p['placar_timeB'];
    $goleiroA = $p['goleiro_timeA_id'] ? (int)$p['goleiro_timeA_id'] : null;
    $goleiroB = $p['goleiro_timeB_id'] ? (int)$p['goleiro_timeB_id'] : null;

    $resultadoA = $placarA > $placarB ? 'vitoria' : ($placarA === $placarB ? 'empate' : 'derrota');
    $resultadoB = $placarB > $placarA ? 'vitoria' : ($placarB === $placarA ? 'empate' : 'derrota');
    $cleanSheetA = ($placarB === 0) ? 1 : 0;
    $cleanSheetB = ($placarA === 0) ? 1 : 0;

    $estatisticas = $db->fetchAll("
        SELECT ep.jogador_id, ep.time_id, ep.gols, ep.assistencias, COALESCE(ep.gols_contra, 0) AS gols_contra, j.joga_recuado, j.posicao
        FROM campeonato_estatisticas_partida ep
        JOIN jogadores j ON j.id = ep.jogador_id
        WHERE ep.partida_id = ?
    ", [$partidaId]);

    foreach ($estatisticas as $ep) {
        $jid = (int)$ep['jogador_id'];
        if (!isset($jogadoresQueJogaram[$jid])) continue;

        $timeId = (int)$ep['time_id'];
        $gols   = (int)$ep['gols'];
        $assists = (int)$ep['assistencias'];
        $gc     = (int)$ep['gols_contra'];
        $posicao = $ep['posicao'];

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
        $temContribuicao = ($gols > 0 || $assists > 0 || $ehGoleiro || $jogaRecuado || isset($jogadoresComEvento[$jid]));

        $vitorias = $resultado === 'vitoria' ? 1 : 0;
        $empates  = $resultado === 'empate'  ? 1 : 0;
        $derrotas = $resultado === 'derrota' ? 1 : 0;

        try {
            if (!$temContribuicao) {
                $pts = 0.0;
            } elseif ($posicao === 'goleiro' || $ehGoleiro) {
                $golsSofridos = ($timeId === (int)$p['timeA_id']) ? $placarB : $placarA;
                $pts = Pontos::cartolendas_goleiro($cleanSheet, $golsSofridos, $vitorias, $empates, $derrotas);
            } elseif ($jogaRecuado) {
                $pts = Pontos::cartolendas_zagueiro($gols, $assists, $cleanSheet, $vitorias, $empates, $derrotas);
            } else {
                $pts = Pontos::cartolendas_linha($gols, $assists, $vitorias, $empates, $derrotas);
            }
        } catch (\Throwable $e) {
            echo "ERROR IN PONTOS: " . $e->getMessage() . "\n";
            exit;
        }

        if (!isset($pontosReais[$jid])) $pontosReais[$jid] = 0.0;
        $pontosReais[$jid] += $pts;
    }
}
echo "PONTOS REAIS: " . count($pontosReais) . "\n";
print_r($pontosReais);
