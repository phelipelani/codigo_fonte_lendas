<?php
/**
 * Suíte Completa — Sistema Oficial de XP de Carreira, Curva Lv 1..12+ e Recompensas Idempotentes
 * Execução: C:\xampp\php\php.exe apihostinguer/tests/xp_carreira_recompensas_test.php
 */

require_once __DIR__ . '/../config/env.php';
require_once __DIR__ . '/../config/database.php';
require_once __DIR__ . '/../src/utils/HttpError.php';
require_once __DIR__ . '/../src/services/CarteiraService.php';
require_once __DIR__ . '/../src/services/XpCarreiraService.php';
require_once __DIR__ . '/../src/controllers/XpController.php';
require_once __DIR__ . '/../src/controllers/JogadorController.php';

$dbName = $_ENV['DB_NAME'] ?? '';
if ($dbName === 'db_futlendas') {
    fwrite(STDERR, "ABORTADO: Este teste não pode ser executado contra o banco de produção db_futlendas.\n");
    exit(1);
}

$db = Database::getInstance();
$pdo = $db->getConnection();

// Garante aplicação idempotente da Migration 013 no banco local de testes
$sql013 = file_get_contents(__DIR__ . '/../migrations/013_sistema_xp_carreira_e_recompensas.sql');
foreach (array_filter(array_map('trim', explode(';', $sql013))) as $stmtSql) {
    // Remove linhas de comentário puro e verifica se sobrou comando SQL
    $cleanLines = array_filter(
        explode("\n", $stmtSql),
        fn($l) => trim($l) !== '' && !str_starts_with(trim($l), '--')
    );
    if (!empty($cleanLines)) {
        $pdo->exec($stmtSql);
    }
}

$passed = 0;
$failed = 0;

function assertXp(bool $cond, string $label): void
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

function assertThrowsXpHttp(callable $fn, int $expectedCode, string $label): void
{
    global $passed, $failed;
    try {
        $fn();
        $failed++;
        echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, nenhuma exceção lançada)\n";
    } catch (HttpError $e) {
        if ($e->getStatusCode() === $expectedCode) {
            $passed++;
            echo "  [OK] {$label} (HTTP {$e->getStatusCode()})\n";
        } else {
            $failed++;
            echo "  [FAIL] {$label} (esperava HTTP {$expectedCode}, obteve {$e->getStatusCode()}: {$e->getMessage()})\n";
        }
    }
}

echo "=== 1. TESTES PUROS DE CÁLCULO DE XP, EQUILÍBRIO POR POSIÇÃO E CURVA LV 1..12+ ===\n";

// Curva oficial: Lv 12 = 9.800 XP e veteranos atuais com ~6.000 XP no máximo Lv 9
assertXp(XpCarreiraService::xpMinimoParaNivel(1) === 0, 'Lv 1 inicia em 0 XP');
assertXp(XpCarreiraService::xpMinimoParaNivel(9) === 5250, 'Lv 9 exige 5.250 XP');
assertXp(XpCarreiraService::xpMinimoParaNivel(10) === 6700, 'Lv 10 exige 6.700 XP');
assertXp(XpCarreiraService::xpMinimoParaNivel(12) === 9800, 'Lv 12 (Fogo & Gelo) exige exatamente 9.800 XP');
assertXp(XpCarreiraService::xpMinimoParaNivel(13) === 11600, 'Lv 13 (Prestígio) exige 11.600 XP (+1.800)');

// Simulação real do #1 veterano atual (Gogo: goleiro, 214J, 81V, 61E, 72D, 3A, 70CS, 16 prêmios)
$xpGogo = XpCarreiraService::calcularXpDeContadores([
    'jogos'              => 214,
    'vitorias'           => 81,
    'empates'            => 61,
    'derrotas'           => 72,
    'gols'               => 0,
    'assists'            => 3,
    'clean_sheets'       => 70,
    'premios_rodada'     => 14,
    'premios_campeonato' => 2,
    'titulos_copa'       => 0,
    'titulos_liga'       => 0,
], true);
assertXp($xpGogo['nivel'] === 9, "Top veterano goleiro fica no teto atual Lv 9 (calculado: Lv {$xpGogo['nivel']}, {$xpGogo['xp_total']} XP)");

