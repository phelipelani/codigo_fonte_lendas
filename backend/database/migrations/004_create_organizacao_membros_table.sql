-- Migration 004: Associação de membros e papéis contextuais nas organizações
CREATE TABLE IF NOT EXISTS organizacao_membros (
    id VARCHAR(36) NOT NULL,
    organizacao_id VARCHAR(36) NOT NULL,
    usuario_id VARCHAR(36) NOT NULL,
    papel_contextual ENUM('ORGANIZADOR_PRINCIPAL', 'ORGANIZADOR_AUXILIAR', 'GESTOR_QUADRA', 'MENSALISTA', 'AVULSO', 'CONVIDADO') NOT NULL DEFAULT 'CONVIDADO',
    status_membro ENUM('ATIVO', 'PENDENTE_APROVACAO', 'INATIVO', 'EXPULSO') NOT NULL DEFAULT 'PENDENTE_APROVACAO',
    ingressou_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    atualizado_em DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
    PRIMARY KEY (id),
    UNIQUE KEY uk_organizacao_usuario (organizacao_id, usuario_id),
    CONSTRAINT fk_membros_organizacao FOREIGN KEY (organizacao_id) REFERENCES organizacoes (id) ON DELETE CASCADE,
    CONSTRAINT fk_membros_usuario FOREIGN KEY (usuario_id) REFERENCES usuarios (id) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
