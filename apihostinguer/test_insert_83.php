<?php
require_once "/var/www/api/config/env.php";
require_once "/var/www/api/config/database.php";

try {
    $db = Database::getInstance();
    $pdo = $db->getConnection();
    
    $jid = 53;
    $rodadaId = 83;
    $novoPreco = 10.0;
    $variacaoReal = 1.0;
    $pontosRodadaAtual = 5.0;
    $mediaPontos = 5.0;

    $stmt = $pdo->prepare("
        INSERT INTO cartolendas_precos (jogador_id, rodada_id, preco, variacao, pontos_rodada, media_pontos)
        VALUES (?, ?, ?, ?, ?, ?)
        ON DUPLICATE KEY UPDATE
            preco = VALUES(preco),
            variacao = VALUES(variacao),
            pontos_rodada = VALUES(pontos_rodada),
            media_pontos = VALUES(media_pontos)
    ");
    $stmt->execute([$jid, $rodadaId, round($novoPreco, 2), $variacaoReal, $pontosRodadaAtual, $mediaPontos]);
    echo "Inserted successfully\n";
} catch (\Throwable $e) {
    echo "ERROR: " . $e->getMessage() . "\n";
}
