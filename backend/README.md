# FUTLENDAS — BACKEND REST API (PHP 8.2+)

Backend do FutLendas estruturado em Clean Architecture (Presentation, Application, Domain, Infrastructure), compatível com PHP 8.2+ e preparado para operação multi-organização.

---

## 1. Requisitos do Sistema

- **PHP**: 8.2 ou superior (com extensões `pdo_mysql`, `mbstring`, `json`, `openssl`).
- **Banco de Dados**: MariaDB ou MySQL 8.0+ (Porta 3306 ou 3307).
- **Servidor Web**: Apache (via XAMPP) ou PHP Built-in Server para desenvolvimento.

---

## 2. Estrutura de Diretórios

```
backend/
├── bin/
│   └── migrate.php           # Runner CLI de migrações versionadas
├── config/                   # Configurações de aplicação, banco e segurança
├── database/
│   └── migrations/           # Arquivos SQL versionados sequenciais (001_ a 006_)
├── public/
│   ├── .htaccess             # Reescreve rotas para o front controller
│   └── index.php             # Ponto de entrada REST stateless
├── src/
│   ├── Application/          # Casos de Uso (Register, Login, Refresh, Logout, Me) e DTOs
│   ├── Domain/               # Entidades, Enums, Value Objects e Exceções
│   ├── Infrastructure/       # Conexão PDO, Repositórios, Hasher Argon2id, RateLimiter
│   └── Presentation/         # Controllers, Middlewares (CORS, Auth), Requests e Responses
├── tests/
│   └── run.php               # Suíte autônoma de testes automatizados do backend
├── .env.example              # Modelo de variáveis de ambiente sem credenciais
├── composer.json             # Definição PSR-4 de namespaces
└── README.md
```

---

## 3. Configuração do Ambiente (.env)

Copie o arquivo `.env.example` para `.env` na pasta `backend/`:

```bash
cp .env.example .env
```

Ajuste as configurações se necessário:
```ini
APP_ENV=development
APP_DEBUG=true
FRONTEND_URL=http://localhost:5173

DB_CONNECTION=mysql
DB_HOST=127.0.0.1
DB_PORT=3306
DB_DATABASE=futlendas_dev
DB_USERNAME=root
DB_PASSWORD=
```

---

## 4. Como Executar as Migrações Versionadas

Antes de aplicar as migrações, certifique-se de que o serviço MySQL/MariaDB está ativo no Painel do XAMPP e que a base `futlendas_dev` foi criada.

```bash
# Verificar status das migrações
php bin/migrate.php status

# Aplicar migrações pendentes
php bin/migrate.php up
```

---

## 5. Como Executar os Testes Automatizados

Os testes do backend cobrem fluxos de cadastro, login, rate limiting, detecção de reutilização de refresh token e isolamento de organizações:

```bash
php tests/run.php
```

---

## 6. Como Executar a API Localmente

### Opção A: Servidor Embutido do PHP (Recomendado para Dev Rápido)
Na pasta `backend/`:
```bash
php -S localhost:8000 -t public
```

### Opção B: Apache do XAMPP
Para rodar diretamente no Apache do XAMPP:
1. Abra `C:\xampp\apache\conf\extra\httpd-vhosts.conf` e adicione o VirtualHost:
   ```apache
   <VirtualHost *:8000>
       DocumentRoot "C:/Users/Micro/.gemini/antigravity/scratch/futlendas/backend/public"
       ServerName localhost
       <Directory "C:/Users/Micro/.gemini/antigravity/scratch/futlendas/backend/public">
           Options Indexes FollowSymLinks
           AllowOverride All
           Require all granted
       </Directory>
   </VirtualHost>
   ```
2. Adicione `Listen 8000` em `C:\xampp\apache\conf\httpd.conf` se ainda não configurado.
3. Inicie o Apache pelo painel do XAMPP.
