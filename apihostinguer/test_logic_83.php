<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";

try {
    $db = Database::getInstance();
    $pdo = $db->getConnection();
    
    $rodadaId = 83;
    
    $jogadoresComEvento = $db->query("
        SELECT DISTINCT ev.jogador_id FROM campeonato_eventos_partida ev JOIN campeonato_partidas cp ON cp.id = ev.partida_id WHERE cp.rodada_id = $rodadaId AND cp.status = 'finalizada'
    ")->fetchAll(PDO::FETCH_ASSOC);

    $jogadoresComStats = $db->query("
        SELECT DISTINCT ep.jogador_id FROM campeonato_estatisticas_partida ep JOIN campeonato_partidas cp ON cp.id = ep.partida_id WHERE cp.rodada_id = $rodadaId AND cp.status = 'finalizada'
    ")->fetchAll(PDO::FETCH_ASSOC);

    $jogadoresQueJogaram = [];
    foreach ($jogadoresComEvento as $jr) { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }
    foreach ($jogadoresComStats as $jr) { $jogadoresQueJogaram[(int)$jr['jogador_id']] = true; }

    if (empty($jogadoresQueJogaram)) { echo "EMPTY jogadoresQueJogaram\n"; exit; }

    $partidas = $db->query("
        SELECT id, timeA_id, timeB_id, placar_timeA, placar_timeB, goleiro_timeA_id, goleiro_timeB_id
        FROM campeonato_partidas WHERE rodada_id = $rodadaId AND status = 'finalizada'
    ")->fetchAll(PDO::FETCH_ASSOC);

    $pontosReais = [];
    foreach ($partidas as $p) {
        $partidaId = (int)$p['id'];
        $estatisticas = $db->query("
            SELECT ep.jogador_id, ep.time_id, ep.gols, ep.assistencias, COALESCE(ep.gols_contra, 0) AS gols_contra, j.joga_recuado
            FROM campeonato_estatisticas_partida ep JOIN jogadores j ON j.id = ep.jogador_id WHERE ep.partida_id = $partidaId
        ")->fetchAll(PDO::FETCH_ASSOC);

        foreach ($estatisticas as $ep) {
            $jid = (int)$ep['jogador_id'];
            if (!isset($jogadoresQueJogaram[$jid])) continue;
            // Fake points calculation
            if (!isset($pontosReais[$jid])) $pontosReais[$jid] = 0.0;
            $pontosReais[$jid] += 5.0; // dummy
        }
    }

    if (empty($pontosReais)) { echo "EMPTY pontosReais\n"; exit; }

    $somaTotal = 0.0;
    $countTotal = 0;
    foreach ($pontosReais as $jid => $pts) {
        $somaTotal += $pts;
        $countTotal++;
    }
    $mediaGeral = $countTotal > 0 ? ($somaTotal / $countTotal) : 0.0;
    echo "mediaGeral: $mediaGeral, count: $countTotal\n";

    $precosAnteriores = [];
    $ultimos = $db->query("
        SELECT jogador_id, preco FROM cartolendas_precos
        WHERE rodada_id = (SELECT MAX(rodada_id) FROM cartolendas_precos cp WHERE cp.jogador_id = cartolendas_precos.jogador_id)
    ")->fetchAll(PDO::FETCH_ASSOC);
    foreach ($ultimos as $u) {
        $precosAnteriores[(int)$u['jogador_id']] = (float)$u['preco'];
    }

    $precosAtuais = [];
    foreach ($jogadoresQueJogaram as $jid => $_) {
        $pontosDaRodada = $pontosReais[$jid] ?? 0.0;
        $precosAtuais[$jid] = $pontosDaRodada;
    }

    if (empty($precosAtuais)) { echo "EMPTY precosAtuais\n"; exit; }

    echo "ALL OK, WOULD INSERT " . count($precosAtuais) . " PLAYERS\n";

} catch (\Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
