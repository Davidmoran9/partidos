const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
process.env.DATA_FILE = path.join(os.tmpdir(), `gestor-test-${process.pid}.json`);
const { answer } = require('../src/services/assistant');
const Match = require('../src/models/match');

// Deja jugados algunos partidos de Máxima para que haya líder y colista.
Match.byCategory('maxima').slice(0, 3).forEach((m, i) => Match.update(m.id, { status: 'Jugado', homeScore: [3, 0, 2][i], awayScore: [1, 0, 2][i] }));

const ask = (q, cat = 'maxima', last = null) => answer(q, { cat, last });
const text = (q, cat, last) => ask(q, cat, last).text;

test('reglamento: pase, amarillas, artículo, asamblea', () => {
  assert.match(text('¿cuánto cuesta un pase?'), /Pase Senior: \$10/);
  assert.match(text('qué pasa con 4 amarillas'), /Art\. 75/);
  assert.match(text('art 46'), /No presentación/);
  assert.match(text('cuándo es la asamblea'), /miércoles/);
  assert.match(text('cuánto vale ganar un partido'), /Ganado 3 pts/);
});

test('posiciones: todas las formas de preguntar por el líder', () => {
  for (const q of ['¿quién va en primer lugar?', 'quien va primero', 'quien va de lider', 'quién esta de puntero', 'primer puesto']) {
    const t = text(q);
    assert.match(t, /Máxima/, q);
    assert.doesNotMatch(t, /Art\./, q);
  }
});

test('posiciones: último, segundo y puesto de un club', () => {
  assert.match(text('quién va último'), /último de Máxima/i);
  assert.match(text('quien va segundo'), /segundo de Máxima/i);
  assert.match(text('en que puesto esta aucas'), /AUCAS va en el puesto \d+ de Máxima/);
  assert.match(text('cuantos puntos tiene boca jr'), /BOCA JR va en el puesto/);
});

test('tolera errores de escritura en nombres de clubes', () => assert.match(text('que puesto tiene aucass'), /AUCAS/));

test('contexto: preguntas de seguimiento', () => {
  const r1 = ask('quién va primero');
  assert.ok(r1.ctx && r1.ctx.intent === 'position');
  assert.match(text('¿y en Primera?', 'maxima', r1.ctx), /Primera/);
  assert.match(text('¿y el último?', 'maxima', r1.ctx), /último/i);
  const r2 = ask('cuando juega aucas');
  assert.match(text('¿y cómo le fue?', 'maxima', r2.ctx), /AUCAS/);
});

test('partidos, directorio y avance', () => {
  assert.match(text('cuándo juega santos'), /SANTOS FC/);
  assert.match(text('partidos de la fecha 2'), /fecha 2/i);
  assert.match(text('quién es el presidente'), /Carlos Pineda/);
  assert.match(text('cuántos partidos faltan'), /por jugar/);
});

test('nombre ambiguo pregunta cuál', () => assert.ok(ask('cuándo juega seis de diciembre').chips.length >= 2));
test('caja y multas salen de los datos', () => { assert.match(text('cuánto hay en caja'), /Saldo en caja/); assert.match(text('multas pendientes'), /multa/); });
test('guías de uso', () => { assert.match(text('cómo registro un resultado'), /Vocalía/); assert.match(text('como le hago para firmar'), /Firmar el acta/); });
test('fuera de tema ofrece sugerencias', () => assert.ok(ask('receta de ceviche', '').chips.length > 0));
test('no rompe con texto vacío ni larguísimo', () => { assert.ok(answer('').text); assert.ok(answer('a'.repeat(5000)).text); });
