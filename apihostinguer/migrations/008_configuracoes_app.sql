CREATE TABLE IF NOT EXISTS configuracoes_app (
    chave VARCHAR(100) PRIMARY KEY,
    valor TEXT NOT NULL
);

-- Insere a chave padrão com um vídeo de teste inicial (Rick Roll)
INSERT INTO configuracoes_app (chave, valor) 
VALUES ('youtube_video_id', 'dQw4w9WgXcQ')
ON DUPLICATE KEY UPDATE valor = VALUES(valor);
