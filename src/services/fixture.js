// Calendario "todos contra todos" por el método del círculo.
// Con número impar de equipos agrega un descanso (bye) por fecha, y nadie descansa dos veces antes que otro.
function roundRobin(teamIds) {
  const list = [...teamIds];
  if (list.length < 2) return [];
  if (list.length % 2) list.push(null);
  const n = list.length;
  const rounds = [];
  for (let r = 0; r < n - 1; r++) {
    const pairs = [];
    let bye = null;
    for (let i = 0; i < n / 2; i++) {
      const a = list[i];
      const b = list[n - 1 - i];
      if (a === null || b === null) { bye = a || b; continue; }
      // alterna la localía para que nadie juegue siempre de local
      pairs.push((r + i) % 2 === 0 ? [a, b] : [b, a]);
    }
    rounds.push({ number: r + 1, pairs, bye });
    list.splice(1, 0, list.pop());
  }
  return rounds;
}

function validate(rounds, teamIds) {
  const seen = new Set();
  const problems = [];
  rounds.forEach(r => {
    const inRound = new Set();
    r.pairs.forEach(([a, b]) => {
      [a, b].forEach(t => { if (inRound.has(t)) problems.push(`Fecha ${r.number}: ${t} juega dos veces`); inRound.add(t); });
      const k = [a, b].sort().join('|');
      if (seen.has(k)) problems.push(`Cruce repetido ${k}`);
      seen.add(k);
    });
  });
  const expected = (teamIds.length * (teamIds.length - 1)) / 2;
  if (seen.size !== expected) problems.push(`Se esperaban ${expected} cruces y hay ${seen.size}`);
  return problems;
}

module.exports = { roundRobin, validate };
