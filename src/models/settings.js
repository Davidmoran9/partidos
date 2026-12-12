const { load, save, replaceAll } = require('../db/store');
const { rulesText } = require('../db/seed');

module.exports = {
  get: () => load().settings,
  setRules(text) { load().settings.rules = text; save(); },
  restoreRules() { load().settings.rules = rulesText; save(); },
  snapshot: () => load(),
  restore(data) {
    const need = ['settings', 'teams', 'players', 'matches', 'sanctions', 'transactions'];
    if (!data || need.some(k => !(k in data))) throw new Error('El archivo no es un respaldo válido de Gestor Pro.');
    if (!Array.isArray(data.documents)) data.documents = [];
    replaceAll(data);
  }
};
