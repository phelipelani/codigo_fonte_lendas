// Arquivo: src/features/rodadas/__tests__/RachaoOverallBalanceamento.test.tsx
import { describe, it, expect, vi } from 'vitest';
import { Jogador } from '@/@types';
import {
  resolveParticipants,
  cleanRawPlayerName,
  normalizeText,
} from '../utils/identityResolver';
import {
  getOfficialOverall,
  getBalancingScore,
} from '../utils/overallResolver';
import {
  sorteiarTimesAutomatico,
  calcularMetricasTime,
  type JogadorComMarcacoes,
} from '../utils/sorteioAutomatico';

// Mock de Jogadores Oficiais Cadastrados no Banco
const MOCK_REGISTERED_PLAYERS: Jogador[] = [
  { id: 1, nome: 'Gabriel Santana', nivel: 9, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 2, nome: 'Lani', nivel: 8, posicao: 'linha', joga_recuado: true, foto_url: null },
  { id: 3, nome: 'Dieguinho', nivel: 7, posicao: 'linha', joga_recuado: true, foto_url: null },
  { id: 4, nome: 'Xan', nivel: 8, posicao: 'goleiro', joga_recuado: false, foto_url: null },
  { id: 5, nome: 'Guedes', nivel: 10, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 6, nome: 'Alan', nivel: 6, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 7, nome: 'Bigode', nivel: 5, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 8, nome: 'Higor', nivel: 7, posicao: 'linha', joga_recuado: true, foto_url: null },
  { id: 9, nome: 'Wagner', nivel: 6, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 10, nome: 'Michel', nivel: 7, posicao: 'linha', joga_recuado: false, foto_url: null },
  { id: 11, nome: 'Gogo', nivel: 7, posicao: 'goleiro', joga_recuado: false, foto_url: null },
  { id: 12, nome: 'Apolo', nivel: 5, posicao: 'linha', joga_recuado: false, foto_url: null },
  // Jogador id 13 sem avaliação oficial (nivel zero/indefinido)
  { id: 13, nome: 'Novato Sem Nota', nivel: 0, posicao: 'linha', joga_recuado: false, foto_url: null },
  // Outro jogador com primeiro nome Gabriel mas ID e identidade distintos
  { id: 14, nome: 'Gabriel Oliveira', nivel: 6, posicao: 'linha', joga_recuado: false, foto_url: null },
];

