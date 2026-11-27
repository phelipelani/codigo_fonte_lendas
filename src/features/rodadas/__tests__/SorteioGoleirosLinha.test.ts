// Arquivo: src/features/rodadas/__tests__/SorteioGoleirosLinha.test.ts
import { describe, it, expect } from 'vitest';
import {
  sorteiarTimesAutomatico,
  calcularMetricasTime,
  getPosicaoOficial,
  isGoleiro,
  isJogadorLinha,
  type JogadorComMarcacoes,
} from '../utils/sorteioAutomatico';

// Mock de gerador de jogadores para testes precisos
function criarGoleiro(id: number, nome: string, nivel = 8): JogadorComMarcacoes {
  return {
    id,
    nome,
    posicao: 'goleiro',
    nivel,
    joga_recuado: false,
    foto_url: null,
  };
}

function criarJogadorLinha(
  id: number,
  nome: string,
  nivel = 7,
  extras?: { is_craque?: boolean; is_pe_de_rato?: boolean; joga_recuado?: boolean }
): JogadorComMarcacoes {
  return {
    id,
    nome,
    posicao: 'linha',
    nivel,
    joga_recuado: !!extras?.joga_recuado,
    is_craque: !!extras?.is_craque,
    is_pe_de_rato: !!extras?.is_pe_de_rato,
    foto_url: null,
  };
}