// Simulação real de Lani (linha recuado: 166J, 67V, 50E, 49D, 24G, 26A, 60CS, 5 títulos)
$xpLani = XpCarreiraService::calcularXpDeContadores([
    'jogos'              => 166,
    'vitorias'           => 67,
    'empates'            => 50,
    'derrotas'           => 49,
    'gols'               => 24,
    'assists'            => 26,
    'clean_sheets'       => 60,
    'premios_rodada'     => 8,
    'premios_campeonato' => 2,
    'titulos_copa'       => 2,
    'titulos_liga'       => 3,
], true);
assertXp($xpLani['nivel'] === 9, "Top veterano multicampeão fica no teto atual Lv 9 (calculado: Lv {$xpLani['nivel']}, {$xpLani['xp_total']} XP)");

// Diferença justa de Clean Sheet: defensivo (+10) vs ofensivo (+3)
$csDef = XpCarreiraService::calcularXpDeContadores(['clean_sheets' => 10], true);
$csOf  = XpCarreiraService::calcularXpDeContadores(['clean_sheets' => 10], false);
assertXp($csDef['xp_total'] === 100 && $csOf['xp_total'] === 30, 'Clean Sheet premia +10 XP defensivo e +3 XP ofensivo');

echo "\n=== 2. TESTES TRANSACIONAIS DE RECOMPENSAS, IDEMPOTÊNCIA, MODAL ÚNICO E ANTI-ABUSO ===\n";

$suffix = bin2hex(random_bytes(4));
$createdUsers = [];
$createdPlayers = [];
$createdCamps = [];
$createdTimes = [];
$createdRodadas = [];
$createdPartidas = [];