describe('Rachão — Identidade Única, Overall Oficial e Balanceamento', () => {
  // =========================================================================
  // 1. Resolução de identidade & variações de nome
  // =========================================================================
  it('1. Deve associar variações de nome ao mesmo cadastro oficial vinculado pelo ID permanente', () => {
    const rawLines = [
      '01 Gabriel Santana 🆐🆐💸',
      '02 Gabriel S.',
      '03 Santana',
    ];

    // Para "Gabriel Santana", deve vincular ao ID 1
    const res = resolveParticipants(['01 Gabriel Santana 🆐🆐💸'], MOCK_REGISTERED_PLAYERS);
    expect(res.matched).toHaveLength(1);
    expect(res.matched[0].id).toBe(1);
    expect(res.matched[0].nome).toBe('Gabriel Santana');

    // Para "Gabriel S.", deve associar ao mesmo ID 1 pela inicial
    const res2 = resolveParticipants(['Gabriel S.'], MOCK_REGISTERED_PLAYERS);
    expect(res2.matched).toHaveLength(1);
    expect(res2.matched[0].id).toBe(1);
  });

  // =========================================================================
  // 2. Não mesclar jogadores distintos com nomes semelhantes
  // =========================================================================
  it('2. Não deve mesclar indevidamente atletas com nomes semelhantes mas identidades distintas (ambiguidade explícita)', () => {
    // Quando a entrada é apenas "Gabriel", há Gabriel Santana (1) e Gabriel Oliveira (14)
    const res = resolveParticipants(['Gabriel'], MOCK_REGISTERED_PLAYERS);
    expect(res.matched).toHaveLength(0); // Não associa no escuro
    expect(res.ambiguous).toHaveLength(1);
    expect(res.ambiguous[0].candidates.map((c) => c.id)).toEqual([1, 14]);
  });

  // =========================================================================
  // 3. Prevenção de duplicatas de jogador no mesmo rachão
  // =========================================================================
  it('3. Deve impedir estritamente que a mesma identidade de jogador apareça duplicada no mesmo rachão', () => {
    const inputWithDuplicates = [
      '01 Gabriel Santana',
      '02 Gabriel Santana', // Duplicado
      '03 Guedes',
      '04 Guedes 💸', // Duplicado com emoji
    ];

    const res = resolveParticipants(inputWithDuplicates, MOCK_REGISTERED_PLAYERS);
    expect(res.matched).toHaveLength(2); // Apenas Gabriel Santana e Guedes
    expect(res.duplicatedIgnored).toHaveLength(2);
    expect(new Set(res.matched.map((j) => j.id)).size).toBe(2);
  });

  // =========================================================================
  // 4. Overall Oficial do Atleta
  // =========================================================================
  it('4. Deve utilizar o Overall oficial do atleta e calcular escala OVR 0-99 sem inventar notas', () => {
    const guedes = MOCK_REGISTERED_PLAYERS.find((j) => j.id === 5)!;
    const ovrGuedes = getOfficialOverall(guedes);
    expect(ovrGuedes.hasOverall).toBe(true);
    expect(ovrGuedes.nivel).toBe(10);
    expect(ovrGuedes.ovr).toBe(95); // 75 + 10*2
    expect(ovrGuedes.label).toBe('10');

    const alan = MOCK_REGISTERED_PLAYERS.find((j) => j.id === 6)!;
    const ovrAlan = getOfficialOverall(alan);
    expect(ovrAlan.hasOverall).toBe(true);
    expect(ovrAlan.nivel).toBe(6);
    expect(ovrAlan.ovr).toBe(87); // 75 + 6*2
  });

  // =========================================================================
  // 5. Jogadores sem Overall válido
  // =========================================================================
  it('5. Jogador sem avaliação válida não recebe nota fictícia na interface e aplica política documentada para balanceamento', () => {
    const semNota = MOCK_REGISTERED_PLAYERS.find((j) => j.id === 13)!;
    const res = getOfficialOverall(semNota);

    expect(res.hasOverall).toBe(false);
    expect(res.nivel).toBeNull();
    expect(res.ovr).toBeNull();
    expect(res.label).toBe('Sem avaliação');

    // Para fins matemáticos internos de balanceamento, aplica política de mediana neutra
    const scoreBal = getBalancingScore(semNota, 5.0);
    expect(scoreBal).toBe(5.0);
  });

  // =========================================================================
  // 6. Respeito ao tamanho e quantidade de times
  // =========================================================================
  it('6. O algoritmo de sorteio deve alocar cada jogador no máximo 1 vez e respeitar o tamanho do time', () => {
    const pool: JogadorComMarcacoes[] = MOCK_REGISTERED_PLAYERS.slice(0, 12); // 12 jogadores
    const resultado = sorteiarTimesAutomatico(pool, 6); // 2 times de 6

    expect(resultado.times).toHaveLength(2);
    expect(resultado.times[0].jogadores).toHaveLength(6);
    expect(resultado.times[1].jogadores).toHaveLength(6);

    // Todos os IDs são únicos em todos os times
    const todosAlocados = [
      ...resultado.times[0].jogadores.map((j) => j.id),
      ...resultado.times[1].jogadores.map((j) => j.id),
    ];
    expect(todosAlocados).toHaveLength(12);
    expect(new Set(todosAlocados).size).toBe(12);
  });

  // =========================================================================
  // 7. Distribuição equilibrada de Craques e Pés de Rato
  // =========================================================================
  it('7. Deve distribuir craques e pés de rato equilibradamente (1 por equipe quando viável)', () => {
    const pool: JogadorComMarcacoes[] = [
      { id: 1, nome: 'Guedes', nivel: 10, posicao: 'linha', joga_recuado: false, is_craque: true },
      { id: 2, nome: 'Gabriel', nivel: 9, posicao: 'linha', joga_recuado: false, is_craque: true },
      { id: 3, nome: 'Bigode', nivel: 5, posicao: 'linha', joga_recuado: false, is_pe_de_rato: true },
      { id: 4, nome: 'Apolo', nivel: 5, posicao: 'linha', joga_recuado: false, is_pe_de_rato: true },
      { id: 5, nome: 'Alan', nivel: 7, posicao: 'linha', joga_recuado: false },
      { id: 6, nome: 'Higor', nivel: 7, posicao: 'linha', joga_recuado: true },
      { id: 7, nome: 'Lani', nivel: 8, posicao: 'linha', joga_recuado: true },
      { id: 8, nome: 'Wagner', nivel: 7, posicao: 'linha', joga_recuado: false },
      { id: 9, nome: 'Michel', nivel: 7, posicao: 'linha', joga_recuado: false },
      { id: 10, nome: 'Dieguinho', nivel: 7, posicao: 'linha', joga_recuado: true },
      { id: 11, nome: 'Xan', nivel: 8, posicao: 'goleiro', joga_recuado: false },
      { id: 12, nome: 'Gogo', nivel: 7, posicao: 'goleiro', joga_recuado: false },
    ];

    const res = sorteiarTimesAutomatico(pool, 6); // 2 times de 6
    expect(res.times).toHaveLength(2);

    // Cada time deve receber exatamente 1 craque e 1 pé de rato
    expect(res.times[0].qtdCraques).toBe(1);
    expect(res.times[1].qtdCraques).toBe(1);
    expect(res.times[0].qtdPesDeRato).toBe(1);
    expect(res.times[1].qtdPesDeRato).toBe(1);

    // Goleiros também distribuídos (1 por time)
    expect(res.times[0].qtdGoleiros).toBe(1);
    expect(res.times[1].qtdGoleiros).toBe(1);
  });

  // =========================================================================
  // 8. Tratamento de quantidades incompatíveis de Craques e Pés de Rato
  // =========================================================================
  it('8. Quantidades incompatíveis de craques/pés de rato devem gerar avisos explicativos na interface', () => {
    // 2 times de 6 (12 jogadores) com 3 craques (incompatível: 3 > 2)
    const pool: JogadorComMarcacoes[] = MOCK_REGISTERED_PLAYERS.slice(0, 12).map((j, idx) => ({
      ...j,
      is_craque: idx < 3, // 3 craques para 2 times
      is_pe_de_rato: idx === 11, // 1 pé de rato para 2 times
    }));

    const res = sorteiarTimesAutomatico(pool, 6);
    expect(res.times).toHaveLength(2);

    // Deve ter gerado aviso explicativo de craques excedentes e pé de rato restante
    const temAvisoCraques = res.avisos.some((a) => a.includes('3 craques marcados para 2 times'));
    expect(temAvisoCraques).toBe(true);

    const temAvisoPes = res.avisos.some((a) => a.includes('1 pé(s) de rato distribuído'));
    expect(temAvisoPes).toBe(true);
  });

  // =========================================================================
  // 9. Independência entre Craque/Pé de Rato e Overall
  // =========================================================================
  it('9. A marcação de craque ou pé de rato não altera o Overall permanente e permite atleta OVR alto como pé de rato', () => {
    // Guedes tem nivel 10 permanente, mas foi marcado como Pé de Rato pelo organizador neste evento
    const guedesEvento: JogadorComMarcacoes = {
      ...MOCK_REGISTERED_PLAYERS.find((j) => j.id === 5)!,
      is_pe_de_rato: true,
      is_craque: false,
    };

    // Overall oficial permanece 10
    const ovr = getOfficialOverall(guedesEvento);
    expect(ovr.nivel).toBe(10);
    expect(guedesEvento.is_pe_de_rato).toBe(true);
  });

  // =========================================================================
  // 10. Recálculo das métricas em tempo real na montagem manual
  // =========================================================================
  it('10. O cálculo de métricas de um time recalcula soma, média e marcações em tempo real', () => {
    const timeJogadores: JogadorComMarcacoes[] = [
      { id: 1, nome: 'Jogador 1', nivel: 8, posicao: 'linha', joga_recuado: false, is_craque: true },
      { id: 2, nome: 'Jogador 2', nivel: 6, posicao: 'linha', joga_recuado: false, is_pe_de_rato: true },
      { id: 3, nome: 'Jogador 3', nivel: 7, posicao: 'goleiro', joga_recuado: false },
    ];

    const m = calcularMetricasTime(timeJogadores, 1, 'Time 1');
    expect(m.somaOverall).toBe(14.0); // 8 + 6 (Goleiro isolado, não entra na soma da linha)
    expect(m.mediaOverall).toBe(7.0); // 14 / 2
    expect(m.qtdCraques).toBe(1);
    expect(m.qtdPesDeRato).toBe(1);
    expect(m.qtdGoleiros).toBe(1);

    // Se remover um jogador, recalcula instantaneamente
    const timeReduzido = timeJogadores.slice(0, 2);
    const m2 = calcularMetricasTime(timeReduzido, 1, 'Time 1');
    expect(m2.somaOverall).toBe(14.0); // 8 + 6
    expect(m2.mediaOverall).toBe(7.0); // 14 / 2
    expect(m2.qtdGoleiros).toBe(0);
  });

  // =========================================================================
  // 11. Preservação de marcações e integridade histórica do Overall snapshot
  // =========================================================================
  it('11. Preserva a fotografia histórica do Overall snapshot mesmo que o nível permanente do atleta mude no futuro', () => {
    // Atleta com snapshot histórico salvo no evento anterior
    const atletaHistorico = {
      id: 5,
      nome: 'Guedes',
      nivel: 7, // Nível atual no cadastro futuro
      overall_snapshot: 10, // Snapshot registrado no momento do evento
      posicao: 'linha' as const,
      joga_recuado: false,
    };

    const ovr = getOfficialOverall(atletaHistorico);
    expect(ovr.hasOverall).toBe(true);
    // Deve respeitar a fotografia histórica registrada no evento
    expect(ovr.nivel).toBe(10);
    expect(ovr.ovr).toBe(95);
  });

  // =========================================================================
  // 12. Limpeza de prefixos e sufixos de WhatsApp
  // =========================================================================
  it('12. Deve limpar rigorosamente números, hífens, emojis de dinheiro e símbolos de mensagens de WhatsApp', () => {
    expect(cleanRawPlayerName('01 Higor')).toBe('Higor');
    expect(cleanRawPlayerName('- 02 Diego Borges 🆐🆐💵')).toBe('Diego Borges');
    expect(cleanRawPlayerName('3) João D\'Alessandro 💸')).toBe("João D'Alessandro");
    expect(cleanRawPlayerName('🆐 Caio')).toBe('Caio');
    expect(cleanRawPlayerName('10. André Borges 💴')).toBe('André Borges');
  });
});