describe('FUTLENDAS — Regras Oficiais de Sorteio de Goleiros e Jogadores de Linha', () => {
  // =========================================================================
  // 1. Quatro times e quatro goleiros (G = N)
  // =========================================================================
  it('1. Quatro times e quatro goleiros: um goleiro por equipe, distribuído separadamente', () => {
    const goleiros = [
      criarGoleiro(1, 'Goleiro 1', 8),
      criarGoleiro(2, 'Goleiro 2', 7),
      criarGoleiro(3, 'Goleiro 3', 8),
      criarGoleiro(4, 'Goleiro 4', 9),
    ];
    const linhas = Array.from({ length: 16 }, (_, i) =>
      criarJogadorLinha(10 + i, `Linha ${i + 1}`, 6 + (i % 4))
    );

    const resultado = sorteiarTimesAutomatico([...goleiros, ...linhas], 5, 4);

    expect(resultado.times).toHaveLength(4);

    // Cada time deve ter exatamente 1 goleiro e 4 de linha
    resultado.times.forEach((t) => {
      expect(t.qtdGoleiros).toBe(1);
      expect(t.goleiro).not.toBeNull();
      expect(t.goleiro?.posicao).toBe('goleiro');
      expect(t.goleiro?.posicao_efetiva).toBe('goleiro');

      expect(t.linha).toHaveLength(4);
      t.linha.forEach((j) => {
        expect(j.posicao).toBe('linha');
        expect(j.posicao_efetiva).toBe('linha');
      });
    });

    // Nenhum goleiro ficou sem alocação
    expect(resultado.goleirosNaoAlocados).toHaveLength(0);
  });

  // =========================================================================
  // 2. Dois times e dois goleiros (G = N)
  // =========================================================================
  it('2. Dois times e dois goleiros: um goleiro por equipe', () => {
    const goleiros = [
      criarGoleiro(1, 'Xan', 8),
      criarGoleiro(2, 'Gogo', 7),
    ];
    const linhas = Array.from({ length: 8 }, (_, i) =>
      criarJogadorLinha(10 + i, `Atleta Linha ${i + 1}`, 7)
    );

    const resultado = sorteiarTimesAutomatico([...goleiros, ...linhas], 5, 2);

    expect(resultado.times).toHaveLength(2);
    expect(resultado.times[0].qtdGoleiros).toBe(1);
    expect(resultado.times[1].qtdGoleiros).toBe(1);
    expect(resultado.times[0].linha).toHaveLength(4);
    expect(resultado.times[1].linha).toHaveLength(4);
    expect(resultado.goleirosNaoAlocados).toHaveLength(0);
  });

  // =========================================================================
  // 3. Quatro times e dois goleiros (G != N, G < N)
  // =========================================================================
  it('3. Quatro times e dois goleiros: nenhum goleiro alocado automaticamente', () => {
    const goleiros = [
      criarGoleiro(1, 'Goleiro A', 8),
      criarGoleiro(2, 'Goleiro B', 7),
    ];
    const linhas = Array.from({ length: 16 }, (_, i) =>
      criarJogadorLinha(10 + i, `Linha ${i + 1}`, 7)
    );

    const resultado = sorteiarTimesAutomatico([...goleiros, ...linhas], 5, 4);

    expect(resultado.times).toHaveLength(4);

    // Regra mandatória Cenário B: Goleiros NÃO são distribuídos automaticamente
    resultado.times.forEach((t) => {
      expect(t.qtdGoleiros).toBe(0);
      expect(t.goleiro).toBeNull();
      // Não substitui vagas de linha por goleiros
      expect(t.linha).toHaveLength(4);
      t.linha.forEach((j) => {
        expect(j.posicao).toBe('linha');
      });
    });

    // Os 2 goleiros ficam preservados em goleirosNaoAlocados
    expect(resultado.goleirosNaoAlocados).toHaveLength(2);
    expect(resultado.goleirosNaoAlocados.map((g) => g.id)).toEqual([1, 2]);

    // Aviso explícito exibido
    const temAviso = resultado.avisos.some(
      (a) => a.includes('2 goleiro(s) disponível(is) para 4 equipes') && a.includes('nenhum goleiro foi alocado')
    );
    expect(temAviso).toBe(true);
  });

  // =========================================================================
  // 4. Quatro times e cinco goleiros (G != N, G > N)
  // =========================================================================
  it('4. Quatro times e cinco goleiros: nenhum goleiro alocado automaticamente', () => {
    const goleiros = [
      criarGoleiro(1, 'Gol 1', 8),
      criarGoleiro(2, 'Gol 2', 7),
      criarGoleiro(3, 'Gol 3', 8),
      criarGoleiro(4, 'Gol 4', 9),
      criarGoleiro(5, 'Gol 5', 7),
    ];
    const linhas = Array.from({ length: 16 }, (_, i) =>
      criarJogadorLinha(10 + i, `Linha ${i + 1}`, 7)
    );

    const resultado = sorteiarTimesAutomatico([...goleiros, ...linhas], 5, 4);

    expect(resultado.times).toHaveLength(4);

    // Nenhum goleiro alocado e NENHUM goleiro colocado em vaga de linha
    resultado.times.forEach((t) => {
      expect(t.qtdGoleiros).toBe(0);
      expect(t.goleiro).toBeNull();
      expect(t.linha).toHaveLength(4);
      t.linha.forEach((j) => {
        expect(j.posicao).not.toBe('goleiro');
      });
    });

    // Todos os 5 goleiros preservados para atribuição manual
    expect(resultado.goleirosNaoAlocados).toHaveLength(5);
  });

  // =========================================================================
  // 5. Nenhum goleiro disponível
  // =========================================================================
  it('5. Nenhum goleiro disponível: times de linha formados e aviso gerado', () => {
    const linhas = Array.from({ length: 16 }, (_, i) =>
      criarJogadorLinha(10 + i, `Linha ${i + 1}`, 7)
    );

    const resultado = sorteiarTimesAutomatico(linhas, 5, 4);

    expect(resultado.times).toHaveLength(4);
    resultado.times.forEach((t) => {
      expect(t.qtdGoleiros).toBe(0);
      expect(t.goleiro).toBeNull();
      expect(t.linha).toHaveLength(4);
    });

    expect(resultado.goleirosNaoAlocados).toHaveLength(0);
    const temAviso = resultado.avisos.some((a) => a.includes('Nenhum goleiro disponível para as 4 equipes'));
    expect(temAviso).toBe(true);
  });

  // =========================================================================
  // 6. Nenhum jogador de linha disponível
  // =========================================================================
  it('6. Nenhum jogador de linha disponível: não quebra e emite aviso explicativo', () => {
    const goleiros = [
      criarGoleiro(1, 'Gol A', 8),
      criarGoleiro(2, 'Gol B', 7),
    ];

    const resultado = sorteiarTimesAutomatico(goleiros, 5, 2);

    expect(resultado.times).toHaveLength(2);
    resultado.times.forEach((t) => {
      expect(t.linha).toHaveLength(0);
      expect(t.somaOverall).toBe(0);
      expect(t.mediaOverall).toBe(0);
    });

    const temAviso = resultado.avisos.some((a) => a.includes('Nenhum jogador de linha disponível'));
    expect(temAviso).toBe(true);
  });

  // =========================================================================
  // 7. Impedir que um goleiro entre no conjunto de candidatos a jogador de linha
  // =========================================================================
  it('7. Impedir que um goleiro entre no conjunto de candidatos a jogador de linha', () => {
    const goleiro = criarGoleiro(1, 'Alisson', 9);
    const linha = criarJogadorLinha(2, 'Neymar', 10);

    expect(isGoleiro(goleiro)).toBe(true);
    expect(isJogadorLinha(goleiro)).toBe(false);
    expect(getPosicaoOficial(goleiro)).toBe('goleiro');

    expect(isGoleiro(linha)).toBe(false);
    expect(isJogadorLinha(linha)).toBe(true);
    expect(getPosicaoOficial(linha)).toBe('linha');

    // Com 2 times e 3 goleiros (excedente), o 3º goleiro NUNCA vira jogador de linha
    const pool = [
      criarGoleiro(1, 'G1', 8),
      criarGoleiro(2, 'G2', 8),
      criarGoleiro(3, 'G3 (excedente)', 8),
      ...Array.from({ length: 8 }, (_, i) => criarJogadorLinha(10 + i, `L${i}`, 7)),
    ];

    const resultado = sorteiarTimesAutomatico(pool, 5, 2);

    // Como G (3) != N (2), NENHUM goleiro entra nas equipes
    resultado.times.forEach((t) => {
      t.jogadores.forEach((j) => {
        expect(j.posicao).not.toBe('goleiro');
      });
    });
    expect(resultado.goleirosNaoAlocados).toHaveLength(3);
  });

  // =========================================================================
  // 8. Impedir a duplicação de um jogador entre posições ou equipes
  // =========================================================================
  it('8. Impedir a duplicação de um jogador entre posições ou equipes', () => {
    // Input com o mesmo jogador duplicado
    const pool = [
      criarGoleiro(1, 'Goleiro Único', 8),
      criarGoleiro(1, 'Goleiro Único Repetido', 8), // ID duplicado
      criarGoleiro(2, 'Goleiro Dois', 8),
      ...Array.from({ length: 8 }, (_, i) => criarJogadorLinha(10 + i, `Linha ${i}`, 7)),
    ];

    const resultado = sorteiarTimesAutomatico(pool, 5, 2);

    const todosIdsAlocados = resultado.times.flatMap((t) => t.jogadores.map((j) => j.id));
    expect(new Set(todosIdsAlocados).size).toBe(todosIdsAlocados.length);
    expect(todosIdsAlocados.filter((id) => id === 1)).toHaveLength(1);
  });

  // =========================================================================
  // 9. Garantir que os indicadores de Overall da linha não incluam goleiros
  // =========================================================================
  it('9. Garantir que os indicadores de Overall da linha não incluam goleiros', () => {
    const jogadoresDoTime: JogadorComMarcacoes[] = [
      criarGoleiro(1, 'Goleiro Muralha', 10), // OVR 10
      criarJogadorLinha(2, 'Zagueiro', 8),    // OVR 8
      criarJogadorLinha(3, 'Meia', 7),        // OVR 7
      criarJogadorLinha(4, 'Atacante', 6),    // OVR 6
    ];

    const m = calcularMetricasTime(jogadoresDoTime, 1, 'Time 1');

    // Linha tem niveis: 8, 7, 6 -> Soma = 21.0, Média = 21 / 3 = 7.0
    // Se incluísse o goleiro (10), a soma seria 31 e a média 7.75. NÃO DEVE INCLUIR!
    expect(m.somaOverall).toBe(21.0);
    expect(m.mediaOverall).toBe(7.0);
    expect(m.somaOverallLinha).toBe(21.0);
    expect(m.mediaOverallLinha).toBe(7.0);
    expect(m.qtdGoleiros).toBe(1);
  });

  // =========================================================================
  // 10. Garantir o mesmo comportamento no sorteio automático e na montagem manual
  // =========================================================================
  it('10. Garantir que o mesmo comportamento seja respeitado no sorteio automático e na montagem manual', () => {
    // No cálculo de métricas utilizado pela montagem manual, a soma e média também consideram apenas a linha
    const timeManualJogadores: JogadorComMarcacoes[] = [
      criarGoleiro(99, 'Goleiro Manual', 9),
      criarJogadorLinha(100, 'Linha Manual 1', 8),
      criarJogadorLinha(101, 'Linha Manual 2', 6),
    ];

    const metricas = calcularMetricasTime(timeManualJogadores, 1, 'Time Manual');
    expect(metricas.somaOverall).toBe(14.0); // 8 + 6
    expect(metricas.mediaOverall).toBe(7.0); // 14 / 2
    expect(metricas.qtdGoleiros).toBe(1);
    expect(metricas.linha).toHaveLength(2);
    expect(metricas.goleiro?.id).toBe(99);
  });

  // =========================================================================
  // 11. Cenário real: 4 times, 5 atletas por time, 20 jogadores de linha e 2 goleiros
  // =========================================================================
  it('11. Sorteio com 4 times de 5 atletas: sem goleiro alocado (Cenário B), aloca exatamente 5 atletas de linha por equipe', () => {
    const goleiros = [
      criarGoleiro(1, 'Alex', 8),
      criarGoleiro(2, 'Xan', 8),
    ];
    // 20 jogadores de linha (exatamente 4 times x 5)
    const linhas = Array.from({ length: 20 }, (_, i) =>
      criarJogadorLinha(10 + i, `Linha ${i + 1}`, 7 + (i % 3))
    );

    // Configuração oficial: 5 atletas por time, 4 equipes
    const resultado = sorteiarTimesAutomatico([...goleiros, ...linhas], 5, 4);

    expect(resultado.times).toHaveLength(4);

    // CADA equipe DEVE ter exatamente 5 atletas (jogadores de linha)
    resultado.times.forEach((t) => {
      expect(t.jogadores).toHaveLength(5);
      expect(t.linha).toHaveLength(5);
      expect(t.qtdGoleiros).toBe(0);
      expect(t.goleiro).toBeNull();
    });

    // Zero sobras de linha: todos os 20 atletas foram alocados
    const sobrasLinha = resultado.sobras.filter((s) => isJogadorLinha(s));
    expect(sobrasLinha).toHaveLength(0);

    // Os 2 goleiros ficam disponíveis em lista separada (Cenário B)
    expect(resultado.goleirosNaoAlocados).toHaveLength(2);
  });
});
