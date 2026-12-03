<?php
/**
 * Servico Central de Vinculacao Bidirecional de Jogadores
 * Arquivo: src/services/VinculacaoJogadorService.php
 *
 * Unifica todas as regras de integridade 1:1, transacoes MySQL, auditoria,
 * verificacao de posse de contatos, codigos individuais de auto-vinculacao,
 * solicitacoes do organizador (app e assistido com falha segura),
 * isolamento multi-tenant e ativacao por convite legado/Google.
 */

require_once __DIR__ . '/../../config/database.php';
require_once __DIR__ . '/../utils/HttpError.php';
require_once __DIR__ . '/../utils/JWT.php';
require_once __DIR__ . '/../utils/Cache.php';
require_once __DIR__ . '/../controllers/NotificacoesController.php';

class VinculacaoJogadorService
{
    private Database $db;

    /** Caches indexados por nome do schema atual (DATABASE()) */
    private static array $tenantColumnCache = [];
    private static array $grupoMembrosCache = [];
    private static array $usuariosNomeCache = [];
    private static array $contactVerifCache = [];

    private const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

    public function __construct(?Database $db = null)
    {
        $this->db = $db ?? Database::getInstance();
    }

    // =========================================================================
    // METODO CENTRAL ATOMICO DE VINCULACAO (REGRA UNICA 1:1 + TRANSACAO MYSQL)
    // =========================================================================

