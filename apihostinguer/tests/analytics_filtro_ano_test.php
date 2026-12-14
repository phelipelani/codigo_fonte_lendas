<?php
/**
 * Suíte Automatizada — Filtro por Ano (?ano=YYYY) em GET /analytics/geral
 * Execução: C:\xampp\php\php.exe apihostinguer/tests/analytics_filtro_ano_test.php
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/Pontos.php';
require_once __DIR__ . '/../src/services/StatsService.php';
require_once __DIR__ . '/../src/controllers/AnalyticsController.php';

if (($_ENV['DB_NAME'] ?? '') === 'db_futlendas') {
    fwrite(STDERR, "ABORTADO: Não executar contra db_futlendas.\n");
    exit(1);
}

$db = Database::getInstance();
$timesCols = array_column($db->fetchAll('SHOW COLUMNS FROM times'), 'Field');
if (!in_array('cor', $timesCols, true)) {
    $db->execute('ALTER TABLE times ADD COLUMN cor VARCHAR(30) DEFAULT NULL');
}
$passed = 0;
$failed = 0;

function assertAno(bool $cond, string $label): void
{
    global $passed, $failed;
    if ($cond) {
        $passed++;
        echo "  [OK] {$label}\n";
    } else {
        $failed++;
        echo "  [FAIL] {$label}\n";
    }
}

$suffix = bin2hex(random_bytes(4));
$players = [];
$times = [];
$camps = [];
$rodadas = [];
$partidas = [];

try {
    // Usa anos isolados (2021 e 2022) para não colidir com dados existentes em futlendas_dev
    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, joga_recuado) VALUES (?, 'linha', 5, 0)", ["Artilheiro 2021 {$suffix}"]);
    $players['j21'] = (int)$db->lastInsertId();

    $db->execute("INSERT INTO jogadores (nome, posicao, nivel, joga_recuado) VALUES (?, 'linha', 5, 0)", ["Craque 2022 {$suffix}"]);
    $players['j22'] = (int)$db->lastInsertId();

    $db->execute("INSERT INTO times (nome) VALUES (?)", ["Time 21 {$suffix}"]);
    $times['tA'] = (int)$db->lastInsertId();

    $db->execute("INSERT INTO times (nome) VALUES (?)", ["Time 22 {$suffix}"]);
    $times['tB'] = (int)$db->lastInsertId();

    // Campeonato de 2021 (Liga vencida por j21)
    $db->execute(
        "INSERT INTO campeonatos (nome, formato, status, data, time_campeao_id) VALUES (?, 'liga', 'finalizado', '2021-08-15', ?)",
        ["Liga 2021 {$suffix}", $times['tA']]
    );
    $camps['c21'] = (int)$db->lastInsertId();
    $db->execute(
        "INSERT INTO campeonato_vencedores (campeonato_id, time_id, jogador_id, posicao) VALUES (?, ?, ?, 1)",
        [$camps['c21'], $times['tA'], $players['j21']]
    );

    // Campeonato de 2022 (Copa vencida por j22, sem rodada_id na partida final para testar fallback por c.data!)
    $db->execute(
        "INSERT INTO campeonatos (nome, formato, status, data, time_campeao_id) VALUES (?, 'copa_5_semi_classica', 'finalizado', '2022-11-20', ?)",
        ["Copa 2022 {$suffix}", $times['tB']]
    );
    $camps['c22'] = (int)$db->lastInsertId();
    $db->execute(
        "INSERT INTO campeonato_vencedores (campeonato_id, time_id, jogador_id, posicao) VALUES (?, ?, ?, 1)",
        [$camps['c22'], $times['tB'], $players['j22']]
    );

    // Rodada em 2021 (sem fim_em nas partidas para testar fallback por r.data!)
    $db->execute("INSERT INTO rodadas (campeonato_id, data, status) VALUES (?, '2021-08-15', 'finalizada')", [$camps['c21']]);
    $rodadas['r21'] = (int)$db->lastInsertId();
    $db->execute("INSERT INTO premios_rodada (rodada_id, jogador_id, tipo_premio) VALUES (?, ?, 'mvp_rodada')", [$rodadas['r21'], $players['j21']]);

    // 2 partidas em 2021: j21 faz 5 gols no total (3 + 2), fim_em = NULL
    foreach ([3, 2] as $gols) {
        $db->execute(
            "INSERT INTO campeonato_partidas (campeonato_id, rodada_id, timeA_id, timeB_id, placar_timeA, placar_timeB, status, fim_em)
             VALUES (?, ?, ?, ?, ?, 0, 'finalizada', NULL)",
            [$camps['c21'], $rodadas['r21'], $times['tA'], $times['tB'], $gols]
        );
        $pid = (int)$db->lastInsertId();
        $partidas[] = $pid;
        $db->execute(
            "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
             VALUES (?, ?, ?, ?, 1, 1)",
            [$pid, $players['j21'], $times['tA'], $gols]
        );
        $db->execute(
            "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
             VALUES (?, ?, ?, 0, 0, 0)",
            [$pid, $players['j22'], $times['tB']]
        );
    }

    // 1 partida de Copa em 2022: rodada_id = NULL e fim_em = NULL (usa c.data = 2022-11-20!), j22 faz 4 gols
    $db->execute(
        "INSERT INTO campeonato_partidas (campeonato_id, rodada_id, timeA_id, timeB_id, placar_timeA, placar_timeB, status, fim_em)
         VALUES (?, NULL, ?, ?, 1, 4, 'finalizada', NULL)",
        [$camps['c22'], $times['tA'], $times['tB']]
    );
    $pid22 = (int)$db->lastInsertId();
    $partidas[] = $pid22;
    $db->execute(
        "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
         VALUES (?, ?, ?, 1, 0, 0)",
        [$pid22, $players['j21'], $times['tA']]
    );
    $db->execute(
        "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
         VALUES (?, ?, ?, 4, 2, 0)",
        [$pid22, $players['j22'], $times['tB']]
    );

    $ctrl = new AnalyticsController();

    // 1. Consulta filtrada por 2021
    $_GET = ['ano' => '2021'];
    ob_start();
    $ctrl->geral();
    $res21 = json_decode((string)ob_get_clean(), true);

    assertAno($res21['ano_selecionado'] === 2021, 'Ano selecionado = 2021');
    assertAno(in_array(2021, $res21['anos_disponiveis'], true) && in_array(2022, $res21['anos_disponiveis'], true), 'anos_disponiveis lista 2021 e 2022');
    assertAno($res21['totais']['total_jogos'] === 2, "2021 computou exatamente 2 partidas mesmo com fim_em NULL (obtido {$res21['totais']['total_jogos']})");
    assertAno($res21['totais']['total_gols'] === 5, "2021 computou exatamente 5 gols (obtido {$res21['totais']['total_gols']})");
    assertAno($res21['totais']['total_jogadores'] === 2, "2021 computou 2 jogadores participantes (obtido {$res21['totais']['total_jogadores']})");
    assertAno((int)$res21['rankings']['artilheiros'][0]['id'] === $players['j21'] && (int)$res21['rankings']['artilheiros'][0]['gols'] === 5, 'Artilheiro de 2021 é j21 com 5 gols');

    $j21Rank21 = current(array_filter($res21['rankingPontuacao'], fn($r) => (int)$r['id'] === $players['j21']));
    $j22Rank21 = current(array_filter($res21['rankingPontuacao'], fn($r) => (int)$r['id'] === $players['j22']));
    assertAno((int)$j21Rank21['titulos'] === 1 && (int)$j21Rank21['mvps'] === 1, 'Em 2021 j21 tem 1 título de Liga e 1 MVP');
    assertAno((int)$j22Rank21['titulos'] === 0, 'Em 2021 o título de Copa de 2022 de j22 NÃO entra');

    // 2. Consulta filtrada por 2022
    $_GET = ['ano' => '2022'];
    ob_start();
    $ctrl->geral();
    $res22 = json_decode((string)ob_get_clean(), true);

    assertAno($res22['ano_selecionado'] === 2022, 'Ano selecionado = 2022');
    assertAno($res22['totais']['total_jogos'] === 1, "2022 computou exatamente 1 partida de Copa via fallback c.data (obtido {$res22['totais']['total_jogos']})");
    assertAno($res22['totais']['total_gols'] === 5, "2022 computou exatamente 5 gols (1+4) (obtido {$res22['totais']['total_gols']})");
    assertAno((int)$res22['rankings']['artilheiros'][0]['id'] === $players['j22'] && (int)$res22['rankings']['artilheiros'][0]['gols'] === 4, 'Artilheiro de 2022 é j22 com 4 gols');

    $j22Rank22 = current(array_filter($res22['rankingPontuacao'], fn($r) => (int)$r['id'] === $players['j22']));
    assertAno((int)$j22Rank22['titulos'] === 1 && count($res22['copas']) === 1, 'Em 2022 j22 recebe seu título da Copa 2022');

    // 3. Parâmetro inválido retorna HTTP 400
    $_GET = ['ano' => 'invalido'];
    ob_start();
    $ctrl->geral();
    $resErr = json_decode((string)ob_get_clean(), true);
    assertAno(($resErr['error'] ?? false) === true, 'Ano inválido rejeitado com erro 400');
} finally {
    $_GET = [];
    if (!empty($partidas)) {
        $inP = implode(',', $partidas);
        $db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id IN ({$inP})");
        $db->execute("DELETE FROM campeonato_partidas WHERE id IN ({$inP})");
    }
    if (!empty($rodadas)) {
        $inR = implode(',', array_values($rodadas));
        $db->execute("DELETE FROM premios_rodada WHERE rodada_id IN ({$inR})");
        $db->execute("DELETE FROM rodadas WHERE id IN ({$inR})");
    }
    if (!empty($camps)) {
        $inC = implode(',', array_values($camps));
        $db->execute("DELETE FROM campeonato_vencedores WHERE campeonato_id IN ({$inC})");
        $db->execute("DELETE FROM campeonatos WHERE id IN ({$inC})");
    }
    if (!empty($times)) {
        $inT = implode(',', array_values($times));
        $db->execute("DELETE FROM times WHERE id IN ({$inT})");
    }
    if (!empty($players)) {
        $inJ = implode(',', array_values($players));
        $db->execute("DELETE FROM jogadores WHERE id IN ({$inJ})");
    }
}

echo "\nRESULTADO FILTRO ANO ANALYTICS: {$passed} OK, {$failed} FALHAS\n";
exit($failed > 0 ? 1 : 0);
