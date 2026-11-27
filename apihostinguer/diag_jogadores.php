<?php
require_once __DIR__ . '/src/core/Database.php';

try {
    $db = Database::getInstance();

    echo "--- BUSCANDO TODOS OS JOGADORES COM NOME PARECIDO ---\n";
    $atuais = $db->fetchAll("SELECT id, nome FROM jogadores WHERE nome LIKE '%lui%' OR nome LIKE '%modelo%' OR nome LIKE '%caio%'");
    print_r($atuais);

    echo "\n--- ESTATISTICAS DE JOGADORES 'DELETADOS' (ORFAOS) ---\n";
    $orfaos = $db->fetchAll("
        SELECT ep.jogador_id, COUNT(*) as qtd_partidas, SUM(ep.gols) as total_gols, SUM(ep.assistencias) as total_assistencias
        FROM campeonato_estatisticas_partida ep
        LEFT JOIN jogadores j ON ep.jogador_id = j.id
        WHERE j.id IS NULL
        GROUP BY ep.jogador_id
    ");
    print_r($orfaos);

    $eventosOrfaos = $db->fetchAll("
        SELECT ev.jogador_id, ev.tipo, COUNT(*) as qtd
        FROM campeonato_eventos_partida ev
        LEFT JOIN jogadores j ON ev.jogador_id = j.id
        WHERE j.id IS NULL
        GROUP BY ev.jogador_id, ev.tipo
    ");
    print_r($eventosOrfaos);
    
    // Verificando também no campeonato_jogadores (inscrições)
    $inscricoesOrfas = $db->fetchAll("
        SELECT cj.jogador_id, c.nome as campeonato
        FROM campeonato_jogadores cj
        JOIN campeonatos c ON c.id = cj.campeonato_id
        LEFT JOIN jogadores j ON cj.jogador_id = j.id
        WHERE j.id IS NULL
    ");
    echo "\n--- INSCRICOES EM CAMPEONATOS DE JOGADORES DELETADOS ---\n";
    print_r($inscricoesOrfas);

} catch (Exception $e) {
    echo "Erro: " . $e->getMessage() . "\n";
}
