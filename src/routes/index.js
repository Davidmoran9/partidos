const express = require('express');
const r = express.Router();

const dashboard = require('../controllers/dashboard');
const standings = require('../controllers/standings');
const matches = require('../controllers/matches');
const vocalia = require('../controllers/vocalia');
const teams = require('../controllers/teams');
const players = require('../controllers/players');
const sanctions = require('../controllers/sanctions');
const treasury = require('../controllers/treasury');
const documents = require('../controllers/documents');
const rules = require('../controllers/rules');
const backup = require('../controllers/backup');
const tv = require('../controllers/tv');
const assistant = require('../controllers/assistant');

r.get('/salud', (req, res) => res.json({ ok: true, hora: new Date().toISOString() }));

r.get('/en-vivo', tv.index);
r.get('/buscar', tv.search);
r.get('/asistente', assistant.ask);
r.get('/asistente/sugerencias', assistant.chips);

r.get('/', dashboard.index);
r.get('/posiciones', standings.index);

r.get('/partidos', matches.index);
r.get('/partidos/nuevo', matches.newForm);
r.post('/partidos', matches.create);
r.post('/partidos/generar', matches.regenerate);
r.get('/partidos/:id/editar', matches.editForm);
r.post('/partidos/:id', matches.update);
r.post('/partidos/:id/eliminar', matches.remove);

r.get('/vocalia', vocalia.index);
r.get('/vocalia/:id', vocalia.show);
r.post('/vocalia/:id', vocalia.save);

r.get('/equipos', teams.index);
r.get('/equipos/nuevo', teams.newForm);
r.post('/equipos', teams.create);
r.get('/equipos/:id', teams.show);
r.get('/equipos/:id/editar', teams.editForm);
r.post('/equipos/:id', teams.update);
r.post('/equipos/:id/eliminar', teams.remove);

r.get('/jugadores', players.index);
r.get('/jugadores/nuevo', players.newForm);
r.post('/jugadores', players.create);
r.get('/jugadores/:id/editar', players.editForm);
r.post('/jugadores/:id', players.update);
r.post('/jugadores/:id/eliminar', players.remove);

r.get('/goleadores', players.scorers);
r.post('/goleadores/agregar', players.addScorer);
r.post('/goleadores/:id/ajustar', players.adjustGoals);

r.get('/sanciones', sanctions.index);
r.get('/sanciones/nueva', sanctions.newForm);
r.post('/sanciones', sanctions.create);
r.post('/sanciones/:id/pago', sanctions.togglePaid);
r.post('/sanciones/:id/eliminar', sanctions.remove);

r.get('/tesoreria', treasury.index);
r.post('/tesoreria', treasury.create);
r.post('/tesoreria/:id/eliminar', treasury.remove);

r.get('/documentos', documents.index);
r.post('/documentos', documents.create);
r.get('/documentos/:id', documents.show);
r.post('/documentos/:id/eliminar', documents.remove);

r.get('/reglamento', rules.index);
r.get('/reglamento/editar', rules.editForm);
r.post('/reglamento', rules.save);
r.post('/reglamento/restaurar', rules.restore);

r.get('/respaldo', backup.index);
r.get('/respaldo/descargar', backup.download);
r.post('/respaldo/restaurar', backup.restore);
r.post('/respaldo/restablecer', backup.reset);

module.exports = r;
