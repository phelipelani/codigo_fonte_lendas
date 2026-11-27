# FUTLENDAS — VISÃO DO PRODUTO

## 1. Visão Geral e Proposta de Valor

O **FutLendas** é uma plataforma concebida para transformar o ecossistema do futebol amador, peladas e rachões em uma experiência esportiva profissional, engajadora e comercialmente sustentável. Inspirada na paixão pelo esporte e potencializada por uma estética cinematográfica e competitiva de anime/mangá esportivo, a plataforma conecta jogadores, organizadores de comunidades, gestores de quadras e arenas, e patrocinadores em uma experiência unificada.

A plataforma resolve dores crônicas do futebol amador:
- Falta de controle financeiro e inadimplência de mensalistas e avulsos.
- Desorganização em confirmação de presença e montagem de times/sorteios equilibrados.
- Ausência de registro histórico: partidas, gols, assistências e estatísticas são perdidos em conversas de aplicativos de mensagem.
- Falta de identidade e valorização do atleta amador: no FutLendas, todo jogador possui sua **Carta de Atleta Colecionável**, com evolução de estatísticas e reconhecimento comunitário.

---

## 2. Personas e Papéis (Desacoplamento de Identidade)

Uma premissa arquitetural fundamental do FutLendas é a separação rígida entre **Identidade Pessoal** e **Papéis de Acesso Contextuais**. Uma mesma pessoa física possui uma única conta na plataforma e pode assumir papéis distintos dependendo da organização ou comunidade:

```mermaid
graph TD
    User["Usuário / Identidade Única (Conta Global)"] --> Role1["Jogador no Rachão Sexta-Feira FC"]
    User --> Role2["Organizador no Rachão dos Amigos"]
    User --> Role3["Gestor na Arena Gol de Placa"]
    User --> Role4["Patrocinador no Torneio Regional"]
```

### Perfis Previstos:
1. **Jogador (Atleta)**:
   - Mantém perfil esportivo único, histórico de atuações, notas e carta colecionável.
   - Confirma presença em rachões (mensalista ou avulso) e acompanha pagamentos.
   - Participa de rankings, votações de craque da rodada e ligas competitivas.

2. **Organizador de Rachão / Comunidade**:
   - Cria e administra grupos de futebol (públicos, privados ou por convite).
   - Gerencia mensalistas, fila de espera e convidados avulsos.
   - Realiza sorteios inteligentes de equipes, registra sumula da partida, gols, cartões e estatísticas.
   - Faz o controle de caixa da pelada (recebimentos, pagamento de quadra, bolas e coletes).

3. **Proprietário / Gestor de Quadra e Arena**:
   - Gerencia grades de horários e reservas de quadras.
   - Comunica-se diretamente com organizadores de rachões locais.
   - Divulga horários vagos e promoções para a comunidade.

4. **Patrocinador**:
   - Exibe marcas em competições locais, cartas colecionáveis e murais de premiações.
   - Oferece benefícios e premiações aos melhores jogadores e equipes.

5. **Administrador da Plataforma (SaaS SuperAdmin)**:
   - Monitora métricas de crescimento, planos de assinatura, integridade de dados e auditoria do sistema.

---

## 3. Direção de Arte e Experiência Visual

O FutLendas adota uma identidade visual proprietária e marcante:
- **Estética**: Futebol anime/mangá de alta energia (competitividade, foco, superação, iluminação dramática).
- **Paleta de Cores**:
  - Preto Absoluto (`#08080c`) e Grafite Escuro (`#121217`) compõem o cenário noturno sob os refletores de um estádio.
  - **Rosa Neon** (`#ff007f` / `#ff1493`): cor primária de destaque elétrico e paixão esportiva.
  - **Verde Neon** (`#00ff88`): cor secundária vibrante que remete ao gramado iluminado e energia cinética.
  - **Branco Puro** (`#ffffff`): para legibilidade máxima em tipografias principais e títulos.
  - **Cinza Metálico** (`#94a3b8`): para textos auxiliares e bordas sutis com efeito de vidro fosco.
- **Cartas Colecionáveis**: Cada atleta possui sua carta estilizada com estatísticas reais, posição, número e escudo.

---

## 4. Escopo da Primeira Fase (Fundação & Login)

### Incluso na Fase Atual:
- Estrutura base do frontend em React + TypeScript + Vite.
- Design System de tokens reutilizáveis (cores neon, tipografia, superfícies, sombras e animações).
- Tela de login responsiva com direção artística noturna/anime e carta colecionável.
- Validação acessível de formulários (e-mail, senha com toggle de visibilidade).
- Estados visuais completos: repouso, foco, loading e tratamento de erro.
- Documentação formal de engenharia e decisões técnicas.
- Suíte de testes automatizados e validação de build em produção.

### Fora de Escopo da Fase Atual (Fases Subsequentes):
- Autenticação real com persistência de sessões no backend.
- Cadastro e fluxo completo de recuperação de senha.
- Banco de dados de produção ou migração de legados.
- Funcionalidades financeiras e gateway de pagamentos.
