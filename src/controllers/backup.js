const Settings = require('../models/settings');
const store = require('../db/store');

exports.index = (req, res) => {
  const d = Settings.snapshot();
  res.page('backup', { title: 'Respaldo', section: 'backup', counts: { equipos: d.teams.length, jugadores: d.players.length, partidos: d.matches.length, documentos: d.documents.length } });
};

exports.download = (req, res) => {
  const stamp = new Date().toISOString().slice(0, 10);
  res.set({ 'Content-Type': 'application/json; charset=utf-8', 'Content-Disposition': `attachment; filename="respaldo-el-mirador-${stamp}.json"` });
  res.send(JSON.stringify(Settings.snapshot(), null, 1));
};

exports.restore = (req, res) => {
  try {
    Settings.restore(JSON.parse(String(req.body.data || '')));
    res.flash('Respaldo restaurado correctamente.');
  } catch (e) {
    res.flash(e instanceof SyntaxError ? 'El archivo no es un JSON válido.' : e.message, 'bad');
  }
  res.redirect('/respaldo');
};

exports.reset = (req, res) => {
  if (req.body.confirmar !== 'RESTABLECER') {
    res.flash('Escribe RESTABLECER para confirmar.', 'bad');
    return res.redirect('/respaldo');
  }
  store.reset();
  res.flash('Datos restablecidos a los de ejemplo.');
  res.redirect('/respaldo');
};