try {
    // Cria 2 usuários de teste e 2 jogadores
    foreach (['u1', 'u2'] as $tag) {
        $uname = "xp_test_{$tag}_{$suffix}";
        $db->execute(
            "INSERT INTO usuarios (username, email, password_hash, role, ativo) VALUES (?, ?, ?, 'player', 1)",
            [$uname, "{$uname}@test.local", password_hash('Senha123!', PASSWORD_BCRYPT)]
        );
        $createdUsers[$tag] = (int)$db->lastInsertId();
    }

    // Jogador 1: técnico nivel=2 (baixo no sorteio), mas veterano em campo (vai atingir Lv 5 de Carreira!)
    $db->execute(
        "INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, usuario_id) VALUES (?, 'linha', 2, 1, ?)",
        ["Veterano XP {$suffix}", $createdUsers['u1']]
    );
    $createdPlayers['j1'] = (int)$db->lastInsertId();

    // Jogador 2: técnico nivel=10 (craque no sorteio), mas novato com 0 partidas no FutLendas (Lv 1 de Carreira!)
    $db->execute(
        "INSERT INTO jogadores (nome, posicao, nivel, joga_recuado, usuario_id) VALUES (?, 'linha', 10, 0, NULL)",
        ["Novato Tecnico10 {$suffix}"]
    );
    $createdPlayers['j2'] = (int)$db->lastInsertId();

    // Cria times, campeonato, rodada e partidas finalizadas para o Jogador 1 atingir Lv 5 (~1.250 XP)
    $db->execute("INSERT INTO times (nome) VALUES (?)", ["Time A XP {$suffix}"]);
    $timeA = (int)$db->lastInsertId();
    $createdTimes[] = $timeA;

    $db->execute("INSERT INTO times (nome) VALUES (?)", ["Time B XP {$suffix}"]);
    $timeB = (int)$db->lastInsertId();
    $createdTimes[] = $timeB;

    $db->execute(
        "INSERT INTO campeonatos (nome, formato, status, data) VALUES (?, 'copa_5_semi_classica', 'finalizado', CURDATE())",
        ["Copa XP {$suffix}"]
    );
    $campId = (int)$db->lastInsertId();
    $createdCamps[] = $campId;

    // Título de Copa para j1 (+160 XP) + 1 prêmio de campeonato (+65 XP) + 1 pe_de_rato que NÃO deve somar XP!
    $db->execute(
        "INSERT INTO campeonato_vencedores (campeonato_id, time_id, jogador_id) VALUES (?, ?, ?)",
        [$campId, $timeA, $createdPlayers['j1']]
    );
    $db->execute(
        "INSERT INTO campeonato_premios (campeonato_id, jogador_id, tipo_premio) VALUES (?, ?, 'melhor_zagueiro'), (?, ?, 'pe_de_rato')",
        [$campId, $createdPlayers['j1'], $campId, $createdPlayers['j1']]
    );

    $db->execute("INSERT INTO rodadas (data, status) VALUES (CURDATE(), 'finalizada')");
    $rodadaId = (int)$db->lastInsertId();
    $createdRodadas[] = $rodadaId;

    // 20 vitórias com 1 gol e 1 CS cada:
    // Por partida: 13 (jogo) + 17 (vitória) + 8 (gol) + 10 (CS recuado) = 48 XP
    // 20 * 48 = 960 XP + 160 (Copa) + 65 (Prêmio) = 1.185 XP -> Nível 5 (1.150..1.849 XP)!
    for ($i = 0; $i < 20; $i++) {
        $db->execute(
            "INSERT INTO campeonato_partidas (campeonato_id, rodada_id, timeA_id, timeB_id, placar_timeA, placar_timeB, status)
             VALUES (?, ?, ?, ?, 2, 0, 'finalizada')",
            [$campId, $rodadaId, $timeA, $timeB]
        );
        $pId = (int)$db->lastInsertId();
        $createdPartidas[] = $pId;

        $db->execute(
            "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
             VALUES (?, ?, ?, 1, 0, 1)",
            [$pId, $createdPlayers['j1'], $timeA]
        );
    }

    $xpSvc = new XpCarreiraService($db);
    $carteiraSvc = new CarteiraService($db);

    // 2.1. Primeira sincronização pós-login: deve conceder retroativamente Lv 2, 3, 4 e 5
    // Lv 2: +25 LC | Lv 3: +1 pacote | Lv 4: +25 LC | Lv 5: +1 pacote => Total: 50.00 LC e 2 pacotes!
    $status1 = $xpSvc->sincronizarStatusUsuario($createdUsers['u1']);
    assertXp($status1['vinculado'] === true, 'Usuário u1 reconhecido como vinculado');
    assertXp($status1['xp']['xp_total'] === 1185, "XP calculado exato ignorando Pé de Rato (esperado 1185, obtido {$status1['xp']['xp_total']})");
    assertXp($status1['xp']['nivel'] === 5, "Jogador j1 atingiu Nível 5 de Carreira (obtido {$status1['xp']['nivel']})");
    assertXp($status1['modal_pendente'] !== null, 'Modal pendente retornado no 1º login');
    assertXp($status1['modal_pendente']['eh_retroativo'] === true, 'Modal identificado como bônus retroativo');
    assertXp((int)$status1['modal_pendente']['total_lendacoins'] === 50, 'Modal informa +50 LendaCoins creditadas (Lv 2 + Lv 4)');
    assertXp((int)$status1['modal_pendente']['total_pacotinhos'] === 2, 'Modal informa +2 Pacotinhos grátis (Lv 3 + Lv 5)');
    assertXp(count($status1['modal_pendente']['brasoes_desbloqueados']) === 4, 'Modal lista os 4 brasões desbloqueados (Lv 2..5)');

    $cart1 = $carteiraSvc->obterCarteira($createdUsers['u1']);
    assertXp($cart1['saldo'] === '50.00', "Carteira oficial recebeu exatamente 50.00 LendaCoins (saldo: {$cart1['saldo']})");

    $pacotesU1 = (int)($db->fetchOne(
        "SELECT COUNT(*) AS n FROM album_pacotes WHERE usuario_id = ? AND tipo = 'nivel_xp' AND status = 'fechado'",
        [$createdUsers['u1']]
    )['n'] ?? 0);
    assertXp($pacotesU1 === 2, "Álbum recebeu exatamente 2 pacotinhos fechados tipo nivel_xp (obtido: {$pacotesU1})");

    // 2.2. Idempotência: chamar sincronizarStatusUsuario repetidas vezes NÃO duplica moedas nem pacotes
    $status2 = $xpSvc->sincronizarStatusUsuario($createdUsers['u1']);
    $status3 = $xpSvc->sincronizarStatusUsuario($createdUsers['u1']);
    $cartAfterRepeat = $carteiraSvc->obterCarteira($createdUsers['u1']);
    $pacotesAfterRepeat = (int)($db->fetchOne(
        "SELECT COUNT(*) AS n FROM album_pacotes WHERE usuario_id = ? AND tipo = 'nivel_xp'",
        [$createdUsers['u1']]
    )['n'] ?? 0);
    assertXp($cartAfterRepeat['saldo'] === '50.00' && $pacotesAfterRepeat === 2, 'Chamadas repetidas são 100% idempotentes (zero crédito duplicado)');

    // 2.3. Exibição única do modal: após marcarModalVisto, o modal NUNCA mais volta para os níveis 2..5
    $marcado = $xpSvc->marcarModalVisto($createdUsers['u1'], 5);
    assertXp($marcado['marcados'] === 4, 'marcarModalVisto atualizou os 4 níveis (2..5)');

    $statusPosVisto = $xpSvc->sincronizarStatusUsuario($createdUsers['u1']);
    assertXp($statusPosVisto['modal_pendente'] === null, 'Após marcado como visto, modal_pendente retorna NULL nos próximos logins');

    // 2.4. Progressão futura: j1 joga mais 15 vitórias (+720 XP => 1.905 XP => sobe para o Lv 6 = 1.850 XP!)
    // Lv 6 concede +35.00 LendaCoins e Brasão Esparta em Chamas
    for ($i = 0; $i < 15; $i++) {
        $db->execute(
            "INSERT INTO campeonato_partidas (campeonato_id, rodada_id, timeA_id, timeB_id, placar_timeA, placar_timeB, status)
             VALUES (?, ?, ?, ?, 2, 0, 'finalizada')",
            [$campId, $rodadaId, $timeA, $timeB]
        );
        $pId = (int)$db->lastInsertId();
        $createdPartidas[] = $pId;

        $db->execute(
            "INSERT INTO campeonato_estatisticas_partida (partida_id, jogador_id, time_id, gols, assistencias, clean_sheet)
             VALUES (?, ?, ?, 1, 0, 1)",
            [$pId, $createdPlayers['j1'], $timeA]
        );
    }

    $statusLv6 = $xpSvc->sincronizarStatusUsuario($createdUsers['u1']);
    assertXp($statusLv6['xp']['nivel'] === 6, 'Jogador evoluiu para o Nível 6 após novas partidas');
    assertXp($statusLv6['modal_pendente'] !== null && $statusLv6['modal_pendente']['eh_retroativo'] === false, 'Novo level-up abre modal apenas do Nível 6 (progressão)');
    assertXp($statusLv6['modal_pendente']['nivel_anterior'] === 5 && $statusLv6['modal_pendente']['nivel_alcancado'] === 6, 'Modal mostra transição exata Lv 5 -> Lv 6');
    assertXp((int)$statusLv6['modal_pendente']['total_lendacoins'] === 35, 'Modal mostra apenas os +35 LendaCoins inéditos do Lv 6');
    assertXp($carteiraSvc->obterCarteira($createdUsers['u1'])['saldo'] === '85.00', 'Saldo acumulado da carteira foi para 85.00 LendaCoins');

    // 2.5. Autorização de Brasões no Vestiário separada do nível técnico (0..10)
    $jogCtrl = new JogadorController($db);
    $_REQUEST['authUser'] = ['userId' => $createdUsers['u1'], 'role' => 'player', 'jogadorId' => $createdPlayers['j1']];

    // j1 tem nivel técnico = 2, mas nivel_carreira = 6 -> DEVE conseguir equipar brasao_5 (Esparta em Chamas, Lv 6)!
    ob_start();
    $jogCtrl->updateVestiarioConfig($createdPlayers['j1'], ['brasao_id' => 'brasao_5']);
    $outOk = json_decode((string)ob_get_clean(), true);
    assertXp(($outOk['success'] ?? false) === true && $outOk['vestiario_config']['brasao_id'] === 'brasao_5', 'Veterano Lv 6 de Carreira equipa brasão de Lv 6 mesmo tendo nível técnico 2');

    // Mas j1 NÃO pode equipar brasao_6 (Lv 7)
    assertThrowsXpHttp(function () use ($jogCtrl, $createdPlayers) {
        $jogCtrl->updateVestiarioConfig($createdPlayers['j1'], ['brasao_id' => 'brasao_6']);
    }, 403, 'Veterano Lv 6 bloqueado ao tentar equipar brasão de Lv 7');

    // j2 tem nivel técnico = 10 no sorteio, mas 0 partidas (nivel_carreira = 1): vincula a u2 e tenta equipar brasao_4 (Lv 5) -> HTTP 403!
    $db->execute('UPDATE jogadores SET usuario_id = ? WHERE id = ?', [$createdUsers['u2'], $createdPlayers['j2']]);
    $_REQUEST['authUser'] = ['userId' => $createdUsers['u2'], 'role' => 'player', 'jogadorId' => $createdPlayers['j2']];
    assertThrowsXpHttp(function () use ($jogCtrl, $createdPlayers) {
        $jogCtrl->updateVestiarioConfig($createdPlayers['j2'], ['brasao_id' => 'brasao_4']);
    }, 403, 'Novato com 0 XP (Lv 1 Carreira) bloqueado em brasão Lv 5 mesmo tendo nível técnico 10 de sorteio');

    // 2.6. Proteção anti-farming em desvinculação/revinculação: se j1 (já resgatado até Lv 6) for transferido para u2, u2 NÃO ganha Lv 2..6 duplicado!
    $db->execute('UPDATE jogadores SET usuario_id = NULL WHERE id = ?', [$createdPlayers['j2']]);
    $db->execute('UPDATE jogadores SET usuario_id = NULL WHERE id = ?', [$createdPlayers['j1']]);
    $db->execute('UPDATE jogadores SET usuario_id = ? WHERE id = ?', [$createdUsers['u2'], $createdPlayers['j1']]);

    $statusTransferido = $xpSvc->sincronizarStatusUsuario($createdUsers['u2']);
    assertXp($statusTransferido['modal_pendente'] === null, 'Revinculação de atleta já premiado não gera prêmios duplicados');
    assertXp($carteiraSvc->obterCarteira($createdUsers['u2'])['saldo'] === '0.00', 'Conta u2 não recebeu LendaCoins duplicadas de atleta já resgatado');
} finally {
    // Limpeza completa dos dados temporários de teste
    if (!empty($createdPartidas)) {
        $inP = implode(',', array_map('intval', $createdPartidas));
        $db->execute("DELETE FROM campeonato_estatisticas_partida WHERE partida_id IN ({$inP})");
        $db->execute("DELETE FROM campeonato_partidas WHERE id IN ({$inP})");
    }
    if (!empty($createdRodadas)) {
        $inR = implode(',', array_map('intval', $createdRodadas));
        $db->execute("DELETE FROM rodadas WHERE id IN ({$inR})");
    }
    if (!empty($createdCamps)) {
        $inC = implode(',', array_map('intval', $createdCamps));
        $db->execute("DELETE FROM campeonato_vencedores WHERE campeonato_id IN ({$inC})");
        $db->execute("DELETE FROM campeonato_premios WHERE campeonato_id IN ({$inC})");
        $db->execute("DELETE FROM campeonatos WHERE id IN ({$inC})");
    }
    if (!empty($createdTimes)) {
        $inT = implode(',', array_map('intval', $createdTimes));
        $db->execute("DELETE FROM times WHERE id IN ({$inT})");
    }
    if (!empty($createdUsers)) {
        $inU = implode(',', array_map('intval', array_values($createdUsers)));
        $db->execute("DELETE FROM xp_recompensas_nivel WHERE usuario_id IN ({$inU})");
        $db->execute("DELETE FROM album_pacotes WHERE usuario_id IN ({$inU})");
        $db->execute("DELETE FROM carteira_movimentacoes WHERE usuario_id IN ({$inU})");
        $db->execute("DELETE FROM bets_carteira WHERE usuario_id IN ({$inU})");
    }
    if (!empty($createdPlayers)) {
        $inJ = implode(',', array_map('intval', array_values($createdPlayers)));
        try {
            $db->execute("DELETE FROM jogador_vestiario_config WHERE jogador_id IN ({$inJ})");
        } catch (Throwable $ignore) {
        }
        $db->execute("DELETE FROM jogadores WHERE id IN ({$inJ})");
    }
    if (!empty($createdUsers)) {
        $inU = implode(',', array_map('intval', array_values($createdUsers)));
        $db->execute("DELETE FROM usuarios WHERE id IN ({$inU})");
    }
}

echo "\nRESULTADO FINAL XP & RECOMPENSAS: {$passed} OK, {$failed} FALHAS\n";
exit($failed > 0 ? 1 : 0);
