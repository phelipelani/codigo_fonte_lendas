<?php
require_once '/var/www/api/config/env.php';
require_once '/var/www/api/config/database.php';
$db = Database::getInstance();
echo "=== JOGADOR 77 ===\n";
print_r($db->fetchOne("SELECT id, nome, posicao FROM jogadores WHERE id = 77"));

echo "=== TIME A (10) E B (15) ===\n";
print_r($db->fetchAll("SELECT ep.jogador_id, j.nome, j.posicao, ep.gols, ep.assistencias, ep.time_id FROM campeonato_estatisticas_partida ep JOIN jogadores j ON j.id = ep.jogador_id WHERE ep.partida_id = 436"));
