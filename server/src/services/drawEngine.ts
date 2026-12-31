import { randomInt } from 'node:crypto';

export const MIN_PARTICIPANTS = 3;

export interface DrawPair {
  giverId: string;
  receiverId: string;
}

/**
 * Generates a cryptographically secure cyclic derangement using Sattolo's algorithm.
 *
 * Guarantees for n >= 3 unique participants:
 * 1. Nobody draws themselves (giverId !== receiverId).
 * 2. Every participant gives to exactly one person and receives from exactly one person.
 * 3. Forms a single closed cycle (eliminating isolated 2-person mutual swaps A <-> B).
 * 4. Runs in strictly O(n) time with uniform probability 1 / (n - 1)! over all n-cycles.
 */
export function generateDerangement(participantIds: readonly string[]): DrawPair[] {
  if (participantIds.length < MIN_PARTICIPANTS) {
    throw new Error(
      `O sorteio exige no mínimo ${MIN_PARTICIPANTS} participantes (recebido: ${participantIds.length}).`
    );
  }

  const uniqueIds = new Set(participantIds);
  if (uniqueIds.size !== participantIds.length) {
    throw new Error('A lista de participantes contém identificadores duplicados.');
  }

  if (participantIds.some((id) => !id || typeof id !== 'string')) {
    throw new Error('Todos os participantes precisam ter um identificador válido.');
  }

  const shuffled = [...participantIds];

  // Fisher-Yates shuffle with CSPRNG to randomize cycle order uniformly.
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = randomInt(0, i + 1);
    const temp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = temp;
  }

  // Link each element to the next in the ring: guarantees a single Hamiltonian cycle.
  const pairs: DrawPair[] = shuffled.map((giverId, index) => ({
    giverId,
    receiverId: shuffled[(index + 1) % shuffled.length],
  }));

  validateDraw(participantIds, pairs);

  return pairs;
}

/**
 * Strictly verifies all Secret Santa integrity invariants.
 */
export function validateDraw(
  participantIds: readonly string[],
  pairs: readonly DrawPair[]
): void {
  const expected = new Set(participantIds);

  if (pairs.length !== expected.size) {
    throw new Error('Inconsistência no sorteio: quantidade de pares difere do número de participantes.');
  }

  const givers = new Set<string>();
  const receivers = new Set<string>();

  for (const { giverId, receiverId } of pairs) {
    if (!expected.has(giverId) || !expected.has(receiverId)) {
      throw new Error('Inconsistência no sorteio: participante desconhecido nos pares gerados.');
    }

    if (giverId === receiverId) {
      throw new Error('Inconsistência no sorteio: um participante tirou a si mesmo.');
    }

    if (givers.has(giverId)) {
      throw new Error('Inconsistência no sorteio: um participante foi sorteado como remetente mais de uma vez.');
    }

    if (receivers.has(receiverId)) {
      throw new Error('Inconsistência no sorteio: um participante foi sorteado como destinatário mais de uma vez.');
    }

    givers.add(giverId);
    receivers.add(receiverId);
  }
}
