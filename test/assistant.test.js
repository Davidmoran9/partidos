const test = require('node:test');
const assert = require('node:assert');
const os = require('os');
const path = require('path');
process.env.DATA_FILE = path.join(os.tmpdir(), `gestor-test-${process.pid}.json`);
const { answer } = require('../src/services/assistant');

const ask = (q, cat = 'maxima') => answer(q, { cat }).text;

test('responde precios del reglamento (pase)', () => assert.match(ask('¿cuánto cuesta un pase?'), /Pase Senior: \$10/));
test('4 amarillas = suspensión (Art. 75)', () => assert.match(ask('qué pasa con 4 amarillas'), /Art\. 75/));
test('busca un artículo por número', () => assert.match(ask('art 46'), /No presentación/));
test('asamblea no se confunde con un partido', () => assert.match(ask('cuándo es la asamblea'), /miércoles/));
test('próximo partido de un club por nombre parcial', () => assert.match(ask('cuándo juega santos'), /SANTOS FC/));
test('nombre ambiguo pregunta cuál', () => assert.ok(answer('cuándo juega seis de diciembre', { cat: 'maxima' }).chips.length >= 2));
test('caja y multas salen de los datos', () => { assert.match(ask('cuánto hay en caja'), /Saldo en caja/); assert.match(ask('multas pendientes'), /multa/); });
test('guía de uso', () => assert.match(ask('cómo registro un resultado'), /Vocalía/));
test('fuera de tema ofrece sugerencias', () => assert.ok(answer('receta de ceviche', {}).chips.length > 0));
test('no rompe con texto vacío ni larguísimo', () => { assert.ok(answer('').text); assert.ok(answer('a'.repeat(5000)).text); });
