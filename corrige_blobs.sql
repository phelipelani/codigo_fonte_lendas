UPDATE jogadores SET foto_url = NULL WHERE foto_url LIKE 'blob:%';
UPDATE usuarios SET foto_url = NULL WHERE foto_url LIKE 'blob:%';
