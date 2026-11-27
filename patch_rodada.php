<?php
$file = '/var/www/api/src/controllers/RodadaController.php';
$content = file_get_contents($file);

$search = <<<'EOF'
        // Busca apenas jogadores inscritos no campeonato (via elencos dos times)
        $todosJogadores = $this->db->fetchAll("
            SELECT DISTINCT ce.jogador_id AS id
            FROM campeonato_elencos ce
            WHERE ce.campeonato_id = ?
        ", [$campeonatoId]);
EOF;

$replace = <<<'EOF'
        // Busca jogadores inscritos no campeonato, os que jogaram esta rodada, e os que tinham preco na rodada anterior
        $jids = [];
        $inscritos = $this->db->fetchAll("
            SELECT DISTINCT ce.jogador_id AS id
            FROM campeonato_elencos ce
            WHERE ce.campeonato_id = ?
        ", [$campeonatoId]);
        foreach ($inscritos as $j) $jids[(int)$j['id']] = true;

        if ($rodadaAnteriorId) {
            $prev = $this->db->fetchAll("SELECT jogador_id FROM cartolendas_precos WHERE rodada_id = ?", [$rodadaAnteriorId]);
            foreach ($prev as $p) $jids[(int)$p['jogador_id']] = true;
        }

        foreach ($pontosReais as $jid => $pts) {
            $jids[(int)$jid] = true;
        }

        $todosJogadores = [];
        foreach ($jids as $jid => $v) {
            $todosJogadores[] = ['id' => $jid];
        }
EOF;

$search = str_replace("\r\n", "\n", $search);
$content = str_replace("\r\n", "\n", $content);

$newContent = str_replace($search, $replace, $content);

if ($newContent !== $content) {
    file_put_contents($file, $newContent);
    echo "Substituição realizada com sucesso!\n";
} else {
    echo "Falha: Texto de busca não encontrado.\n";
}
