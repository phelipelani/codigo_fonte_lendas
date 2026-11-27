-- 1. A Moeda Exclusiva e Loja (Saldo Vitalício)
CREATE TABLE IF NOT EXISTS bets_carteira (
  usuario_id INT PRIMARY KEY,
  saldo DECIMAL(10,2) DEFAULT 100.00, 
  lucro_prejuizo_total DECIMAL(10,2) DEFAULT 0.00 
);

-- 2. Registro Financeiro de Compras (Depósitos PIX)
CREATE TABLE IF NOT EXISTS bets_transacoes_pix (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT,
  pacote_fichas INT,
  valor_reais DECIMAL(10,2),      
  gateway_id VARCHAR(255),        
  status VARCHAR(20) DEFAULT 'pendente', 
  qr_code TEXT,                   
  created_at DATETIME,
  pago_em DATETIME
);

-- 3. Registro de Saques (Cashout)
CREATE TABLE IF NOT EXISTS bets_saques (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT,
  fichas_retiradas DECIMAL(10,2),
  valor_pagar_reais DECIMAL(10,2),
  chave_pix VARCHAR(255),
  status VARCHAR(20) DEFAULT 'pendente',
  created_at DATETIME
);

-- 4. Mercados Raiz (Ex: "Total de Gols do Shaktar")
CREATE TABLE IF NOT EXISTS bets_mercados (
  id INT AUTO_INCREMENT PRIMARY KEY,
  campeonato_id INT,
  rodada_id INT,
  titulo VARCHAR(255), 
  regra_categoria VARCHAR(50),
  regra_alvo_id INT,           
  status VARCHAR(20) DEFAULT 'aberto',
  created_at DATETIME
);

-- 5. As Opções e Linhas Geradas pelo Bot (Mais de 10.5, Menos de 10.5)
CREATE TABLE IF NOT EXISTS bets_opcoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  mercado_id INT,
  descricao VARCHAR(255), 
  regra_condicao VARCHAR(20),
  regra_valor DECIMAL(10,2),   
  odd DECIMAL(10,2),
  status_resultado VARCHAR(20) DEFAULT 'aguardando'
);

-- 6. O Bilhete do Usuário (Aposta Múltipla ou Simples)
CREATE TABLE IF NOT EXISTS bets_bilhetes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  usuario_id INT,
  valor_apostado DECIMAL(10,2),
  odd_total DECIMAL(10,2),
  retorno_potencial DECIMAL(10,2),
  status VARCHAR(20) DEFAULT 'pendente',
  created_at DATETIME
);

-- 7. As Seleções dentro do Bilhete (As "pernas" da múltipla)
CREATE TABLE IF NOT EXISTS bets_bilhete_opcoes (
  id INT AUTO_INCREMENT PRIMARY KEY,
  bilhete_id INT,
  opcao_id INT,
  odd_momento DECIMAL(10,2),
  status_resultado VARCHAR(20) DEFAULT 'aguardando'
);
