import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import { generateDerangement, MIN_PARTICIPANTS, validateDraw } from './drawEngine.js';

describe('drawEngine', () => {
  it('rejeita grupos com menos de 3 participantes', () => {
    assert.throws(() => generateDerangement([]), /mínimo 3/);
    assert.throws(() => generateDerangement(['u1']), /mínimo 3/);
    assert.throws(() => generateDerangement(['u1', 'u2']), /mínimo 3/);
    assert.equal(MIN_PARTICIPANTS, 3);
  });

  it('rejeita IDs duplicados ou inválidos', () => {
    assert.throws(() => generateDerangement(['u1', 'u2', 'u1']), /duplicados/);
    assert.throws(() => generateDerangement(['u1', '', 'u3']), /válido/);
  });

  it('gera derangements válidos sem auto-sorteio nem trocas mútuas em 5.000 execuções', () => {
    const sizes = [3, 4, 5, 10, 25];

    for (const size of sizes) {
      const participants = Array.from({ length: size }, (_, i) => `user-${i + 1}`);

      for (let run = 0; run < 1000; run++) {
        const pairs = generateDerangement(participants);
        validateDraw(participants, pairs);

        const matchMap = new Map(pairs.map((p) => [p.giverId, p.receiverId]));

        // Nobody draws themselves and no 2-person cycles exist
        for (const p of participants) {
          const receiver = matchMap.get(p)!;
          assert.notEqual(receiver, p, 'Participante não pode tirar a si mesmo');
          assert.notEqual(
            matchMap.get(receiver),
            p,
            'Não deve haver troca mútua direta (ciclo de tamanho 2)'
          );
        }

        // Single Hamiltonian cycle check
        let visited = 0;
        let current = participants[0];
        const seen = new Set<string>();
        while (!seen.has(current)) {
          seen.add(current);
          current = matchMap.get(current)!;
          visited++;
        }
        assert.equal(visited, size, 'Todos devem estar conectados em um único ciclo');
      }
    }
  });

  it('produz todos os ciclos possíveis para 3 participantes com distribuição equilibrada', () => {
    const participants = ['A', 'B', 'C'];
    const counts: Record<string, number> = {
      'A->B->C': 0,
      'A->C->B': 0,
    };

    const totalRuns = 2000;
    for (let i = 0; i < totalRuns; i++) {
      const pairs = generateDerangement(participants);
      const map = new Map(pairs.map((p) => [p.giverId, p.receiverId]));
      const second = map.get('A')!;
      const third = map.get(second)!;
      const key = `A->${second}->${third}`;
      assert.ok(key in counts, `Ciclo inesperado: ${key}`);
      counts[key]++;
    }

    assert.ok(counts['A->B->C'] > 850 && counts['A->B->C'] < 1150);
    assert.ok(counts['A->C->B'] > 850 && counts['A->C->B'] < 1150);
  });

  it('validateDraw detecta pares corrompidos', () => {
    assert.throws(() =>
      validateDraw(
        ['A', 'B', 'C'],
        [
          { giverId: 'A', receiverId: 'A' },
          { giverId: 'B', receiverId: 'C' },
          { giverId: 'C', receiverId: 'B' },
        ]
      )
    );

    assert.throws(() =>
      validateDraw(
        ['A', 'B', 'C'],
        [
          { giverId: 'A', receiverId: 'B' },
          { giverId: 'B', receiverId: 'B' },
          { giverId: 'C', receiverId: 'A' },
        ]
      )
    );
  });
});
