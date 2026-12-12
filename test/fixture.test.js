const test = require('node:test');
const assert = require('node:assert');
const { roundRobin, validate } = require('../src/services/fixture');

for (const n of [11, 12, 15]) {
  test(`calendario de ${n} equipos: sin cruces repetidos ni equipos duplicados por fecha`, () => {
    const ids = Array.from({ length: n }, (_, i) => `t${i + 1}`);
    const rounds = roundRobin(ids);
    assert.deepStrictEqual(validate(rounds, ids), []);
    assert.strictEqual(rounds.length, n % 2 ? n : n - 1);
  });
}

test('con número impar cada equipo descansa exactamente una vez', () => {
  const ids = Array.from({ length: 15 }, (_, i) => `t${i + 1}`);
  const byes = roundRobin(ids).map(r => r.bye);
  assert.strictEqual(new Set(byes).size, 15);
});