    public function vincularContaAoJogador(
        int $jogadorId,
        int $usuarioId,
        string $metodo,
        ?int $executadoPorUsuarioId = null,
        ?int $solicitacaoId = null,
        ?string $ipOrigem = null,
        array $opcoes = []
    ): array {
        $metodosPermitidos = [
            'auto_codigo',
            'organizador_aprovacao',
            'organizador_assistido',
            'convite_legado',
            'convite_google',
        ];
        if (!in_array($metodo, $metodosPermitidos, true)) {
            throw new HttpError('Metodo de vinculacao invalido.', 400);
        }

        $pdo = $this->db->getConnection();
        $startedTx = false;
        if (!$pdo->inTransaction()) {
            $this->db->beginTransaction();
            $startedTx = true;
        }

        try {
            // 1. Lock na linha do jogador alvo
            $tenantCol = $this->hasTenantColumn() ? ', grupo_id' : '';
            $jogador = $this->db->fetchOne(
                "SELECT id, nome, posicao, nivel, foto_url, avatar_url, usuario_id{$tenantCol}
                 FROM jogadores
                 WHERE id = ?
                 LIMIT 1
                 FOR UPDATE",
                [$jogadorId]
            );

            if (!$jogador) {
                throw new HttpError('Jogador nao encontrado.', 404);
            }

            if (!empty($jogador['usuario_id'])) {
                throw new HttpError('Este jogador ja esta vinculado a outra conta.', 409);
            }

            // 2. Lock na linha da conta alvo
            $nomeCol = $this->hasUsuariosNomeColumn() ? ', nome' : '';
            $verifCols = $this->hasContactVerificationColumns() ? ', email_verificado_em, whatsapp_verificado_em' : '';
            $usuario = $this->db->fetchOne(
                "SELECT id, username{$nomeCol}, email, whatsapp{$verifCols}, role, foto_url, ativo
                 FROM usuarios
                 WHERE id = ?
                 LIMIT 1
                 FOR UPDATE",
                [$usuarioId]
            );

            if (!$usuario) {
                throw new HttpError('Conta de usuario nao encontrada.', 404);
            }

            if (empty($usuario['ativo'])) {
                throw new HttpError('Conta de usuario inativa nao pode ser vinculada.', 403);
            }

            // 3. Garante que a conta ainda nao possui outro jogador vinculado
            $outroJogador = $this->db->fetchOne(
                'SELECT id, nome FROM jogadores WHERE usuario_id = ? LIMIT 1 FOR UPDATE',
                [$usuarioId]
            );

            if ($outroJogador) {
                throw new HttpError('Esta conta ja possui outro jogador vinculado.', 409);
            }

            // 4. Isolamento multi-tenant + auto-matricula SOMENTE na vinculacao efetiva
            $this->assertTenantIsolation($jogador, $usuarioId, $executadoPorUsuarioId, true);

            // 5. Atualiza somente usuario_id preservando id e historico do jogador
            $affected = $this->db->execute(
                'UPDATE jogadores SET usuario_id = ? WHERE id = ? AND usuario_id IS NULL',
                [$usuarioId, $jogadorId]
            );

            if ($affected !== 1) {
                throw new HttpError('Nao foi possivel concluir a vinculacao. Tente novamente.', 409);
            }

            // 6. Se vinculou por codigo individual, marca o codigo como usado e revoga os demais
            if (!empty($opcoes['codigo_id'])) {
                $this->db->execute(
                    'UPDATE jogador_codigos_vinculacao
                     SET usado_em = NOW(), usado_por_usuario_id = ?
                     WHERE id = ? AND jogador_id = ? AND usado_em IS NULL AND revogado_em IS NULL',
                    [$usuarioId, (int)$opcoes['codigo_id'], $jogadorId]
                );
            }
            $this->db->execute(
                'UPDATE jogador_codigos_vinculacao
                 SET revogado_em = NOW(), revogado_por = ?
                 WHERE jogador_id = ? AND usado_em IS NULL AND revogado_em IS NULL',
                [$executadoPorUsuarioId ?? $usuarioId, $jogadorId]
            );

            // 7. Marca eventual solicitacao aprovada e cancela outras pendentes do mesmo jogador ou conta
            if ($solicitacaoId) {
                $this->db->execute(
                    "UPDATE jogador_vinculacao_solicitacoes
                     SET status = 'aprovada',
                         autorizado_em = NOW(),
                         autorizado_ip = ?,
                         codigo_autorizacao_hash = NULL
                     WHERE id = ?",
                    [$ipOrigem, $solicitacaoId]
                );
            }

            $this->db->execute(
                "UPDATE jogador_vinculacao_solicitacoes
                 SET status = 'cancelada',
                     codigo_autorizacao_hash = NULL
                 WHERE status = 'pendente'
                   AND (jogador_id = ? OR usuario_id = ?)
                   AND (? IS NULL OR id <> ?)",
                [$jogadorId, $usuarioId, $solicitacaoId, $solicitacaoId]
            );

            // 8. Invalida convites pendentes antigos deste jogador (se nao vier de convite que ja marcou)
            if (!in_array($metodo, ['convite_legado', 'convite_google'], true)) {
                $this->db->execute(
                    'UPDATE convites SET usado = 1, usado_em = NOW() WHERE jogador_id = ? AND usado = 0',
                    [$jogadorId]
                );
            }

            // 9. Promocao para admin apenas se explicitamente autorizado (ex: convite admin)
            $roleFinal = $usuario['role'];
            if (!empty($opcoes['promover_admin']) && $roleFinal !== 'admin') {
                $this->db->execute('UPDATE usuarios SET role = ? WHERE id = ?', ['admin', $usuarioId]);
                $roleFinal = 'admin';
            }

            // 10. Auditoria da vinculacao
            $detalhesJson = json_encode(
                array_merge(
                    ['jogador_nome' => $jogador['nome'], 'usuario_username' => $usuario['username']],
                    $opcoes['detalhes'] ?? []
                ),
                JSON_UNESCAPED_UNICODE
            );
            $this->db->execute(
                'INSERT INTO vinculacao_auditoria
                 (jogador_id, usuario_id, metodo, executado_por_usuario_id, solicitacao_id, ip_origem, detalhes)
                 VALUES (?, ?, ?, ?, ?, ?, ?)',
                [$jogadorId, $usuarioId, $metodo, $executadoPorUsuarioId, $solicitacaoId, $ipOrigem, $detalhesJson]
            );

            // 11. Notificacao formal para o titular da conta
            if (empty($opcoes['skip_notif'])) {
                $titulo = 'Jogador vinculado a sua conta!';
                $msg = in_array($metodo, ['organizador_aprovacao', 'organizador_assistido'], true)
                    ? "Sua conta foi vinculada ao jogador {$jogador['nome']} pelo organizador."
                    : "Sua conta foi vinculada ao jogador {$jogador['nome']}. Acesse o Vestiario para ver seu historico completo.";

                $this->db->execute(
                    'INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, meta) VALUES (?, ?, ?, ?, ?)',
                    [
                        $usuarioId,
                        'vinculacao',
                        $titulo,
                        $msg,
                        json_encode(['jogador_id' => $jogadorId, 'metodo' => $metodo], JSON_UNESCAPED_UNICODE),
                    ]
                );
            }

            if ($startedTx) {
                $this->db->commit();
            }
        } catch (Throwable $e) {
            if ($startedTx && $pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }

        Cache::clear();

        $displayName = (!empty($usuario['nome']) ? $usuario['nome'] : $usuario['username']);
        $jwt = JWT::generate([
            'userId'    => (int)$usuario['id'],
            'username'  => $usuario['username'],
            'role'      => $roleFinal,
            'jogadorId' => (int)$jogador['id'],
        ], 86400);

        return [
            'token' => $jwt,
            'user'  => [
                'id'                 => (int)$usuario['id'],
                'name'               => $displayName,
                'nome'               => $usuario['nome'] ?? null,
                'username'           => $usuario['username'],
                'email'              => $usuario['email'] ?? null,
                'whatsapp'           => $usuario['whatsapp'] ?? null,
                'emailVerificado'    => !empty($usuario['email_verificado_em']),
                'whatsappVerificado' => !empty($usuario['whatsapp_verificado_em']),
                'role'               => $roleFinal,
                'fotoUrl'            => $usuario['foto_url'] ?? null,
                'jogadorId'          => (int)$jogador['id'],
            ],
            'jogador' => [
                'id'       => (int)$jogador['id'],
                'nome'     => $jogador['nome'],
                'posicao'  => $jogador['posicao'],
                'nivel'    => (int)$jogador['nivel'],
                'foto_url' => $jogador['foto_url'],
            ],
        ];
    }

    // =========================================================================
    // VERIFICACAO DE POSSE DE CONTATO (E-MAIL E WHATSAPP)
    // =========================================================================

    /**
     * Envia codigo temporario de 6 digitos para comprovar posse do e-mail ou WhatsApp
     * antes de liberar o canal no fluxo assistido. Envio ocorre FORA de transacao MySQL.
     */
    public function solicitarVerificacaoContato(
        int $usuarioId,
        string $canal,
        ?string $novoDestino = null,
        ?callable $deliveryHandler = null
    ): array {
        if (!in_array($canal, ['email', 'whatsapp'], true)) {
            throw new HttpError('Canal invalido. Use "email" ou "whatsapp".', 400);
        }

        if (!$this->hasContactVerificationColumns()) {
            throw new HttpError('Estrutura de verificacao de contatos nao aplicada no banco (Migration 011).', 503);
        }

        $nomeSelect = $this->hasUsuariosNomeColumn() ? ', nome' : '';
        $usuario = $this->db->fetchOne(
            "SELECT id, username{$nomeSelect}, email, whatsapp, email_verificado_em, whatsapp_verificado_em, ativo
             FROM usuarios
             WHERE id = ?
             LIMIT 1",
            [$usuarioId]
        );

        if (!$usuario || empty($usuario['ativo'])) {
            throw new HttpError('Conta nao encontrada ou inativa.', 404);
        }

        $destinoFinal = '';
        $destinoMascarado = '';
        if ($canal === 'email') {
            $rawEmail = $novoDestino !== null && trim($novoDestino) !== ''
                ? trim(strtolower($novoDestino))
                : trim(strtolower((string)($usuario['email'] ?? '')));

            if (empty($rawEmail) || !filter_var($rawEmail, FILTER_VALIDATE_EMAIL)) {
                throw new HttpError('Informe um e-mail valido para verificar.', 400);
            }

            $outro = $this->db->fetchOne(
                'SELECT id FROM usuarios WHERE LOWER(email) = LOWER(?) AND id <> ? LIMIT 1',
                [$rawEmail, $usuarioId]
            );
            if ($outro) {
                throw new HttpError('Este e-mail ja esta em uso por outra conta.', 409);
            }

            $destinoFinal = $rawEmail;
            $destinoMascarado = $this->maskEmail($rawEmail);
        } else {
            $rawDigits = preg_replace(
                '/\D+/',
                '',
                $novoDestino !== null && trim($novoDestino) !== ''
                    ? $novoDestino
                    : (string)($usuario['whatsapp'] ?? '')
            );

            if (strlen($rawDigits) < 10) {
                throw new HttpError('Informe um WhatsApp com DDD valido para verificar.', 400);
            }

            $destinoFinal = $rawDigits;
            $destinoMascarado = $this->maskPhone($rawDigits);
        }

        $otpPlain = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
        $otpHash = password_hash($otpPlain, PASSWORD_BCRYPT, ['cost' => 11]);
        $expiraEm = date('Y-m-d H:i:s', strtotime('+15 minutes'));
        $displayName = !empty($usuario['nome']) ? $usuario['nome'] : $usuario['username'];

        // Envio externo FORA de transacao MySQL
        $envio = $this->executeOtpDelivery(
            $deliveryHandler,
            $canal,
            $destinoFinal,
            $displayName,
            $otpPlain,
            'Confirmacao de contato — FutLendas',
            "⚽ *FutLendas — Verificacao de Contato*\n\n"
            . "Ola, {$displayName}!\n"
            . "Seu codigo para confirmar seu WhatsApp no FutLendas e:\n*{$otpPlain}*\n\n"
            . "Valido por 15 minutos.",
            "<div style='font-family:Arial,sans-serif;background:#090d16;color:#fff;padding:24px;border-radius:12px;'>"
            . "<h2 style='color:#FF087F;margin-top:0;'>FutLendas — Verificacao de E-mail</h2>"
            . "<p>Ola, <strong>" . htmlspecialchars($displayName) . "</strong>.</p>"
            . "<p>Use o codigo abaixo para confirmar a posse do seu e-mail:</p>"
            . "<p style='font-size:28px;font-weight:900;letter-spacing:6px;color:#06b6d4;margin:20px 0;'>{$otpPlain}</p>"
            . "<p style='color:#94a3b8;font-size:12px;'>Expira em 15 minutos.</p></div>"
        );

        if (empty($envio['enviado'])) {
            error_log('[VerificacaoContato] Falha envio canal=' . $canal . ' usuario=' . $usuarioId . ': ' . ($envio['erro'] ?? 'desconhecida'));
            throw new HttpError(
                'Nao foi possivel enviar o codigo de verificacao no momento. Tente novamente em instantes.',
                502
            );
        }

        // So grava codigo pendente se a entrega teve sucesso
        $this->db->beginTransaction();
        try {
            $this->db->execute(
                'UPDATE usuario_verificacao_contatos
                 SET expira_em = NOW()
                 WHERE usuario_id = ? AND canal = ? AND verificado_em IS NULL AND expira_em > NOW()',
                [$usuarioId, $canal]
            );

            $this->db->execute(
                'INSERT INTO usuario_verificacao_contatos
                 (usuario_id, canal, destino, codigo_hash, tentativas_falhas, expira_em)
                 VALUES (?, ?, ?, ?, 0, ?)',
                [$usuarioId, $canal, $destinoFinal, $otpHash, $expiraEm]
            );
            $this->db->commit();
        } catch (Throwable $e) {
            if ($this->db->getConnection()->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }

        return [
            'message'           => 'Codigo de verificacao enviado com sucesso!',
            'canal'             => $canal,
            'destino_mascarado' => $destinoMascarado,
            'expira_em'         => $expiraEm,
        ];
    }

    public function confirmarVerificacaoContato(int $usuarioId, string $canal, string $codigo): array
    {
        if (!in_array($canal, ['email', 'whatsapp'], true)) {
            throw new HttpError('Canal invalido.', 400);
        }

        $otp = preg_replace('/\D+/', '', trim($codigo));
        if (strlen($otp) !== 6) {
            throw new HttpError('Informe o codigo numerico de 6 digitos.', 400);
        }

        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();
        try {
            $row = $this->db->fetchOne(
                'SELECT * FROM usuario_verificacao_contatos
                 WHERE usuario_id = ? AND canal = ? AND verificado_em IS NULL
                 ORDER BY id DESC
                 LIMIT 1
                 FOR UPDATE',
                [$usuarioId, $canal]
            );

            if (!$row) {
                throw new HttpError('Nenhuma verificacao pendente encontrada. Solicite um novo codigo.', 404);
            }

            if (strtotime($row['expira_em']) <= time()) {
                throw new HttpError('Codigo de verificacao expirado. Solicite um novo codigo.', 410);
            }

            if ((int)$row['tentativas_falhas'] >= 5) {
                $this->db->execute('UPDATE usuario_verificacao_contatos SET expira_em = NOW() WHERE id = ?', [(int)$row['id']]);
                $this->db->commit();
                throw new HttpError('Limite de tentativas excedido. Solicite um novo codigo.', 429);
            }

            if (!password_verify($otp, $row['codigo_hash'])) {
                $novas = (int)$row['tentativas_falhas'] + 1;
                if ($novas >= 5) {
                    $this->db->execute(
                        'UPDATE usuario_verificacao_contatos SET tentativas_falhas = ?, expira_em = NOW() WHERE id = ?',
                        [$novas, (int)$row['id']]
                    );
                } else {
                    $this->db->execute(
                        'UPDATE usuario_verificacao_contatos SET tentativas_falhas = ? WHERE id = ?',
                        [$novas, (int)$row['id']]
                    );
                }
                $this->db->commit();
                throw new HttpError('Codigo de verificacao invalido.', 400);
            }

            if ($canal === 'email') {
                $outro = $this->db->fetchOne(
                    'SELECT id FROM usuarios WHERE LOWER(email) = LOWER(?) AND id <> ? LIMIT 1',
                    [$row['destino'], $usuarioId]
                );
                if ($outro) {
                    throw new HttpError('Este e-mail ja foi vinculado a outra conta.', 409);
                }
                $this->db->execute(
                    'UPDATE usuarios SET email = ?, email_verificado_em = NOW() WHERE id = ?',
                    [$row['destino'], $usuarioId]
                );
            } else {
                $this->db->execute(
                    'UPDATE usuarios SET whatsapp = ?, whatsapp_verificado_em = NOW() WHERE id = ?',
                    [$row['destino'], $usuarioId]
                );
            }

            $this->db->execute(
                'UPDATE usuario_verificacao_contatos SET verificado_em = NOW() WHERE id = ?',
                [(int)$row['id']]
            );

            $uAtual = $this->db->fetchOne(
                'SELECT email, whatsapp, email_verificado_em, whatsapp_verificado_em FROM usuarios WHERE id = ? LIMIT 1',
                [$usuarioId]
            );

            $this->db->commit();

            return [
                'message'            => $canal === 'email' ? 'E-mail verificado com sucesso!' : 'WhatsApp verificado com sucesso!',
                'canal'              => $canal,
                'email'              => $uAtual['email'] ?? null,
                'whatsapp'           => $uAtual['whatsapp'] ?? null,
                'emailVerificado'    => !empty($uAtual['email_verificado_em']),
                'whatsappVerificado' => !empty($uAtual['whatsapp_verificado_em']),
            ];
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    // =========================================================================
    // ETAPA 3 — AUTO-VINCULACAO POR ID PUBLICO + CODIGO SECRETO INDIVIDUAL
    // =========================================================================

    public function gerarCodigoVinculacao(int $jogadorId, int $adminId, int $validadeHoras = 72): array
    {
        $tenantCol = $this->hasTenantColumn() ? ', grupo_id' : '';
        $jogador = $this->db->fetchOne(
            "SELECT id, nome, usuario_id{$tenantCol} FROM jogadores WHERE id = ? LIMIT 1",
            [$jogadorId]
        );
        if (!$jogador) {
            throw new HttpError('Jogador nao encontrado.', 404);
        }
        if (!empty($jogador['usuario_id'])) {
            throw new HttpError('Este jogador ja possui uma conta vinculada.', 409);
        }

        $this->assertAdminCanAccessJogador($jogador, $adminId);

        $rawCode = $this->generateRandomLinkingCode(12);
        $formattedCode = substr($rawCode, 0, 4) . '-' . substr($rawCode, 4, 4) . '-' . substr($rawCode, 8, 4);
        $dica = substr($rawCode, -4);
        $hash = password_hash($rawCode, PASSWORD_BCRYPT, ['cost' => 11]);
        $expiraEm = date('Y-m-d H:i:s', strtotime("+{$validadeHoras} hours"));

        $this->db->beginTransaction();
        try {
            $this->db->execute(
                'UPDATE jogador_codigos_vinculacao
                 SET revogado_em = NOW(), revogado_por = ?
                 WHERE jogador_id = ? AND usado_em IS NULL AND revogado_em IS NULL',
                [$adminId, $jogadorId]
            );

            $this->db->execute(
                'INSERT INTO jogador_codigos_vinculacao
                 (jogador_id, codigo_hash, codigo_dica, criado_por, expira_em)
                 VALUES (?, ?, ?, ?, ?)',
                [$jogadorId, $hash, $dica, $adminId, $expiraEm]
            );
            $codigoId = (int)$this->db->lastInsertId();
            $this->db->commit();
        } catch (Throwable $e) {
            $this->db->rollBack();
            throw $e;
        }

        return [
            'id'           => $codigoId,
            'jogador_id'   => (int)$jogador['id'],
            'jogador_nome' => $jogador['nome'],
            'codigo'       => $formattedCode,
            'dica'         => $dica,
            'expira_em'    => $expiraEm,
        ];
    }

    public function revogarCodigoVinculacao(int $jogadorId, int $adminId): void
    {
        $tenantCol = $this->hasTenantColumn() ? ', grupo_id' : '';
        $jogador = $this->db->fetchOne(
            "SELECT id{$tenantCol} FROM jogadores WHERE id = ? LIMIT 1",
            [$jogadorId]
        );
        if (!$jogador) {
            throw new HttpError('Jogador nao encontrado.', 404);
        }
        $this->assertAdminCanAccessJogador($jogador, $adminId);

        $this->db->execute(
            'UPDATE jogador_codigos_vinculacao
             SET revogado_em = NOW(), revogado_por = ?
             WHERE jogador_id = ? AND usado_em IS NULL AND revogado_em IS NULL',
            [$adminId, $jogadorId]
        );
    }

    /**
     * Consulta/preview de auto-vinculacao: estritamente somente-leitura (nao cria grupo_membros).
     */
    public function consultarAutoVinculacao(int $usuarioId, int $jogadorId, string $codigo): array
    {
        $normCode = $this->normalizeCode($codigo);
        if ($jogadorId <= 0 || strlen($normCode) < 6) {
            throw new HttpError('Informe um ID do jogador e codigo de vinculacao validos.', 400);
        }

        $contaJaVinculada = $this->db->fetchOne(
            'SELECT id, nome FROM jogadores WHERE usuario_id = ? LIMIT 1',
            [$usuarioId]
        );
        if ($contaJaVinculada) {
            throw new HttpError('Sua conta ja possui um jogador vinculado (' . $contaJaVinculada['nome'] . ').', 409);
        }

        $tenantCol = $this->hasTenantColumn() ? ', j.grupo_id' : '';
        $jogador = $this->db->fetchOne(
            "SELECT j.id, j.nome, j.posicao, j.nivel, j.foto_url, j.usuario_id{$tenantCol}
             FROM jogadores j
             WHERE j.id = ?
             LIMIT 1",
            [$jogadorId]
        );

        if (!$jogador) {
            throw new HttpError('ID do jogador ou codigo de vinculacao invalido ou expirado.', 400);
        }

        $codigoValido = $this->findMatchingActiveCode($jogadorId, $normCode);
        if (!$codigoValido) {
            throw new HttpError('ID do jogador ou codigo de vinculacao invalido ou expirado.', 400);
        }

        if (!empty($jogador['usuario_id'])) {
            throw new HttpError('Este jogador ja foi vinculado a outra conta.', 409);
        }

        // Somente validacao read-only (autoEnrollUser = false)
        $this->assertTenantIsolation($jogador, $usuarioId, null, false);

        return [
            'valido'  => true,
            'jogador' => [
                'id'       => (int)$jogador['id'],
                'nome'     => $jogador['nome'],
                'posicao'  => $jogador['posicao'],
                'nivel'    => (int)$jogador['nivel'],
                'foto_url' => $jogador['foto_url'],
            ],
            'expira_em' => $codigoValido['expira_em'],
        ];
    }

    public function confirmarAutoVinculacao(int $usuarioId, int $jogadorId, string $codigo, ?string $ipOrigem = null): array
    {
        $normCode = $this->normalizeCode($codigo);
        if ($jogadorId <= 0 || strlen($normCode) < 6) {
            throw new HttpError('Informe um ID do jogador e codigo de vinculacao validos.', 400);
        }

        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();
        try {
            $codigos = $this->db->fetchAll(
                'SELECT id, codigo_hash, expira_em
                 FROM jogador_codigos_vinculacao
                 WHERE jogador_id = ?
                   AND usado_em IS NULL
                   AND revogado_em IS NULL
                   AND expira_em > NOW()
                 ORDER BY id DESC
                 FOR UPDATE',
                [$jogadorId]
            );

            $codigoMatch = null;
            foreach ($codigos as $c) {
                if (password_verify($normCode, $c['codigo_hash'])) {
                    $codigoMatch = $c;
                    break;
                }
            }

            if (!$codigoMatch) {
                throw new HttpError('ID do jogador ou codigo de vinculacao invalido ou expirado.', 400);
            }

            $res = $this->vincularContaAoJogador(
                $jogadorId,
                $usuarioId,
                'auto_codigo',
                $usuarioId,
                null,
                $ipOrigem,
                ['codigo_id' => (int)$codigoMatch['id']]
            );

            $this->db->commit();
            return $res;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    // =========================================================================
    // ETAPA 4 — VINCULACAO PELO ORGANIZADOR (PADRAO IN-APP + FLUXO ASSISTIDO)
    // =========================================================================

    public function buscarContasParaVinculacao(string $termo, int $adminId): array
    {
        $termo = trim($termo);
        if (strlen($termo) < 2) {
            return [];
        }

        $like = '%' . $termo . '%';
        $hasNome = $this->hasUsuariosNomeColumn();
        $hasVerif = $this->hasContactVerificationColumns();

        $nomeSelect = $hasNome ? 'u.nome,' : 'NULL AS nome,';
        $verifSelect = $hasVerif
            ? 'u.email_verificado_em, u.whatsapp_verificado_em,'
            : 'NULL AS email_verificado_em, NULL AS whatsapp_verificado_em,';
        $nomeWhere = $hasNome ? "OR LOWER(COALESCE(u.nome, '')) LIKE LOWER(?)" : '';

        $params = [$like, $like];
        if ($hasNome) {
            $params[] = $like;
        }

        // Isolamento multi-tenant na busca de contas: oculta contas exclusivas de outra organizacao
        $tenantFilterSql = '';
        if ($this->hasTenantColumn() && $this->hasGrupoMembrosTable()) {
            $adminGruposRows = $this->db->fetchAll(
                "SELECT grupo_id FROM grupo_membros
                 WHERE usuario_id = ? AND ativo = 1 AND papel IN ('super_admin', 'admin')",
                [$adminId]
            );
            if (empty($adminGruposRows)) {
                return [];
            }
            $adminGrupoIds = array_map(fn($r) => (int)$r['grupo_id'], $adminGruposRows);
            $placeholders = implode(',', array_fill(0, count($adminGrupoIds), '?'));
            $tenantFilterSql = "
               AND (
                 EXISTS (
                   SELECT 1 FROM grupo_membros gm
                   WHERE gm.usuario_id = u.id AND gm.ativo = 1 AND gm.grupo_id IN ({$placeholders})
                 )
                 OR NOT EXISTS (
                   SELECT 1 FROM grupo_membros gm_any
                   WHERE gm_any.usuario_id = u.id AND gm_any.ativo = 1
                 )
               )";
            $params = array_merge($params, $adminGrupoIds);
        }

        $rows = $this->db->fetchAll(
            "SELECT
                u.id,
                u.username,
                {$nomeSelect}
                u.email,
                u.whatsapp,
                {$verifSelect}
                u.foto_url,
                u.role,
                u.ativo,
                j.id AS jogador_vinculado_id,
                j.nome AS jogador_vinculado_nome
             FROM usuarios u
             LEFT JOIN jogadores j ON j.usuario_id = u.id
             WHERE u.ativo = 1
               AND (
                 LOWER(u.username) LIKE LOWER(?)
                 OR LOWER(COALESCE(u.email, '')) LIKE LOWER(?)
                 {$nomeWhere}
               )
               {$tenantFilterSql}
             ORDER BY (j.id IS NULL) DESC, u.id DESC
             LIMIT 15",
            $params
        );

        return array_map(function ($u) {
            $hasEmail = !empty($u['email']) && (bool)filter_var($u['email'], FILTER_VALIDATE_EMAIL);
            $digits = preg_replace('/\D+/', '', (string)($u['whatsapp'] ?? ''));
            $hasWhatsapp = strlen($digits) >= 10;

            $emailVerificado = $hasEmail && !empty($u['email_verificado_em']);
            $whatsappVerificado = $hasWhatsapp && !empty($u['whatsapp_verificado_em']);

            return [
                'id'                       => (int)$u['id'],
                'username'                 => $u['username'],
                'nome'                     => !empty($u['nome']) ? $u['nome'] : $u['username'],
                'email_mascarado'          => $hasEmail ? $this->maskEmail($u['email']) : null,
                'whatsapp_mascarado'       => $hasWhatsapp ? $this->maskPhone($digits) : null,
                'foto_url'                 => $u['foto_url'] ?? null,
                'possui_jogador_vinculado' => !empty($u['jogador_vinculado_id']),
                'jogador_vinculado_nome'   => $u['jogador_vinculado_nome'] ?? null,
                'tem_email'                => $hasEmail,
                'tem_whatsapp'             => $hasWhatsapp,
                'tem_email_verificado'     => $emailVerificado,
                'tem_whatsapp_verificado'  => $whatsappVerificado,
                'canais_assistidos'        => array_values(array_filter([
                    $emailVerificado ? 'email' : null,
                    $whatsappVerificado ? 'whatsapp' : null,
                ])),
            ];
        }, $rows);
    }

    /**
     * Inicia vinculacao pelo organizador:
     * - modo = 'in_app': envia notificacao in-app para o titular autorizar ou recusar.
     * - modo = 'codigo_assistido': envia OTP apenas para contato COMPROVADAMENTE VERIFICADO,
     *   executando o envio externo FORA de transacao MySQL. Se o envio falhar, nao cria
     *   solicitacao pendente nem notificacao falsa; grava apenas 'falha_envio' e retorna erro 502.
     */
    public function solicitarVinculacaoPeloOrganizador(
        int $jogadorId,
        int $usuarioId,
        int $adminId,
        string $modoAutorizacao = 'in_app',
        string $canalEnvio = 'app',
        ?callable $otpDeliveryHandler = null
    ): array {
        if (!in_array($modoAutorizacao, ['in_app', 'codigo_assistido'], true)) {
            throw new HttpError('Modo de autorizacao invalido.', 400);
        }

        // 1. Pre-validacoes somente-leitura (fora de transacao)
        $tenantCol = $this->hasTenantColumn() ? ', grupo_id' : '';
        $jogador = $this->db->fetchOne(
            "SELECT id, nome, posicao, foto_url, usuario_id{$tenantCol} FROM jogadores WHERE id = ? LIMIT 1",
            [$jogadorId]
        );
        if (!$jogador) {
            throw new HttpError('Jogador nao encontrado.', 404);
        }
        if (!empty($jogador['usuario_id'])) {
            throw new HttpError('Este jogador ja esta vinculado a outra conta.', 409);
        }

        $this->assertAdminCanAccessJogador($jogador, $adminId);

        $nomeSelect = $this->hasUsuariosNomeColumn() ? ', nome' : '';
        $verifCols = $this->hasContactVerificationColumns() ? ', email_verificado_em, whatsapp_verificado_em' : '';
        $usuario = $this->db->fetchOne(
            "SELECT id, username{$nomeSelect}, email, whatsapp{$verifCols}, ativo FROM usuarios WHERE id = ? LIMIT 1",
            [$usuarioId]
        );
        if (!$usuario || empty($usuario['ativo'])) {
            throw new HttpError('Conta de usuario nao encontrada ou inativa.', 404);
        }

        $contaVinculada = $this->db->fetchOne(
            'SELECT id, nome FROM jogadores WHERE usuario_id = ? LIMIT 1',
            [$usuarioId]
        );
        if ($contaVinculada) {
            throw new HttpError('Esta conta ja possui outro jogador vinculado.', 409);
        }

        // Validacao read-only (autoEnrollUser = false)
        $this->assertTenantIsolation($jogador, $usuarioId, $adminId, false);

        $displayName = !empty($usuario['nome']) ? $usuario['nome'] : $usuario['username'];
        $destinoMascarado = null;
        $destinoReal = null;
        $otpPlain = null;
        $otpHash = null;
        $expiraEm = date('Y-m-d H:i:s', strtotime('+72 hours'));
        $entregaInfo = ['enviado' => true, 'canal' => 'app'];

        if ($modoAutorizacao === 'codigo_assistido') {
            if (!in_array($canalEnvio, ['email', 'whatsapp'], true)) {
                throw new HttpError('Selecione um canal valido (email ou whatsapp) para o fluxo assistido.', 400);
            }

            if ($canalEnvio === 'email') {
                if (empty($usuario['email']) || !filter_var($usuario['email'], FILTER_VALIDATE_EMAIL)) {
                    throw new HttpError('Esta conta nao possui um e-mail valido cadastrado.', 400);
                }
                if (empty($usuario['email_verificado_em'])) {
                    throw new HttpError(
                        'O e-mail desta conta ainda nao foi verificado pelo titular. Solicite a verificacao ou use a autorizacao pelo app.',
                        400
                    );
                }
                $destinoReal = $usuario['email'];
                $destinoMascarado = $this->maskEmail($usuario['email']);
            } else {
                $digits = preg_replace('/\D+/', '', (string)($usuario['whatsapp'] ?? ''));
                if (strlen($digits) < 10) {
                    throw new HttpError('Esta conta nao possui um WhatsApp valido cadastrado.', 400);
                }
                if (empty($usuario['whatsapp_verificado_em'])) {
                    throw new HttpError(
                        'O WhatsApp desta conta ainda nao foi verificado pelo titular. Solicite a verificacao ou use a autorizacao pelo app.',
                        400
                    );
                }
                $destinoReal = $digits;
                $destinoMascarado = $this->maskPhone($digits);
            }

            $otpPlain = str_pad((string)random_int(0, 999999), 6, '0', STR_PAD_LEFT);
            $otpHash = password_hash($otpPlain, PASSWORD_BCRYPT, ['cost' => 11]);
            $expiraEm = date('Y-m-d H:i:s', strtotime('+15 minutes'));

            // 2. Comunicacao externa com Evolution API / SMTP FORA de transacao MySQL
            $entregaInfo = $this->executeOtpDelivery(
                $otpDeliveryHandler,
                $canalEnvio,
                $destinoReal,
                $displayName,
                $otpPlain,
                'Codigo de Autorizacao de Vinculacao — FutLendas',
                "⚽ *FutLendas — Autorizacao de Vinculacao*\n\n"
                . "Ola, {$displayName}!\n"
                . "O organizador solicitou vincular sua conta ao jogador *{$jogador['nome']}*.\n\n"
                . "Informe este codigo temporario ao organizador apenas se voce autorizar:\n"
                . "*{$otpPlain}*\n\n"
                . "Valido por 15 minutos.",
                "<div style='font-family:Arial,sans-serif;background:#090d16;color:#fff;padding:24px;border-radius:12px;'>"
                . "<h2 style='color:#FF087F;margin-top:0;'>FutLendas — Autorizacao de Vinculacao</h2>"
                . "<p>Ola, <strong>" . htmlspecialchars($displayName) . "</strong>.</p>"
                . "<p>O organizador solicitou vincular sua conta ao cadastro do jogador <strong>" . htmlspecialchars($jogador['nome']) . "</strong>.</p>"
                . "<p style='font-size:28px;font-weight:900;letter-spacing:6px;color:#06b6d4;margin:20px 0;'>{$otpPlain}</p>"
                . "<p style='color:#94a3b8;font-size:12px;'>Informe este codigo ao organizador apenas se voce autorizar esta vinculacao. Expira em 15 minutos.</p>"
                . "</div>"
            );

            // Se a entrega falhar: registra 'falha_envio', NAO cria pendente e NAO envia notificacao falsa
            if (empty($entregaInfo['enviado'])) {
                $erroMsg = (string)($entregaInfo['erro'] ?? 'Falha ao enviar o codigo pelo canal escolhido.');
                error_log("[VinculacaoAssistida] Falha entrega canal={$canalEnvio} usuario={$usuarioId} jogador={$jogadorId}: {$erroMsg}");

                $this->db->execute(
                    'INSERT INTO jogador_vinculacao_solicitacoes
                     (jogador_id, usuario_id, solicitado_por_admin_id, modo_autorizacao, canal_envio,
                      destino_mascarado, codigo_autorizacao_hash, tentativas_falhas, status, expira_em, observacao)
                     VALUES (?, ?, ?, ?, ?, ?, NULL, 0, ?, NOW(), ?)',
                    [
                        $jogadorId,
                        $usuarioId,
                        $adminId,
                        'codigo_assistido',
                        $canalEnvio,
                        $destinoMascarado,
                        'falha_envio',
                        'Falha na entrega via ' . $canalEnvio,
                    ]
                );

                throw new HttpError(
                    'Nao foi possivel enviar o codigo temporario pelo canal selecionado. Nenhuma solicitacao pendente foi criada; tente novamente em instantes.',
                    502
                );
            }
        } else {
            $canalEnvio = 'app';
        }

        // 3. Transacao curta apenas para persistir a solicitacao pendente e notificacao real
        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();
        try {
            // Re-lock rapido para garantir consistencia apos I/O externo
            $jogLock = $this->db->fetchOne('SELECT id, usuario_id FROM jogadores WHERE id = ? LIMIT 1 FOR UPDATE', [$jogadorId]);
            if (!$jogLock || !empty($jogLock['usuario_id'])) {
                throw new HttpError('Este jogador ja foi vinculado durante a operacao.', 409);
            }
            $outroLock = $this->db->fetchOne('SELECT id FROM jogadores WHERE usuario_id = ? LIMIT 1 FOR UPDATE', [$usuarioId]);
            if ($outroLock) {
                throw new HttpError('Esta conta ja foi vinculada a outro jogador durante a operacao.', 409);
            }

            // Cancela solicitacoes pendentes anteriores para evitar duplicidade
            $this->db->execute(
                "UPDATE jogador_vinculacao_solicitacoes
                 SET status = 'cancelada', codigo_autorizacao_hash = NULL
                 WHERE status = 'pendente' AND (jogador_id = ? OR usuario_id = ?)",
                [$jogadorId, $usuarioId]
            );

            $this->db->execute(
                'INSERT INTO jogador_vinculacao_solicitacoes
                 (jogador_id, usuario_id, solicitado_por_admin_id, modo_autorizacao, canal_envio,
                  destino_mascarado, codigo_autorizacao_hash, tentativas_falhas, status, expira_em)
                 VALUES (?, ?, ?, ?, ?, ?, ?, 0, ?, ?)',
                [
                    $jogadorId,
                    $usuarioId,
                    $adminId,
                    $modoAutorizacao,
                    $canalEnvio,
                    $destinoMascarado,
                    $otpHash,
                    'pendente',
                    $expiraEm,
                ]
            );

            $solicitacaoId = (int)$this->db->lastInsertId();

            $tituloNotif = $modoAutorizacao === 'in_app'
                ? 'Solicitacao de vinculacao de jogador'
                : 'Codigo de autorizacao de vinculacao';
            $msgNotif = $modoAutorizacao === 'in_app'
                ? "O organizador solicitou vincular sua conta ao jogador {$jogador['nome']}. Acesse o Vestiario para autorizar ou recusar."
                : "Um codigo de autorizacao foi enviado para {$destinoMascarado} para vincular sua conta ao jogador {$jogador['nome']}.";

            $this->db->execute(
                'INSERT INTO notificacoes (usuario_id, tipo, titulo, mensagem, meta) VALUES (?, ?, ?, ?, ?)',
                [
                    $usuarioId,
                    'vinculacao_pendente',
                    $tituloNotif,
                    $msgNotif,
                    json_encode([
                        'solicitacao_id' => $solicitacaoId,
                        'jogador_id'     => $jogadorId,
                        'jogador_nome'   => $jogador['nome'],
                        'modo'           => $modoAutorizacao,
                    ], JSON_UNESCAPED_UNICODE),
                ]
            );

            $this->db->commit();
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }

        return [
            'solicitacao' => [
                'id'                 => $solicitacaoId,
                'jogador_id'         => (int)$jogador['id'],
                'jogador_nome'       => $jogador['nome'],
                'usuario_id'         => (int)$usuario['id'],
                'usuario_username'   => $usuario['username'],
                'usuario_nome'       => $displayName,
                'modo_autorizacao'   => $modoAutorizacao,
                'canal_envio'        => $canalEnvio,
                'destino_mascarado'  => $destinoMascarado,
                'status'             => 'pendente',
                'expira_em'          => $expiraEm,
                'entrega'            => $entregaInfo,
            ],
        ];
    }

    public function listarMinhasSolicitacoes(int $usuarioId): array
    {
        $this->db->execute(
            "UPDATE jogador_vinculacao_solicitacoes
             SET status = 'expirada', codigo_autorizacao_hash = NULL
             WHERE usuario_id = ? AND status = 'pendente' AND expira_em <= NOW()",
            [$usuarioId]
        );

        $rows = $this->db->fetchAll(
            "SELECT
                s.id,
                s.jogador_id,
                s.modo_autorizacao,
                s.canal_envio,
                s.destino_mascarado,
                s.status,
                s.expira_em,
                s.criado_em,
                j.nome AS jogador_nome,
                j.posicao AS jogador_posicao,
                j.nivel AS jogador_nivel,
                j.foto_url AS jogador_foto,
                a.username AS admin_username
             FROM jogador_vinculacao_solicitacoes s
             JOIN jogadores j ON j.id = s.jogador_id
             LEFT JOIN usuarios a ON a.id = s.solicitado_por_admin_id
             WHERE s.usuario_id = ?
               AND s.status = 'pendente'
               AND s.expira_em > NOW()
               AND j.usuario_id IS NULL
             ORDER BY s.id DESC",
            [$usuarioId]
        );

        return array_map(fn($r) => [
            'id'                => (int)$r['id'],
            'jogador_id'        => (int)$r['jogador_id'],
            'jogador_nome'      => $r['jogador_nome'],
            'jogador_posicao'   => $r['jogador_posicao'],
            'jogador_nivel'     => (int)$r['jogador_nivel'],
            'jogador_foto'      => $r['jogador_foto'],
            'modo_autorizacao'  => $r['modo_autorizacao'],
            'canal_envio'       => $r['canal_envio'],
            'destino_mascarado' => $r['destino_mascarado'],
            'admin_username'    => $r['admin_username'] ?? 'Organizador',
            'expira_em'         => $r['expira_em'],
            'criado_em'         => $r['criado_em'],
        ], $rows);
    }

    public function responderSolicitacao(int $solicitacaoId, int $usuarioId, string $acao, ?string $ipOrigem = null): array
    {
        if (!in_array($acao, ['aprovar', 'recusar'], true)) {
            throw new HttpError('Acao invalida. Use "aprovar" ou "recusar".', 400);
        }

        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();
        try {
            $sol = $this->db->fetchOne(
                'SELECT * FROM jogador_vinculacao_solicitacoes WHERE id = ? LIMIT 1 FOR UPDATE',
                [$solicitacaoId]
            );

            if (!$sol || (int)$sol['usuario_id'] !== $usuarioId) {
                throw new HttpError('Solicitacao de vinculacao nao encontrada.', 404);
            }

            if ($sol['status'] !== 'pendente') {
                throw new HttpError('Esta solicitacao nao esta mais pendente.', 409);
            }

            if (strtotime($sol['expira_em']) <= time()) {
                $this->db->execute(
                    "UPDATE jogador_vinculacao_solicitacoes
                     SET status = 'expirada', codigo_autorizacao_hash = NULL
                     WHERE id = ?",
                    [$solicitacaoId]
                );
                $this->db->commit();
                throw new HttpError('Esta solicitacao expirou. Peça ao organizador uma nova solicitacao.', 410);
            }

            if ($acao === 'recusar') {
                $this->db->execute(
                    "UPDATE jogador_vinculacao_solicitacoes
                     SET status = 'recusada', autorizado_em = NOW(), autorizado_ip = ?, codigo_autorizacao_hash = NULL
                     WHERE id = ?",
                    [$ipOrigem, $solicitacaoId]
                );
                $this->db->commit();
                return ['status' => 'recusada', 'message' => 'Solicitacao recusada com seguranca.'];
            }

            $res = $this->vincularContaAoJogador(
                (int)$sol['jogador_id'],
                $usuarioId,
                'organizador_aprovacao',
                (int)$sol['solicitado_por_admin_id'],
                $solicitacaoId,
                $ipOrigem
            );

            $this->db->commit();
            return array_merge(['status' => 'aprovada'], $res);
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    /**
     * Organizador confirma vinculacao assistida mediante o codigo OTP informado pelo titular.
     * Valida acesso organizacional ao jogador ANTES de checar OTP ou contar tentativas.
     */
    public function confirmarVinculacaoAssistida(int $solicitacaoId, string $codigoOtp, int $adminId, ?string $ipOrigem = null): array
    {
        $otp = preg_replace('/\D+/', '', trim($codigoOtp));
        if (strlen($otp) !== 6) {
            throw new HttpError('Informe o codigo numerico de 6 digitos.', 400);
        }

        $pdo = $this->db->getConnection();
        $this->db->beginTransaction();
        try {
            $sol = $this->db->fetchOne(
                'SELECT * FROM jogador_vinculacao_solicitacoes WHERE id = ? LIMIT 1 FOR UPDATE',
                [$solicitacaoId]
            );

            if (!$sol || $sol['modo_autorizacao'] !== 'codigo_assistido') {
                throw new HttpError('Solicitacao assistida nao encontrada.', 404);
            }

            // Seguranca multi-tenant ANTES de processar ou contabilizar tentativas de OTP
            $this->assertAdminCanManagePlayer((int)$sol['jogador_id'], $adminId);

            if ($sol['status'] !== 'pendente') {
                throw new HttpError('Esta solicitacao nao esta mais pendente.', 409);
            }

            if (strtotime($sol['expira_em']) <= time()) {
                $this->db->execute(
                    "UPDATE jogador_vinculacao_solicitacoes
                     SET status = 'expirada', codigo_autorizacao_hash = NULL
                     WHERE id = ?",
                    [$solicitacaoId]
                );
                $this->db->commit();
                throw new HttpError('Codigo de autorizacao expirado. Envie um novo codigo ao titular.', 410);
            }

            if ((int)$sol['tentativas_falhas'] >= 5) {
                $this->db->execute(
                    "UPDATE jogador_vinculacao_solicitacoes
                     SET status = 'expirada', codigo_autorizacao_hash = NULL
                     WHERE id = ?",
                    [$solicitacaoId]
                );
                $this->db->commit();
                throw new HttpError('Limite de tentativas excedido. Envie um novo codigo ao titular.', 429);
            }

            if (empty($sol['codigo_autorizacao_hash']) || !password_verify($otp, $sol['codigo_autorizacao_hash'])) {
                $novasTentativas = (int)$sol['tentativas_falhas'] + 1;
                if ($novasTentativas >= 5) {
                    $this->db->execute(
                        "UPDATE jogador_vinculacao_solicitacoes
                         SET tentativas_falhas = ?, status = 'expirada', codigo_autorizacao_hash = NULL
                         WHERE id = ?",
                        [$novasTentativas, $solicitacaoId]
                    );
                } else {
                    $this->db->execute(
                        'UPDATE jogador_vinculacao_solicitacoes SET tentativas_falhas = ? WHERE id = ?',
                        [$novasTentativas, $solicitacaoId]
                    );
                }
                $this->db->commit();
                throw new HttpError('Codigo de autorizacao invalido.', 400);
            }

            $res = $this->vincularContaAoJogador(
                (int)$sol['jogador_id'],
                (int)$sol['usuario_id'],
                'organizador_assistido',
                $adminId,
                $solicitacaoId,
                $ipOrigem,
                ['detalhes' => ['canal_envio' => $sol['canal_envio'], 'destino_mascarado' => $sol['destino_mascarado']]]
            );

            $this->db->commit();
            return $res;
        } catch (Throwable $e) {
            if ($pdo->inTransaction()) {
                $this->db->rollBack();
            }
            throw $e;
        }
    }

    public function cancelarSolicitacao(int $solicitacaoId, int $adminId): void
    {
        $sol = $this->db->fetchOne(
            'SELECT id, jogador_id, status FROM jogador_vinculacao_solicitacoes WHERE id = ? LIMIT 1',
            [$solicitacaoId]
        );
        if (!$sol) {
            throw new HttpError('Solicitacao nao encontrada.', 404);
        }

        $this->assertAdminCanManagePlayer((int)$sol['jogador_id'], $adminId);

        if ($sol['status'] !== 'pendente') {
            throw new HttpError('Somente solicitacoes pendentes podem ser canceladas.', 409);
        }

        $this->db->execute(
            "UPDATE jogador_vinculacao_solicitacoes
             SET status = 'cancelada', codigo_autorizacao_hash = NULL
             WHERE id = ?",
            [$solicitacaoId]
        );
    }

    // =========================================================================
    // HELPERS DE SCHEMA, MULTI-TENANT, MASCARAMENTO E ENVIO EXTERNO
    // =========================================================================

    private function getCurrentDatabaseName(): string
    {
        $row = $this->db->fetchOne('SELECT DATABASE() AS db');
        return (string)($row['db'] ?? 'default');
    }

    public function hasTenantColumn(): bool
    {
        $dbKey = $this->getCurrentDatabaseName();
        if (!array_key_exists($dbKey, self::$tenantColumnCache)) {
            $row = $this->db->fetchOne(
                "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'jogadores' AND COLUMN_NAME = 'grupo_id'
                 LIMIT 1"
            );
            self::$tenantColumnCache[$dbKey] = (bool)$row;
        }
        return self::$tenantColumnCache[$dbKey];
    }

    public function hasUsuariosNomeColumn(): bool
    {
        $dbKey = $this->getCurrentDatabaseName();
        if (!array_key_exists($dbKey, self::$usuariosNomeCache)) {
            $row = $this->db->fetchOne(
                "SELECT 1 FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'usuarios' AND COLUMN_NAME = 'nome'
                 LIMIT 1"
            );
            self::$usuariosNomeCache[$dbKey] = (bool)$row;
        }
        return self::$usuariosNomeCache[$dbKey];
    }

    public function hasContactVerificationColumns(): bool
    {
        $dbKey = $this->getCurrentDatabaseName();
        if (!array_key_exists($dbKey, self::$contactVerifCache)) {
            $rows = $this->db->fetchAll(
                "SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS
                 WHERE TABLE_SCHEMA = DATABASE()
                   AND TABLE_NAME = 'usuarios'
                   AND COLUMN_NAME IN ('email_verificado_em', 'whatsapp_verificado_em')"
            );
            self::$contactVerifCache[$dbKey] = count($rows) === 2;
        }
        return self::$contactVerifCache[$dbKey];
    }

    private function hasGrupoMembrosTable(): bool
    {
        $dbKey = $this->getCurrentDatabaseName();
        if (!array_key_exists($dbKey, self::$grupoMembrosCache)) {
            $row = $this->db->fetchOne(
                "SELECT 1 FROM INFORMATION_SCHEMA.TABLES
                 WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = 'grupo_membros'
                 LIMIT 1"
            );
            self::$grupoMembrosCache[$dbKey] = (bool)$row;
        }
        return self::$grupoMembrosCache[$dbKey];
    }

    public function assertAdminCanManagePlayer(int $jogadorId, int $adminId): void
    {
        if (!$this->hasTenantColumn() || !$this->hasGrupoMembrosTable()) {
            return;
        }
        $jogador = $this->db->fetchOne(
            'SELECT id, grupo_id FROM jogadores WHERE id = ? LIMIT 1',
            [$jogadorId]
        );
        if (!$jogador) {
            throw new HttpError('Jogador nao encontrado.', 404);
        }
        $this->assertAdminCanAccessJogador($jogador, $adminId);
    }

    private function assertAdminCanAccessJogador(array $jogador, int $adminId): void
    {
        if (!$this->hasTenantColumn() || !$this->hasGrupoMembrosTable() || empty($jogador['grupo_id'])) {
            return;
        }
        $membro = $this->db->fetchOne(
            "SELECT papel FROM grupo_membros
             WHERE grupo_id = ? AND usuario_id = ? AND ativo = 1
             LIMIT 1",
            [(int)$jogador['grupo_id'], $adminId]
        );
        if (!$membro || !in_array($membro['papel'], ['super_admin', 'admin'], true)) {
            throw new HttpError('Acesso negado: jogador pertence a outra organizacao.', 403);
        }
    }

    private function assertTenantIsolation(
        array $jogador,
        int $usuarioId,
        ?int $executadoPorUsuarioId,
        bool $autoEnrollUser = false
    ): void {
        if (!$this->hasTenantColumn() || !$this->hasGrupoMembrosTable() || empty($jogador['grupo_id'])) {
            return;
        }

        $grupoId = (int)$jogador['grupo_id'];

        if ($executadoPorUsuarioId !== null && $executadoPorUsuarioId !== $usuarioId) {
            $this->assertAdminCanAccessJogador($jogador, $executadoPorUsuarioId);
        }

        $membrosUsuario = $this->db->fetchAll(
            'SELECT grupo_id FROM grupo_membros WHERE usuario_id = ? AND ativo = 1',
            [$usuarioId]
        );

        if (!empty($membrosUsuario)) {
            $grupos = array_map(fn($r) => (int)$r['grupo_id'], $membrosUsuario);
            if (!in_array($grupoId, $grupos, true)) {
                throw new HttpError('Esta conta pertence a outra organizacao e nao pode ser vinculada a este jogador.', 403);
            }
        } elseif ($autoEnrollUser) {
            // Somente na vinculacao efetiva cria a associacao na organizacao do jogador
            $this->db->execute(
                "INSERT INTO grupo_membros (grupo_id, usuario_id, papel, ativo)
                 VALUES (?, ?, 'jogador', 1)
                 ON DUPLICATE KEY UPDATE ativo = 1",
                [$grupoId, $usuarioId]
            );
        }
    }

    private function findMatchingActiveCode(int $jogadorId, string $normalizedCode): ?array
    {
        $codigos = $this->db->fetchAll(
            'SELECT id, codigo_hash, expira_em
             FROM jogador_codigos_vinculacao
             WHERE jogador_id = ?
               AND usado_em IS NULL
               AND revogado_em IS NULL
               AND expira_em > NOW()
             ORDER BY id DESC',
            [$jogadorId]
        );

        foreach ($codigos as $c) {
            if (password_verify($normalizedCode, $c['codigo_hash'])) {
                return $c;
            }
        }
        return null;
    }

    private function normalizeCode(string $code): string
    {
        return preg_replace('/[^A-Z0-9]/', '', strtoupper(trim($code))) ?? '';
    }

    private function generateRandomLinkingCode(int $length = 12): string
    {
        $alphabet = self::CODE_ALPHABET;
        $max = strlen($alphabet) - 1;
        $code = '';
        for ($i = 0; $i < $length; $i++) {
            $code .= $alphabet[random_int(0, $max)];
        }
        return $code;
    }

    private function maskEmail(string $email): string
    {
        $parts = explode('@', $email, 2);
        if (count($parts) !== 2) return '***';
        [$local, $domain] = $parts;
        $len = strlen($local);
        if ($len <= 2) {
            $masked = substr($local, 0, 1) . '***';
        } else {
            $masked = substr($local, 0, 2) . str_repeat('*', max(2, $len - 3)) . substr($local, -1);
        }
        return $masked . '@' . $domain;
    }

    private function maskPhone(string $digits): string
    {
        $len = strlen($digits);
        if ($len <= 4) return '****';
        $last4 = substr($digits, -4);
        $ddd = $len >= 10 ? substr($digits, -11, 2) : '';
        return ($ddd ? "({$ddd}) " : '') . '*****-' . $last4;
    }

    /**
     * Executa entrega externa (ou handler de teste) fora de transacao.
     * Nunca simula envio como bem-sucedido quando falha.
     */
    private function executeOtpDelivery(
        ?callable $customHandler,
        string $canal,
        string $destinoReal,
        string $nomeTitular,
        string $otp,
        string $emailSubject,
        string $whatsappText,
        string $emailHtml
    ): array {
        if ($customHandler !== null) {
            try {
                $ret = $customHandler($otp, $canal, $destinoReal);
                if (is_array($ret)) {
                    return array_merge(['canal' => $canal], $ret);
                }
                return $ret
                    ? ['enviado' => true, 'canal' => $canal]
                    : ['enviado' => false, 'canal' => $canal, 'erro' => 'Envio recusado pelo servico de entrega.'];
            } catch (Throwable $e) {
                return ['enviado' => false, 'canal' => $canal, 'erro' => $e->getMessage()];
            }
        }

        if ($canal === 'whatsapp') {
            $evoUrl = rtrim($_ENV['EVOLUTION_URL'] ?? (defined('EVOLUTION_URL') ? EVOLUTION_URL : ''), '/');
            $evoKey = $_ENV['EVOLUTION_APIKEY'] ?? (defined('EVOLUTION_APIKEY') ? EVOLUTION_APIKEY : '');
            $evoInst = $_ENV['EVOLUTION_INSTANCE'] ?? (defined('EVOLUTION_INSTANCE') ? EVOLUTION_INSTANCE : '');

            if (!$evoUrl || !$evoKey || !$evoInst) {
                return ['enviado' => false, 'canal' => 'whatsapp', 'erro' => 'Canal WhatsApp nao configurado neste servidor.'];
            }

            $digits = preg_replace('/\D+/', '', $destinoReal);
            if (!str_starts_with($digits, '55') && strlen($digits) <= 11) {
                $digits = '55' . $digits;
            }

            $ch = curl_init("{$evoUrl}/message/sendText/{$evoInst}");
            curl_setopt_array($ch, [
                CURLOPT_RETURNTRANSFER => true,
                CURLOPT_POST           => true,
                CURLOPT_POSTFIELDS     => json_encode(['number' => $digits, 'text' => $whatsappText, 'delay' => 500], JSON_UNESCAPED_UNICODE),
                CURLOPT_HTTPHEADER     => ['Content-Type: application/json', 'apikey: ' . $evoKey],
                CURLOPT_TIMEOUT        => 12,
                CURLOPT_SSL_VERIFYPEER => false,
            ]);
            $resp = curl_exec($ch);
            $err = curl_error($ch);
            $code = curl_getinfo($ch, CURLINFO_HTTP_CODE);
            curl_close($ch);

            if (!$err && $code >= 200 && $code < 300) {
                return ['enviado' => true, 'canal' => 'whatsapp'];
            }

            return [
                'enviado' => false,
                'canal'   => 'whatsapp',
                'erro'    => $err ? "Erro cURL: {$err}" : "Evolution API HTTP {$code}",
            ];
        }

        // Canal Email via PHPMailer/SMTP
        $smtpUser = $_ENV['SMTP_USER'] ?? '';
        $smtpPass = $_ENV['SMTP_PASS'] ?? '';
        $smtpHost = $_ENV['SMTP_HOST'] ?? 'smtp.hostinger.com';
        $smtpPort = (int)($_ENV['SMTP_PORT'] ?? 465);
        $smtpFrom = $_ENV['SMTP_FROM_NAME'] ?? 'FutLendas';

        if (!$smtpUser || !$smtpPass) {
            return ['enviado' => false, 'canal' => 'email', 'erro' => 'SMTP de e-mail nao configurado neste servidor.'];
        }
        $autoload = __DIR__ . '/../../vendor/autoload.php';
        if (!file_exists($autoload)) {
            return ['enviado' => false, 'canal' => 'email', 'erro' => 'Biblioteca PHPMailer (vendor) nao instalada neste servidor.'];
        }

        require_once $autoload;
        try {
            $mail = new PHPMailer\PHPMailer\PHPMailer(true);
            $mail->isSMTP();
            $mail->Host = $smtpHost;
            $mail->SMTPAuth = true;
            $mail->Username = $smtpUser;
            $mail->Password = $smtpPass;
            $mail->SMTPSecure = $smtpPort === 465
                ? PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_SMTPS
                : PHPMailer\PHPMailer\PHPMailer::ENCRYPTION_STARTTLS;
            $mail->Port = $smtpPort;
            $mail->CharSet = 'UTF-8';
            $mail->setFrom($smtpUser, $smtpFrom);
            $mail->addAddress($destinoReal, $nomeTitular);
            $mail->isHTML(true);
            $mail->Subject = $emailSubject;
            $mail->Body = $emailHtml;
            $mail->AltBody = strip_tags($emailHtml);
            $mail->send();
            return ['enviado' => true, 'canal' => 'email'];
        } catch (Throwable $e) {
            return ['enviado' => false, 'canal' => 'email', 'erro' => 'Erro SMTP: ' . $e->getMessage()];
        }
    }
}
