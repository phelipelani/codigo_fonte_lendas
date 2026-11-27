ALTER TABLE campeonato_estatisticas_partida
ADD COLUMN cartoes_amarelos INT DEFAULT 0 AFTER gols_contra,
ADD COLUMN cartoes_azuis INT DEFAULT 0 AFTER cartoes_amarelos,
ADD COLUMN cartoes_vermelhos INT DEFAULT 0 AFTER cartoes_azuis;
