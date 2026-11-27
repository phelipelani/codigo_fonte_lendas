# FUTLENDAS — DIRETRIZES DE SEGURANÇA E CONFORMIDADE (FASE 2)

Este documento define os padrões mandatórios de segurança aplicados ao backend REST, persistência e comunicação cliente-servidor do FutLendas.

---

## 1. Hashing e Proteção de Senhas

1. **Algoritmo Padrão**:
   - Uso obrigatório de **Argon2id** (`PASSWORD_ARGON2ID`), conforme validado na auditoria do PHP 8.2 local.
   - Parâmetros recomendados de calibração:
     ```php
     $options = [
         'memory_cost' => 65536, // 64 MB
         'time_cost'   => 4,     // 4 iterações
         'threads'     => 1,     // 1 thread
     ];
     $hash = password_hash($password, PASSWORD_ARGON2ID, $options);
     ```
2. **Re-hashing Dinâmico**:
   - A cada login bem-sucedido, o sistema executa `password_needs_rehash($hash, PASSWORD_ARGON2ID, $options)`. Caso os custos sejam atualizados no futuro, o hash do usuário é recalculado de forma transparente.
3. **Proibição Absoluta**:
   - É terminantemente vedado o armazenamento de senhas em texto puro, MD5, SHA-1 ou qualquer algoritmo proprietário/reversível.

---

## 2. Prevenção Contra Injeção de Código (SQL Injection)

1. **Prepared Statements Obrigatórios**:
   - A conexão PDO é instanciada com:
     ```php
     $pdo->setAttribute(PDO::ATTR_EMULATE_PREPARES, false);
     $pdo->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
     $pdo->setAttribute(PDO::ATTR_DEFAULT_FETCH_MODE, PDO::FETCH_ASSOC);
     ```
   - Nenhuma variável de entrada do usuário é concatenada ou interpolada diretamente em strings SQL.
2. **Exemplo de Consulta Segura no Repositório**:
   ```php
   $stmt = $pdo->prepare('SELECT id, nome, email, status FROM usuarios WHERE email = :email LIMIT 1');
   $stmt->bindValue(':email', $normalizedEmail, PDO::PARAM_STR);
   $stmt->execute();
   $user = $stmt->fetch();
   ```

---

## 3. Proteção Contra Ataques de Força Bruta & Enumeração de Contas

1. **Respostas Padronizadas e Neutras**:
   - Ao falhar na autenticação, o backend responde invariavelmente:
     `{"success": false, "error": {"code": "AUTH_INVALID_CREDENTIALS", "message": "E-mail ou senha incorretos."}}`.
   - O sistema nunca informa "E-mail não cadastrado" ou "Senha incorreta para este usuário", eliminando a enumeração de contas por invasores.
2. **Mitigação de Ataques de Temporização (Timing Attacks)**:
   - Se o e-mail não existir na base de dados, o backend executa internamente uma chamada dummy de `password_verify()` com uma string fixa de hash Argon2id antes de retornar o erro HTTP 401. Isso garante que o tempo de resposta seja uniforme em todos os cenários.
3. **Rate Limiting em Camadas**:
   - Limite por IP/E-mail: máximo de 5 tentativas inválidas em uma janela de 15 minutos.
   - Após 5 falhas consecutivas:
     - O IP/E-mail é temporariamente bloqueado por 15 minutos.
     - Resposta: HTTP 429 (*Too Many Requests*).
     - Evento registrado em `auditoria_acessos` com status `LOGIN_BLOQUEIO_TEMPORARIO`.

---

## 4. Gestão de Sessões, Tokens e Cookies

Para aliar segurança robusta a uma experiência de usuário fluida em SPA e mobile, o FutLendas adota o padrão de **Tokens em Duas Camadas**:

```
+-------------------------------------------------------------------------+
|                              FLUXO DE TOKENS                            |
+-------------------------------------------------------------------------+
| 1. Access Token (JWT):                                                  |
|    - Validade: 15 minutos                                               |
|    - Armazenamento: Memória volátil do cliente (estado React)           |
|    - Tráfego: Header 'Authorization: Bearer <token>'                    |
|    - NUNCA armazenado em localStorage ou sessionStorage                 |
|                                                                         |
| 2. Refresh Token (Opaco / Alta Entropia):                              |
|    - Validade: 7 dias                                                   |
|    - Armazenamento no Banco: Hash SHA-256 em 'sessoes_tokens'           |
|    - Armazenamento no Cliente: Cookie 'HttpOnly', 'SameSite=Strict'     |
|    - Tráfego: Apenas na rota '/api/v1/auth/refresh' e '/logout'         |
|    - Rotação: Um novo refresh token é gerado a cada renovação           |
+-------------------------------------------------------------------------+
```

### Configuração Obrigatória do Cookie de Refresh:
```php
setcookie('refreshToken', $tokenString, [
    'expires'  => time() + (7 * 24 * 60 * 60),
    'path'     => '/api/v1/auth',
    'domain'   => '',
    'secure'   => isset($_SERVER['HTTPS']) && $_SERVER['HTTPS'] === 'on',
    'httponly' => true,
    'samesite' => 'Strict',
]);
```

---

## 5. Isolamento Multi-Organização (Tenant Scoping)

1. **Princípio do Contexto Validado no Servidor**:
   - Um usuário nunca acessa recursos de uma organização passando apenas o ID da organização no payload ou na URL sem que o servidor valide sua associação.
2. **Verificação Mandatória de Vínculo**:
   ```php
   // Exemplo de verificação no middleware de tenant:
   $stmt = $pdo->prepare('
       SELECT papel_contextual, status_membro 
       FROM organizacao_membros 
       WHERE organizacao_id = :org_id 
         AND usuario_id = :user_id 
         AND status_membro = "ATIVO"
       LIMIT 1
   ');
   $stmt->execute([':org_id' => $organizationId, ':user_id' => $authenticatedUserId]);
   $membership = $stmt->fetch();

   if (!$membership) {
       throw new UnauthorizedException("Você não possui permissão para acessar esta organização.");
   }
   ```
3. **Escopo Obrigatório nas Queries de Dados**:
   - Todas as consultas que operam sobre dados organizacionais (quadras, partidas, caixa, escalações) contêm explicitamente a cláusula:
     `WHERE organizacao_id = :context_org_id`.

---

## 6. Configuração de CORS & Cabeçalhos HTTP de Segurança

1. **Política de Origens Restritas**:
   - `Access-Control-Allow-Origin`: Aponta exclusivamente para a URL homologada do frontend (ex: `http://localhost:5173` em ambiente local; domínio do app em produção).
   - O uso de curinga `*` é estritamente proibido quando `Access-Control-Allow-Credentials: true` estiver ativo.
2. **Cabeçalhos de Defesa em Profundidade**:
   - `X-Content-Type-Options: nosniff`
   - `X-Frame-Options: DENY`
   - `X-XSS-Protection: 1; mode=block`
   - `Referrer-Policy: strict-origin-when-cross-origin`
   - `Content-Security-Policy: default-src 'self'` (adaptado para a API REST).

---

## 7. Gestão de Segredos e Variáveis de Ambiente

- **Arquivos `.env`**: Estritamente ignorados pelo `.gitignore`. Nenhuma chave de assinatura JWT, senha de banco de dados ou credencial de serviço externo trafega no Git.
- **Arquivo `.env.example`**: Mantido na raiz da pasta `backend/` com a relação exata de variáveis necessárias, sem conter credenciais reais de produção.
