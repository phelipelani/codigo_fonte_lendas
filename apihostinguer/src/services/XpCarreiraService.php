<?php
/**
 * Serviço Oficial de XP de Carreira, Curva de Níveis (Lv 1 a Lv 12+) e Recompensas
 * Arquivo: src/services/XpCarreiraService.php
 *
 * IMPORTANTE:
 * - Separa completamente o Nível de Carreira por XP (Lv 1..12+, usado para Brasões
 *   do Vestiário e recompensas) do atributo técnico `jogadores.nivel` (0..10, usado
 *   exclusivamente pelo admin para balanceamento de sorteio de times).
 * - Todas as recompensas financeiras em LendaCoins passam exclusivamente pelo
 *   CarteiraService dentro de transação MySQL com lock e chave de idempotência.
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/Pontos.php';
require_once __DIR__ . '/CarteiraService.php';

class XpCarreiraService
{
    private Database $db;

    /**
     * Pesos oficiais de XP por ação em partidas finalizadas e conquistas.
     * Calibrados para equilibrar atacantes, meias, defensores recuados e goleiros,
     * mantendo Lv 12 = 9.800 XP e o topo histórico atual no Lv 9.
     */
    public const PESOS_XP = [
        'partida'               => 13,
        'vitoria'               => 17, // Partida vencida = 30 XP base
        'empate'                => 7,  // Partida empatada = 20 XP base
        'derrota'               => 3,  // Partida perdida = 16 XP base
        'gol'                   => 8,
        'assistencia'           => 7,
        'clean_sheet_defensivo' => 10, // Goleiro ou linha recuado
        'clean_sheet_ofensivo'  => 3,  // Linha ofensivo
        'premio_rodada'         => 25, // Exclui Pé de Rato
        'premio_campeonato'     => 65, // Exclui Pé de Rato
        'titulo_copa'           => 160,
        'titulo_liga'           => 200,
    ];

    /**
     * XP acumulado mínimo exigido para cada nível oficial até o Lv 12 (Fogo & Gelo).
     * Acima do Lv 12, cada nível de prestígio exige +PASSO_XP_PRESTIGIO.
     */
    public const CURVA_NIVEIS = [
        1  => 0,
        2  => 120,
        3  => 320,
        4  => 650,
        5  => 1150,
        6  => 1850,
        7  => 2750,
        8  => 3900,
        9  => 5250,
        10 => 6700,
        11 => 8200,
        12 => 9800,
    ];

    public const PASSO_XP_PRESTIGIO = 1800;

    /**
     * Catálogo oficial de brasões desbloqueados por nível de carreira.
     */
    public const BRASOES_POR_NIVEL = [
        1  => ['id' => 'brasao_0',  'nome' => 'Brasão Raiz',         'raridade' => 'padrao'],
        2  => ['id' => 'brasao_1',  'nome' => 'Neon Cyber Stadium',  'raridade' => 'especial'],
        3  => ['id' => 'brasao_2',  'nome' => 'Olimpo dos Deuses',   'raridade' => 'especial'],
        4  => ['id' => 'brasao_3',  'nome' => 'Pôr do Sol Tropical', 'raridade' => 'especial'],
        5  => ['id' => 'brasao_4',  'nome' => 'Fúria Viking',        'raridade' => 'elite'],
        6  => ['id' => 'brasao_5',  'nome' => 'Esparta em Chamas',   'raridade' => 'elite'],
        7  => ['id' => 'brasao_6',  'nome' => 'Templo da Floresta',  'raridade' => 'elite'],
        8  => ['id' => 'brasao_7',  'nome' => 'Cosmos Infinito',     'raridade' => 'elite'],
        9  => ['id' => 'brasao_8',  'nome' => 'Grafite da Quebrada', 'raridade' => 'lendario'],
        10 => ['id' => 'brasao_9',  'nome' => 'Brasão Dourado',      'raridade' => 'lendario'],
        12 => ['id' => 'brasao_10', 'nome' => 'Fogo & Gelo',         'raridade' => 'lendario'],
    ];

    /**
     * Tabela oficial de recompensas por nível alcançado (LendaCoins da carteira oficial + Pacotinhos do Álbum).
     */
    private const RECOMPENSAS_FIXAS = [
        2  => ['lendacoins_centesimos' => 2500, 'pacotinhos' => 0],
        3  => ['lendacoins_centesimos' => 0,    'pacotinhos' => 1],
        4  => ['lendacoins_centesimos' => 2500, 'pacotinhos' => 0],
        5  => ['lendacoins_centesimos' => 0,    'pacotinhos' => 1],
        6  => ['lendacoins_centesimos' => 3500, 'pacotinhos' => 0],
        7  => ['lendacoins_centesimos' => 0,    'pacotinhos' => 1],
        8  => ['lendacoins_centesimos' => 4000, 'pacotinhos' => 0],
        9  => ['lendacoins_centesimos' => 0,    'pacotinhos' => 1],
        10 => ['lendacoins_centesimos' => 5000, 'pacotinhos' => 1],
        11 => ['lendacoins_centesimos' => 5000, 'pacotinhos' => 0],
        12 => ['lendacoins_centesimos' => 0,    'pacotinhos' => 2],
    ];

    public function __construct(?Database $db = null)
    {
        $this->db = $db ?? Database::getInstance();
    }

    /**
     * Retorna o XP mínimo necessário para determinado nível >= 1.
     */
    public static function xpMinimoParaNivel(int $nivel): int
    {
        if ($nivel <= 1) {
            return 0;
        }
        if (isset(self::CURVA_NIVEIS[$nivel])) {
            return self::CURVA_NIVEIS[$nivel];
        }
        return self::CURVA_NIVEIS[12] + (($nivel - 12) * self::PASSO_XP_PRESTIGIO);
    }

    /**
     * Determina o nível e o progresso percentual a partir do XP total acumulado.
     */
    public static function resolverNivelPorXp(int $xpTotal): array
    {
        $xp = max(0, $xpTotal);
        $nivel = 1;

        foreach (self::CURVA_NIVEIS as $nv => $minXp) {
            if ($xp >= $minXp) {
                $nivel = $nv;
            }
        }

        if ($xp >= self::CURVA_NIVEIS[12]) {
            $nivel = 12 + intdiv($xp - self::CURVA_NIVEIS[12], self::PASSO_XP_PRESTIGIO);
        }

        $xpInicioNivel = self::xpMinimoParaNivel($nivel);
        $xpProximoNivel = self::xpMinimoParaNivel($nivel + 1);
        $faixa = max(1, $xpProximoNivel - $xpInicioNivel);
        $xpNoNivel = max(0, $xp - $xpInicioNivel);
        $xpFaltante = max(0, $xpProximoNivel - $xp);
        $progressoPct = min(100.0, round(($xpNoNivel / $faixa) * 100, 1));

        return [
            'xp_total'               => $xp,
            'nivel'                  => $nivel,
            'proximo_nivel'          => $nivel + 1,
            'xp_nivel_atual_inicio'  => $xpInicioNivel,
            'xp_proximo_nivel'       => $xpProximoNivel,
            'xp_no_nivel'            => $xpNoNivel,
            'xp_faixa_nivel'         => $faixa,
            'xp_faltante'            => $xpFaltante,
            'progresso_percentual'   => $progressoPct,
        ];
    }

    /**
     * Retorna a recompensa oficial configurada para um nível específico (>= 2).
     */
    public static function obterRecompensaNivel(int $nivel): array
    {
        if ($nivel < 2) {
            return [
                'nivel'                 => $nivel,
                'lendacoins_centesimos' => 0,
                'lendacoins_fmt'        => '0.00',
                'lendacoins_numero'     => 0.0,
                'pacotinhos'            => 0,
                'brasao'                => self::BRASOES_POR_NIVEL[1],
            ];
        }

        if (isset(self::RECOMPENSAS_FIXAS[$nivel])) {
            $lcCents = self::RECOMPENSAS_FIXAS[$nivel]['lendacoins_centesimos'];
            $pacs = self::RECOMPENSAS_FIXAS[$nivel]['pacotinhos'];
        } else {
            // Níveis de prestígio (Lv 13+): 1 pacotinho fechado a cada novo nível
            $lcCents = 0;
            $pacs = 1;
        }

        $brasao = self::BRASOES_POR_NIVEL[$nivel] ?? null;

        return [
            'nivel'                 => $nivel,
            'lendacoins_centesimos' => $lcCents,
            'lendacoins_fmt'        => CarteiraService::formatCentesimos($lcCents),
            'lendacoins_numero'     => $lcCents / 100,
            'pacotinhos'            => $pacs,
            'brasao'                => $brasao,
        ];
    }

    /**
     * Calcula o XP completo a partir de contadores estatísticos puros (testável sem banco).
     */
    public static function calcularXpDeContadores(array $stats, bool $ehDefensivo): array
    {
        $jogos          = max(0, (int)($stats['jogos'] ?? 0));
        $vitorias       = max(0, (int)($stats['vitorias'] ?? 0));
        $empates        = max(0, (int)($stats['empates'] ?? 0));
        $derrotas       = max(0, (int)($stats['derrotas'] ?? 0));
        $gols           = max(0, (int)($stats['gols'] ?? 0));
        $assists        = max(0, (int)($stats['assists'] ?? 0));
        $cleanSheets    = max(0, (int)($stats['clean_sheets'] ?? 0));
        $premiosRodada  = max(0, (int)($stats['premios_rodada'] ?? 0));
        $premiosCamp    = max(0, (int)($stats['premios_campeonato'] ?? 0));
        $titulosCopa    = max(0, (int)($stats['titulos_copa'] ?? 0));
        $titulosLiga    = max(0, (int)($stats['titulos_liga'] ?? 0));

        $pesoCs = $ehDefensivo
            ? self::PESOS_XP['clean_sheet_defensivo']
            : self::PESOS_XP['clean_sheet_ofensivo'];

        $xpPartidas    = $jogos * self::PESOS_XP['partida'];
        $xpVitorias    = $vitorias * self::PESOS_XP['vitoria'];
        $xpEmpates     = $empates * self::PESOS_XP['empate'];
        $xpDerrotas    = $derrotas * self::PESOS_XP['derrota'];
        $xpGols        = $gols * self::PESOS_XP['gol'];
        $xpAssists     = $assists * self::PESOS_XP['assistencia'];
        $xpCleanSheets = $cleanSheets * $pesoCs;
        $xpPremiosRod  = $premiosRodada * self::PESOS_XP['premio_rodada'];
        $xpPremiosCamp = $premiosCamp * self::PESOS_XP['premio_campeonato'];
        $xpTitulosCopa = $titulosCopa * self::PESOS_XP['titulo_copa'];
        $xpTitulosLiga = $titulosLiga * self::PESOS_XP['titulo_liga'];

        $xpTotal = $xpPartidas
            + $xpVitorias
            + $xpEmpates
            + $xpDerrotas
            + $xpGols
            + $xpAssists
            + $xpCleanSheets
            + $xpPremiosRod
            + $xpPremiosCamp
            + $xpTitulosCopa
            + $xpTitulosLiga;

        $progresso = self::resolverNivelPorXp($xpTotal);
        $proximaRec = self::obterRecompensaNivel($progresso['proximo_nivel']);

        // Próximo brasão ainda bloqueado (ex.: quem está no Lv 10 vê o Fogo & Gelo do Lv 12)
        $proximoBrasao = null;
        foreach (self::BRASOES_POR_NIVEL as $nvReq => $infoBrasao) {
            if ($nvReq > $progresso['nivel']) {
                $proximoBrasao = array_merge($infoBrasao, [
                    'nivel_minimo' => $nvReq,
                    'xp_minimo'    => self::xpMinimoParaNivel($nvReq),
                    'xp_faltante'  => max(0, self::xpMinimoParaNivel($nvReq) - $xpTotal),
                ]);
                break;
            }
        }

        return array_merge($progresso, [
            'perfil_defensivo' => $ehDefensivo,
            'proxima_recompensa' => [
                'nivel'      => $proximaRec['nivel'],
                'lendacoins' => $proximaRec['lendacoins_numero'],
                'pacotinhos' => $proximaRec['pacotinhos'],
                'brasao'     => $proximaRec['brasao'],
            ],
            'proximo_brasao' => $proximoBrasao,
            'detalhamento' => [
                'partidas'           => ['quantidade' => $jogos,         'peso' => self::PESOS_XP['partida'],           'xp' => $xpPartidas],
                'vitorias'           => ['quantidade' => $vitorias,      'peso' => self::PESOS_XP['vitoria'],           'xp' => $xpVitorias],
                'empates'            => ['quantidade' => $empates,       'peso' => self::PESOS_XP['empate'],            'xp' => $xpEmpates],
                'derrotas'           => ['quantidade' => $derrotas,      'peso' => self::PESOS_XP['derrota'],           'xp' => $xpDerrotas],
                'gols'               => ['quantidade' => $gols,          'peso' => self::PESOS_XP['gol'],               'xp' => $xpGols],
                'assistencias'       => ['quantidade' => $assists,       'peso' => self::PESOS_XP['assistencia'],       'xp' => $xpAssists],
                'clean_sheets'       => ['quantidade' => $cleanSheets,   'peso' => $pesoCs,                             'xp' => $xpCleanSheets],
                'premios_rodada'     => ['quantidade' => $premiosRodada, 'peso' => self::PESOS_XP['premio_rodada'],     'xp' => $xpPremiosRod],
                'premios_campeonato' => ['quantidade' => $premiosCamp,   'peso' => self::PESOS_XP['premio_campeonato'], 'xp' => $xpPremiosCamp],
                'titulos_copa'       => ['quantidade' => $titulosCopa,   'peso' => self::PESOS_XP['titulo_copa'],       'xp' => $xpTitulosCopa],
                'titulos_liga'       => ['quantidade' => $titulosLiga,   'peso' => self::PESOS_XP['titulo_liga'],       'xp' => $xpTitulosLiga],
            ],
        ]);
    }

    /**
     * Calcula o XP real de carreira de um jogador consultando suas estatísticas oficiais no banco.
     */
    public function calcularXpJogador(int $jogadorId): array
    {
        $jogador = $this->db->fetchOne(
            'SELECT id, nome, posicao, joga_recuado FROM jogadores WHERE id = ? LIMIT 1',
            [$jogadorId]
        );
        if (!$jogador) {
            throw new HttpError('Jogador não encontrado para cálculo de XP.', 404);
        }

        $ehDefensivo = (mb_strtolower((string)($jogador['posicao'] ?? ''), 'UTF-8') === 'goleiro')
            || !empty($jogador['joga_recuado']);

        $stats = [
            'jogos'              => 0,
            'vitorias'           => 0,
            'empates'            => 0,
            'derrotas'           => 0,
            'gols'               => 0,
            'assists'            => 0,
            'clean_sheets'       => 0,
            'premios_rodada'     => 0,
            'premios_campeonato' => 0,
            'titulos_copa'       => 0,
            'titulos_liga'       => 0,
        ];

        try {
            $rowPartidas = $this->db->fetchOne("
                SELECT
                    COUNT(DISTINCT ep.partida_id) AS jogos,
                    COALESCE(SUM(ep.gols), 0) AS gols,
                    COALESCE(SUM(ep.assistencias), 0) AS assists,
                    COALESCE(SUM(ep.clean_sheet), 0) AS clean_sheets,
                    COALESCE(SUM(CASE WHEN (ep.time_id = cp.timeA_id AND cp.placar_timeA > cp.placar_timeB)
                                        OR (ep.time_id = cp.timeB_id AND cp.placar_timeB > cp.placar_timeA)
                                      THEN 1 ELSE 0 END), 0) AS vitorias,
                    COALESCE(SUM(CASE WHEN cp.placar_timeA = cp.placar_timeB THEN 1 ELSE 0 END), 0) AS empates,
                    COALESCE(SUM(CASE WHEN (ep.time_id = cp.timeA_id AND cp.placar_timeA < cp.placar_timeB)
                                        OR (ep.time_id = cp.timeB_id AND cp.placar_timeB < cp.placar_timeA)
                                      THEN 1 ELSE 0 END), 0) AS derrotas
                FROM campeonato_estatisticas_partida ep
                JOIN campeonato_partidas cp ON cp.id = ep.partida_id AND cp.status = 'finalizada'
                WHERE ep.jogador_id = ?
            ", [$jogadorId]);

            if ($rowPartidas) {
                $stats['jogos']        = (int)$rowPartidas['jogos'];
                $stats['gols']         = (int)$rowPartidas['gols'];
                $stats['assists']      = (int)$rowPartidas['assists'];
                $stats['clean_sheets'] = (int)$rowPartidas['clean_sheets'];
                $stats['vitorias']     = (int)$rowPartidas['vitorias'];
                $stats['empates']      = (int)$rowPartidas['empates'];
                $stats['derrotas']     = (int)$rowPartidas['derrotas'];
            }
        } catch (Throwable $ignore) {
            // Ambientes de teste mínimos sem tabelas de campeonato mantêm contadores em 0
        }

        try {
            $titulosRows = $this->db->fetchAll("
                SELECT c.formato
                FROM campeonato_vencedores cv
                JOIN campeonatos c ON c.id = cv.campeonato_id
                WHERE cv.jogador_id = ?
            ", [$jogadorId]);

            foreach ($titulosRows as $tr) {
                if (Pontos::isFormatoCopa((string)($tr['formato'] ?? ''))) {
                    $stats['titulos_copa']++;
                } else {
                    $stats['titulos_liga']++;
                }
            }
        } catch (Throwable $ignore) {
        }

        try {
            $prCamp = $this->db->fetchOne("
                SELECT COUNT(*) AS n
                FROM campeonato_premios
                WHERE jogador_id = ? AND tipo_premio NOT LIKE 'pe_de_rato%'
            ", [$jogadorId]);
            $stats['premios_campeonato'] = (int)($prCamp['n'] ?? 0);
        } catch (Throwable $ignore) {
        }

        try {
            $prRod = $this->db->fetchOne("
                SELECT COUNT(*) AS n
                FROM premios_rodada
                WHERE jogador_id = ? AND tipo_premio NOT LIKE 'pe_de_rato%'
            ", [$jogadorId]);
            $stats['premios_rodada'] = (int)($prRod['n'] ?? 0);
        } catch (Throwable $ignore) {
        }

        return self::calcularXpDeContadores($stats, $ehDefensivo);
    }

    /**
     * Verifica se a tabela `xp_recompensas_nivel` já existe no banco.
     */
    public function tabelaRecompensasExiste(): bool
    {
        try {
            $row = $this->db->fetchOne("SHOW TABLES LIKE 'xp_recompensas_nivel'");
            return !empty($row);
        } catch (Throwable $e) {
            return false;
        }
    }

    /**
     * Sincroniza recompensas de nível do usuário autenticado de forma atômica e idempotente,
     * retornando o status completo de XP e eventual modal de exibição única pendente.
     */
    public function sincronizarStatusUsuario(int $usuarioId): array
    {
        $jogador = $this->db->fetchOne(
            'SELECT id, nome, posicao, joga_recuado, foto_url, avatar_url FROM jogadores WHERE usuario_id = ? LIMIT 1',
            [$usuarioId]
        );

        if (!$jogador) {
            return [
                'vinculado'      => false,
                'jogador'        => null,
                'xp'             => null,
                'modal_pendente' => null,
            ];
        }

        $jogadorId = (int)$jogador['id'];
        $xpData = $this->calcularXpJogador($jogadorId);
        $nivelAtual = (int)$xpData['nivel'];

        if (!$this->tabelaRecompensasExiste()) {
            return [
                'vinculado'      => true,
                'jogador'        => [
                    'id'       => $jogadorId,
                    'nome'     => $jogador['nome'],
                    'foto_url' => $jogador['foto_url'] ?? $jogador['avatar_url'] ?? null,
                ],
                'xp'             => $xpData,
                'modal_pendente' => null,
            ];
        }

        // Leitura rápida sem lock: verifica se há algum nível 2..$nivelAtual ainda não registrado
        if ($nivelAtual >= 2) {
            $registradosRows = $this->db->fetchAll(
                'SELECT DISTINCT nivel FROM xp_recompensas_nivel WHERE usuario_id = ? OR jogador_id = ?',
                [$usuarioId, $jogadorId]
            );
            $registradosMap = [];
            foreach ($registradosRows as $r) {
                $registradosMap[(int)$r['nivel']] = true;
            }

            $haNivelFaltante = false;
            for ($n = 2; $n <= $nivelAtual; $n++) {
                if (!isset($registradosMap[$n])) {
                    $haNivelFaltante = true;
                    break;
                }
            }

            if ($haNivelFaltante) {
                $this->concederNiveisPendentesTransacional($usuarioId, $jogadorId, $xpData);
            }
        }

        $modalPendente = $this->montarModalPendente($usuarioId, $jogadorId, $jogador, $xpData);

        return [
            'vinculado'      => true,
            'jogador'        => [
                'id'       => $jogadorId,
                'nome'     => $jogador['nome'],
                'foto_url' => $jogador['foto_url'] ?? $jogador['avatar_url'] ?? null,
            ],
            'xp'             => $xpData,
            'modal_pendente' => $modalPendente,
        ];
    }

    /**
     * Concede em transação única todos os níveis pendentes (2..nivelAtual) ainda não resgatados
     * nem pela conta (`usuario_id`) nem pelo atleta (`jogador_id`).
     */
    private function concederNiveisPendentesTransacional(int $usuarioId, int $jogadorId, array $xpData): void
    {
        $pdo = $this->db->getConnection();
        $carteiraService = new CarteiraService($this->db);
        $nivelAtual = (int)$xpData['nivel'];
        $xpTotal = (int)$xpData['xp_total'];
        $totalJogos = (int)($xpData['detalhamento']['partidas']['quantidade'] ?? 0);

        $this->db->beginTransaction();
        try {
            // Serializa requisições simultâneas do mesmo usuário
            $this->db->fetchOne('SELECT id FROM usuarios WHERE id = ? LIMIT 1 FOR UPDATE', [$usuarioId]);
            $this->db->fetchOne('SELECT id FROM jogadores WHERE id = ? LIMIT 1 FOR UPDATE', [$jogadorId]);

            $existentes = $this->db->fetchAll(
                'SELECT nivel, usuario_id, jogador_id FROM xp_recompensas_nivel WHERE usuario_id = ? OR jogador_id = ? FOR UPDATE',
                [$usuarioId, $jogadorId]
            );

            $bloqueados = [];
            $jaTinhaHistoricoConta = false;
            foreach ($existentes as $ex) {
                $bloqueados[(int)$ex['nivel']] = true;
                if ((int)$ex['usuario_id'] === $usuarioId) {
                    $jaTinhaHistoricoConta = true;
                }
            }

            $niveisAConceder = [];
            for ($n = 2; $n <= $nivelAtual; $n++) {
                if (!isset($bloqueados[$n])) {
                    $niveisAConceder[] = $n;
                }
            }

            if (empty($niveisAConceder)) {
                $this->db->commit();
                return;
            }

            // Se é a primeira sincronização da conta e ela já possui múltiplos níveis ou histórico acumulado, marca como retroativo
            $origem = (!$jaTinhaHistoricoConta && (count($niveisAConceder) > 1 || $totalJogos >= 6))
                ? 'retroativo'
                : 'progressao';

            foreach ($niveisAConceder as $nv) {
                $rec = self::obterRecompensaNivel($nv);
                $movId = null;

                if ($rec['lendacoins_centesimos'] > 0) {
                    $desc = $origem === 'retroativo'
                        ? "Bônus retroativo de Carreira — Nível {$nv} alcançado ({$xpTotal} XP)"
                        : "Recompensa por atingir o Nível {$nv} de Carreira ({$xpTotal} XP)";

                    $cred = $carteiraService->creditarDentroTransacao(
                        $usuarioId,
                        $rec['lendacoins_fmt'],
                        'recompensa_nivel_xp',
                        $desc,
                        'xp_nivel',
                        (string)$nv,
                        "xp_nivel:u{$usuarioId}:j{$jogadorId}:n{$nv}",
                        $usuarioId,
                        [
                            'nivel'      => $nv,
                            'jogador_id' => $jogadorId,
                            'xp_total'   => $xpTotal,
                            'origem'     => $origem,
                        ]
                    );
                    $movId = (int)$cred['movimentacao_id'];
                }

                $pacotesIds = [];
                if ($rec['pacotinhos'] > 0) {
                    $motivoPacote = $origem === 'retroativo'
                        ? "Bônus Retroativo — Nível {$nv} de Carreira"
                        : "Recompensa Nível {$nv} de Carreira";

                    for ($i = 0; $i < $rec['pacotinhos']; $i++) {
                        $this->db->execute(
                            'INSERT INTO album_pacotes (usuario_id, tipo, motivo, status) VALUES (?, ?, ?, ?)',
                            [$usuarioId, 'nivel_xp', $motivoPacote, 'fechado']
                        );
                        $pacotesIds[] = (int)$this->db->lastInsertId();
                    }
                }

                $brasaoId = $rec['brasao']['id'] ?? null;

                $this->db->execute(
                    'INSERT INTO xp_recompensas_nivel
                     (usuario_id, jogador_id, nivel, xp_no_momento, origem,
                      lendacoins_concedidas, pacotinhos_concedidos, brasao_desbloqueado,
                      movimentacao_id, pacotes_ids_json, modal_visto_em)
                     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, NULL)',
                    [
                        $usuarioId,
                        $jogadorId,
                        $nv,
                        $xpTotal,
                        $origem,
                        $rec['lendacoins_fmt'],
                        $rec['pacotinhos'],
                        $brasaoId,
                        $movId,
                        !empty($pacotesIds) ? json_encode($pacotesIds) : null,
                    ]
                );
            }

            $this->db->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Monta o payload consolidado de recompensas ainda não exibidas no modal único pós-login.
     */
    private function montarModalPendente(int $usuarioId, int $jogadorId, array $jogador, array $xpData): ?array
    {
        $rows = $this->db->fetchAll(
            'SELECT id, nivel, origem, lendacoins_concedidas, pacotinhos_concedidos, brasao_desbloqueado, criado_em
             FROM xp_recompensas_nivel
             WHERE usuario_id = ? AND jogador_id = ? AND modal_visto_em IS NULL
             ORDER BY nivel ASC',
            [$usuarioId, $jogadorId]
        );

        if (empty($rows)) {
            return null;
        }

        $totalLcCents = 0;
        $totalPacotinhos = 0;
        $ehRetroativo = count($rows) > 1;
        $brasoesDesbloqueados = [];
        $niveisLista = [];
        $ids = [];

        foreach ($rows as $r) {
            $nv = (int)$r['nivel'];
            $lcCents = CarteiraService::parseToCentesimos($r['lendacoins_concedidas'] ?? '0.00');
            $pacs = (int)$r['pacotinhos_concedidos'];
            if (($r['origem'] ?? '') === 'retroativo') {
                $ehRetroativo = true;
            }

            $totalLcCents += $lcCents;
            $totalPacotinhos += $pacs;
            $ids[] = (int)$r['id'];

            $brasaoInfo = self::BRASOES_POR_NIVEL[$nv] ?? null;
            if ($brasaoInfo) {
                $brasoesDesbloqueados[] = [
                    'id'           => $brasaoInfo['id'],
                    'nome'         => $brasaoInfo['nome'],
                    'raridade'     => $brasaoInfo['raridade'],
                    'nivel_minimo' => $nv,
                ];
            }

            $niveisLista[] = [
                'id'         => (int)$r['id'],
                'nivel'      => $nv,
                'origem'     => $r['origem'],
                'lendacoins' => $lcCents / 100,
                'pacotinhos' => $pacs,
                'brasao'     => $brasaoInfo,
            ];
        }

        $primeiroNivel = (int)$rows[0]['nivel'];
        $ultimoNivel = (int)$rows[count($rows) - 1]['nivel'];

        return [
            'recompensa_ids'        => $ids,
            'eh_retroativo'         => $ehRetroativo,
            'jogador_id'            => $jogadorId,
            'jogador_nome'          => $jogador['nome'],
            'nivel_anterior'        => max(1, $primeiroNivel - 1),
            'nivel_alcancado'       => max((int)$xpData['nivel'], $ultimoNivel),
            'xp_total'              => (int)$xpData['xp_total'],
            'total_lendacoins'      => $totalLcCents / 100,
            'total_lendacoins_fmt'  => CarteiraService::formatCentesimos($totalLcCents),
            'total_pacotinhos'      => $totalPacotinhos,
            'brasoes_desbloqueados' => $brasoesDesbloqueados,
            'niveis_conquistados'   => $niveisLista,
            'detalhamento_xp'       => $xpData['detalhamento'],
        ];
    }

    /**
     * Marca definitivamente os registros pendentes do modal como visualizados (`modal_visto_em = NOW()`),
     * garantindo que o modal nunca reabra para os níveis já apresentados.
     */
    public function marcarModalVisto(int $usuarioId, ?int $ateNivel = null): array
    {
        if (!$this->tabelaRecompensasExiste()) {
            return ['marcados' => 0];
        }

        if ($ateNivel !== null && $ateNivel > 0) {
            $stmt = $this->db->execute(
                'UPDATE xp_recompensas_nivel
                 SET modal_visto_em = NOW()
                 WHERE usuario_id = ? AND modal_visto_em IS NULL AND nivel <= ?',
                [$usuarioId, $ateNivel]
            );
        } else {
            $stmt = $this->db->execute(
                'UPDATE xp_recompensas_nivel
                 SET modal_visto_em = NOW()
                 WHERE usuario_id = ? AND modal_visto_em IS NULL',
                [$usuarioId]
            );
        }

        $affected = is_int($stmt)
            ? $stmt
            : (is_object($stmt) && method_exists($stmt, 'rowCount') ? (int)$stmt->rowCount() : 0);

        return [
            'marcados' => $affected,
        ];
    }
}
