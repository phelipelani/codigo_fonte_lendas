<?php
require_once __DIR__ . '/public/bootstrap.php';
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
            echo "Partida {$p['id']} Jogador {$jogId}: {$ca}A {$caz}Z {$cv}V\n";
        }
    }
}
echo "Concluido.\n";
