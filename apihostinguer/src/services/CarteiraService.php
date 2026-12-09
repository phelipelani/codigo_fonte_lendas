<?php
/**
 * Servico Central da Carteira Unica de LendaCoins (`bets_carteira` + `carteira_movimentacoes`)
 * Arquivo: src/services/CarteiraService.php
 *
 * Toda operacao monetaria em LendaCoins utiliza aritmetica inteira em centesimos (DECIMAL 10,2),
 * locks explicitos (`FOR UPDATE`) e chave de idempotencia unica.
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';

class CarteiraService
{
    private Database $db;

    public function __construct(?Database $db = null)
    {
        $this->db = $db ?? Database::getInstance();
    }

    /**
     * Converte valor numerico/string DECIMAL(10,2) para inteiro em centesimos sem perda por float.
     */
    public static function parseToCentesimos(int|float|string $valor): int
    {
        if (is_int($valor)) {
            return $valor * 100;
        }
        $str = trim((string)$valor);
        if ($str === '' || !preg_match('/^-?\d+(?:\.\d{1,2})?$/', $str)) {
            if (is_numeric($valor)) {
                return (int)round((float)$valor * 100);
            }
            throw new HttpError('Valor de LendaCoins invalido.', 400);
        }
        $negative = str_starts_with($str, '-');
        if ($negative) {
            $str = substr($str, 1);
        }
        $parts = explode('.', $str, 2);
        $intPart = (int)$parts[0];
        $decStr = isset($parts[1]) ? str_pad(substr($parts[1], 0, 2), 2, '0', STR_PAD_RIGHT) : '00';
        $cents = ($intPart * 100) + (int)$decStr;
        return $negative ? -$cents : $cents;
    }

    public static function formatCentesimos(int $centesimos): string
    {
        $sign = $centesimos < 0 ? '-' : '';
        $abs = abs($centesimos);
        return sprintf('%s%d.%02d', $sign, intdiv($abs, 100), $abs % 100);
    }

    public function garantirCarteira(int $usuarioId): void
    {
        $this->db->execute(
            'INSERT IGNORE INTO bets_carteira (usuario_id, saldo, lucro_prejuizo_total) VALUES (?, 0.00, 0.00)',
            [$usuarioId]
        );
    }

    public function obterCarteira(int $usuarioId): array
    {
        $row = $this->db->fetchOne(
            'SELECT usuario_id, saldo, lucro_prejuizo_total FROM bets_carteira WHERE usuario_id = ? LIMIT 1',
            [$usuarioId]
        );
        if (!$row) {
            return [
                'usuario_id'           => $usuarioId,
                'saldo'                => '0.00',
                'saldo_numero'         => 0.0,
                'lucro_prejuizo_total' => '0.00',
            ];
        }
        $saldoCents = self::parseToCentesimos($row['saldo'] ?? '0.00');
        $lpCents = self::parseToCentesimos($row['lucro_prejuizo_total'] ?? '0.00');
        return [
            'usuario_id'           => (int)$row['usuario_id'],
            'saldo'                => self::formatCentesimos($saldoCents),
            'saldo_numero'         => $saldoCents / 100,
            'lucro_prejuizo_total' => self::formatCentesimos($lpCents),
        ];
    }

    /**
     * Credita LendaCoins dentro de uma transacao MySQL aberta.
     */
    public function creditarDentroTransacao(
        int $usuarioId,
        int|float|string $valorLendaCoins,
        string $tipo,
        string $descricao,
        ?string $referenciaTipo = null,
        ?string $referenciaId = null,
        ?string $idempotencyKey = null,
        ?int $executadoPorUsuarioId = null,
        ?array $meta = null,
        int|float|string|null $deltaLucroPrejuizo = null
    ): array {
        $valorCents = self::parseToCentesimos($valorLendaCoins);
        if ($valorCents <= 0) {
            throw new HttpError('Valor de credito deve ser maior que zero.', 400);
        }

        if ($idempotencyKey !== null && $idempotencyKey !== '') {
            $existente = $this->db->fetchOne(
                'SELECT id, saldo_anterior, saldo_posterior FROM carteira_movimentacoes WHERE idempotency_key = ? LIMIT 1 FOR UPDATE',
                [$idempotencyKey]
            );
            if ($existente) {
                $saldoPost = (float)$existente['saldo_posterior'];
                return [
                    'ja_processado'   => true,
                    'movimentacao_id' => (int)$existente['id'],
                    'saldo_anterior'  => (string)$existente['saldo_anterior'],
                    'saldo_posterior' => (string)$existente['saldo_posterior'],
                    'saldo_numero'    => $saldoPost,
                ];
            }
        }

        $this->garantirCarteira($usuarioId);
        $carteira = $this->db->fetchOne(
            'SELECT usuario_id, saldo, lucro_prejuizo_total FROM bets_carteira WHERE usuario_id = ? LIMIT 1 FOR UPDATE',
            [$usuarioId]
        );
        if (!$carteira) {
            throw new HttpError('Carteira nao encontrada para o usuario.', 404);
        }

        $anteriorCents = self::parseToCentesimos($carteira['saldo'] ?? '0.00');
        $posteriorCents = $anteriorCents + $valorCents;

        $valorFmt = self::formatCentesimos($valorCents);
        $anteriorFmt = self::formatCentesimos($anteriorCents);
        $posteriorFmt = self::formatCentesimos($posteriorCents);

        if ($deltaLucroPrejuizo !== null) {
            $lpAtualCents = self::parseToCentesimos($carteira['lucro_prejuizo_total'] ?? '0.00');
            $lpDeltaCents = self::parseToCentesimos($deltaLucroPrejuizo);
            $lpNovoFmt = self::formatCentesimos($lpAtualCents + $lpDeltaCents);
            $this->db->execute(
                'UPDATE bets_carteira SET saldo = ?, lucro_prejuizo_total = ? WHERE usuario_id = ?',
                [$posteriorFmt, $lpNovoFmt, $usuarioId]
            );
        } else {
            $this->db->execute(
                'UPDATE bets_carteira SET saldo = ? WHERE usuario_id = ?',
                [$posteriorFmt, $usuarioId]
            );
        }

        $this->db->execute(
            'INSERT INTO carteira_movimentacoes
             (usuario_id, tipo, direcao, valor_lendacoins, saldo_anterior, saldo_posterior,
              referencia_tipo, referencia_id, idempotency_key, descricao, executado_por_usuario_id, meta_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $usuarioId,
                $tipo,
                'credito',
                $valorFmt,
                $anteriorFmt,
                $posteriorFmt,
                $referenciaTipo,
                $referenciaId,
                $idempotencyKey,
                mb_substr($descricao, 0, 255),
                $executadoPorUsuarioId,
                $meta !== null ? json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            ]
        );

        $movId = (int)$this->db->lastInsertId();
        return [
            'ja_processado'   => false,
            'movimentacao_id' => $movId,
            'saldo_anterior'  => $anteriorFmt,
            'saldo_posterior' => $posteriorFmt,
            'saldo_numero'    => $posteriorCents / 100,
        ];
    }

    /**
     * Debita LendaCoins dentro de uma transacao MySQL aberta.
     */
    public function debitarDentroTransacao(
        int $usuarioId,
        int|float|string $valorLendaCoins,
        string $tipo,
        string $descricao,
        ?string $referenciaTipo = null,
        ?string $referenciaId = null,
        ?string $idempotencyKey = null,
        ?int $executadoPorUsuarioId = null,
        ?array $meta = null,
        bool $permitirSaldoNegativo = false,
        int|float|string|null $deltaLucroPrejuizo = null
    ): array {
        $valorCents = self::parseToCentesimos($valorLendaCoins);
        if ($valorCents <= 0) {
            throw new HttpError('Valor de debito deve ser maior que zero.', 400);
        }

        if ($idempotencyKey !== null && $idempotencyKey !== '') {
            $existente = $this->db->fetchOne(
                'SELECT id, saldo_anterior, saldo_posterior FROM carteira_movimentacoes WHERE idempotency_key = ? LIMIT 1 FOR UPDATE',
                [$idempotencyKey]
            );
            if ($existente) {
                $saldoPost = (float)$existente['saldo_posterior'];
                return [
                    'ja_processado'   => true,
                    'movimentacao_id' => (int)$existente['id'],
                    'saldo_anterior'  => (string)$existente['saldo_anterior'],
                    'saldo_posterior' => (string)$existente['saldo_posterior'],
                    'saldo_numero'    => $saldoPost,
                ];
            }
        }

        if ($permitirSaldoNegativo) {
            $this->garantirCarteira($usuarioId);
        }

        $carteira = $this->db->fetchOne(
            'SELECT usuario_id, saldo, lucro_prejuizo_total FROM bets_carteira WHERE usuario_id = ? LIMIT 1 FOR UPDATE',
            [$usuarioId]
        );
        if (!$carteira) {
            throw new HttpError(
                'Saldo de Lendacoins insuficiente.',
                400
            );
        }

        $anteriorCents = self::parseToCentesimos($carteira['saldo'] ?? '0.00');
        if (!$permitirSaldoNegativo && $anteriorCents < $valorCents) {
            $precisa = self::formatCentesimos($valorCents);
            throw new HttpError(
                "Saldo de Lendacoins insuficiente. Você precisa de {$precisa} Lendacoins.",
                400
            );
        }

        $posteriorCents = $anteriorCents - $valorCents;
        $valorFmt = self::formatCentesimos($valorCents);
        $anteriorFmt = self::formatCentesimos($anteriorCents);
        $posteriorFmt = self::formatCentesimos($posteriorCents);

        if ($deltaLucroPrejuizo !== null) {
            $lpAtualCents = self::parseToCentesimos($carteira['lucro_prejuizo_total'] ?? '0.00');
            $lpDeltaCents = self::parseToCentesimos($deltaLucroPrejuizo);
            $lpNovoFmt = self::formatCentesimos($lpAtualCents + $lpDeltaCents);
            $this->db->execute(
                'UPDATE bets_carteira SET saldo = ?, lucro_prejuizo_total = ? WHERE usuario_id = ?',
                [$posteriorFmt, $lpNovoFmt, $usuarioId]
            );
        } else {
            $this->db->execute(
                'UPDATE bets_carteira SET saldo = ? WHERE usuario_id = ?',
                [$posteriorFmt, $usuarioId]
            );
        }

        $this->db->execute(
            'INSERT INTO carteira_movimentacoes
             (usuario_id, tipo, direcao, valor_lendacoins, saldo_anterior, saldo_posterior,
              referencia_tipo, referencia_id, idempotency_key, descricao, executado_por_usuario_id, meta_json)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
            [
                $usuarioId,
                $tipo,
                'debito',
                $valorFmt,
                $anteriorFmt,
                $posteriorFmt,
                $referenciaTipo,
                $referenciaId,
                $idempotencyKey,
                mb_substr($descricao, 0, 255),
                $executadoPorUsuarioId,
                $meta !== null ? json_encode($meta, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
            ]
        );

        $movId = (int)$this->db->lastInsertId();
        return [
            'ja_processado'   => false,
            'movimentacao_id' => $movId,
            'saldo_anterior'  => $anteriorFmt,
            'saldo_posterior' => $posteriorFmt,
            'saldo_numero'    => $posteriorCents / 100,
        ];
    }

    /**
     * Atualiza exclusivamente `lucro_prejuizo_total` dentro de transacao com FOR UPDATE
     * (ex.: liquidacao de aposta perdida cujo debito de saldo ocorreu no momento da aposta).
     */
    public function atualizarLucroPrejuizoDentroTransacao(
        int $usuarioId,
        int|float|string $deltaLucroPrejuizo
    ): array {
        $this->garantirCarteira($usuarioId);
        $carteira = $this->db->fetchOne(
            'SELECT usuario_id, saldo, lucro_prejuizo_total FROM bets_carteira WHERE usuario_id = ? LIMIT 1 FOR UPDATE',
            [$usuarioId]
        );
        if (!$carteira) {
            throw new HttpError('Carteira nao encontrada para o usuario.', 404);
        }

        $lpAtualCents = self::parseToCentesimos($carteira['lucro_prejuizo_total'] ?? '0.00');
        $lpDeltaCents = self::parseToCentesimos($deltaLucroPrejuizo);
        $lpNovoFmt = self::formatCentesimos($lpAtualCents + $lpDeltaCents);

        $this->db->execute(
            'UPDATE bets_carteira SET lucro_prejuizo_total = ? WHERE usuario_id = ?',
            [$lpNovoFmt, $usuarioId]
        );

        return [
            'usuario_id'           => $usuarioId,
            'lucro_prejuizo_total' => $lpNovoFmt,
        ];
    }

    public function listarExtrato(int $usuarioId, int $limit = 50, int $offset = 0, ?string $tipo = null): array
    {
        $limit = max(1, min(200, $limit));
        $offset = max(0, $offset);

        $where = 'm.usuario_id = ?';
        $params = [$usuarioId];
        if ($tipo !== null && $tipo !== '') {
            $where .= ' AND m.tipo = ?';
            $params[] = $tipo;
        }

        $rows = $this->db->fetchAll(
            "SELECT
                m.id,
                m.tipo,
                m.direcao,
                m.valor_lendacoins,
                m.saldo_anterior,
                m.saldo_posterior,
                m.referencia_tipo,
                m.referencia_id,
                m.descricao,
                m.criado_em,
                r.codigo_recarga,
                r.pacote_nome,
                r.quantidade_lendacoins AS recarga_qtd_lendacoins,
                r.valor_base_centavos AS recarga_valor_base_centavos,
                r.taxa_cliente_centavos AS recarga_taxa_cliente_centavos,
                r.total_centavos AS recarga_total_centavos,
                r.status AS recarga_status
             FROM carteira_movimentacoes m
             LEFT JOIN financeiro_recargas r
               ON m.referencia_tipo = 'recarga'
              AND r.movimentacao_id = m.id
             WHERE {$where}
             ORDER BY m.id DESC
             LIMIT {$limit} OFFSET {$offset}",
            $params
        );

        return array_map(static function ($r) {
            return [
                'id'               => (int)$r['id'],
                'tipo'             => $r['tipo'],
                'direcao'          => $r['direcao'],
                'valor_lendacoins' => (float)$r['valor_lendacoins'],
                'saldo_anterior'   => (float)$r['saldo_anterior'],
                'saldo_posterior'  => (float)$r['saldo_posterior'],
                'referencia_tipo'  => $r['referencia_tipo'],
                'referencia_id'    => $r['referencia_id'],
                'descricao'        => $r['descricao'],
                'criado_em'        => $r['criado_em'],
                'recarga'          => $r['codigo_recarga'] ? [
                    'codigo_recarga'        => $r['codigo_recarga'],
                    'pacote_nome'           => $r['pacote_nome'],
                    'quantidade_lendacoins' => (int)$r['recarga_qtd_lendacoins'],
                    'valor_base_centavos'   => (int)$r['recarga_valor_base_centavos'],
                    'taxa_cliente_centavos' => (int)$r['recarga_taxa_cliente_centavos'],
                    'total_centavos'        => (int)$r['recarga_total_centavos'],
                    'status'                => $r['recarga_status'],
                ] : null,
            ];
        }, $rows);
    }

    public function registrarAuditoriaAdmin(
        int $adminUsuarioId,
        string $acao,
        ?int $alvoUsuarioId = null,
        ?int $recargaId = null,
        ?array $detalhes = null,
        ?string $ipOrigem = null
    ): void {
        try {
            $this->db->execute(
                'INSERT INTO financeiro_auditoria_admin
                 (admin_usuario_id, acao, alvo_usuario_id, recarga_id, detalhes_json, ip_origem)
                 VALUES (?, ?, ?, ?, ?, ?)',
                [
                    $adminUsuarioId,
                    mb_substr($acao, 0, 80),
                    $alvoUsuarioId,
                    $recargaId,
                    $detalhes !== null ? json_encode($detalhes, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES) : null,
                    $ipOrigem,
                ]
            );
        } catch (Throwable $e) {
            error_log('[CarteiraService] Falha ao gravar auditoria: ' . $e->getMessage());
        }
    }
}
