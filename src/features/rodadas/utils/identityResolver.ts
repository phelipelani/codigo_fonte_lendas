// Arquivo: src/features/rodadas/utils/identityResolver.ts
//
// Utilitário de resolução de identidade permanente e deduplicação de participantes
// para o módulo de Rachões do FutLendas.

import { Jogador } from '@/@types';

export interface AmbiguousMatch {
  rawInput: string;
  cleanedName: string;
  candidates: Jogador[];
}

export interface ResolutionResult {
  matched: Jogador[];
  ambiguous: AmbiguousMatch[];
  unmatched: string[];
  duplicatedIgnored: string[];
}

/**
 * Remove acentuação e converte para minúsculas normalizadas
 */
export function normalizeText(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Limpa uma linha crua do WhatsApp ou lista de presença,
 * removendo prefixos de ordem (ex: "01", "- 2)"), emojis, símbolos e sufixos financeiros.
 * Ex: "01 Gabriel Santana 🆐🆐💸" -> "Gabriel Santana"
 */
export function cleanRawPlayerName(rawLine: string): string {
  if (!rawLine) return '';

  // Remove caracteres que não sejam letras no início (números, hífens, parênteses, emojis)
  let cleaned = rawLine.replace(/^[^\p{L}]+/u, '');

  // Remove símbolos, emojis e caracteres especiais no fim da linha
  cleaned = cleaned.replace(/[^\p{L}\p{N}.'\- ]+$/u, '');

  // Remove emojis residuais internos conhecidos de listas (ex: 🆐, 💸, 💵, 💴)
  cleaned = cleaned.replace(/[\p{Extended_Pictographic}\u200d\uFE0F]/gu, '');

  // Normaliza espaços múltiplos
  return cleaned.replace(/\s+/g, ' ').trim();
}

/**
 * Resolve a identidade dos participantes contra a base de atletas permanentes.
 *
 * Princípios do requisito:
 * 1. Cada participante é associado ao ID permanente (jogador.id).
 * 2. Variações como "Gabriel Santana", "Gabriel S.", "Santana" mapeiam para o mesmo atleta.
 * 3. Nomes ambíguos NÃO são associados automaticamente.
 * 4. Não cria cadastro permanente novo silenciosamente.
 * 5. Impede que a mesma identidade (jogador.id) apareça mais de uma vez.
 */
export function resolveParticipants(
  rawLines: string[],
  registeredPlayers: Jogador[]
): ResolutionResult {
  const matched: Jogador[] = [];
  const ambiguous: AmbiguousMatch[] = [];
  const unmatched: string[] = [];
  const duplicatedIgnored: string[] = [];

  const matchedIds = new Set<number>();

  for (const raw of rawLines) {
    const cleaned = cleanRawPlayerName(raw);
    if (!cleaned) continue;

    const normInput = normalizeText(cleaned);
    if (!normInput) continue;

    // 1. Tenta Match Exato (após normalização de acentos e case)
    const exactMatches = registeredPlayers.filter(
      (j) => normalizeText(j.nome) === normInput
    );

    if (exactMatches.length === 1) {
      const player = exactMatches[0];
      if (matchedIds.has(player.id)) {
        duplicatedIgnored.push(`${cleaned} (ID ${player.id} já adicionado)`);
      } else {
        matchedIds.add(player.id);
        matched.push(player);
      }
      continue;
    }

    if (exactMatches.length > 1) {
      ambiguous.push({
        rawInput: raw,
        cleanedName: cleaned,
        candidates: exactMatches,
      });
      continue;
    }

    // 2. Tenta Match Parcial / Substring / Abreviação (ex: "Gabriel S" -> "Gabriel Santana")
    const partialCandidates = registeredPlayers.filter((j) => {
      const normPlayer = normalizeText(j.nome);

      // Se um contém o outro
      if (normPlayer.includes(normInput) || normInput.includes(normPlayer)) {
        return true;
      }

      // Se coincide o primeiro nome e a inicial do segundo (ex: "Gabriel S." e "Gabriel Santana")
      const inputParts = normInput.split(' ');
      const playerParts = normPlayer.split(' ');

      if (inputParts.length >= 2 && playerParts.length >= 2) {
        const sameFirstName = inputParts[0] === playerParts[0];
        const sameSecondInitial = playerParts[1].startsWith(inputParts[1][0]);
        if (sameFirstName && sameSecondInitial) {
          return true;
        }
      }

      return false;
    });

    if (partialCandidates.length === 1) {
      const player = partialCandidates[0];
      if (matchedIds.has(player.id)) {
        duplicatedIgnored.push(`${cleaned} (ID ${player.id} já adicionado)`);
      } else {
        matchedIds.add(player.id);
        matched.push(player);
      }
    } else if (partialCandidates.length > 1) {
      ambiguous.push({
        rawInput: raw,
        cleanedName: cleaned,
        candidates: partialCandidates,
      });
    } else {
      unmatched.push(cleaned);
    }
  }

  return {
    matched,
    ambiguous,
    unmatched,
    duplicatedIgnored,
  };
}
