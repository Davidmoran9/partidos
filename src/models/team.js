const { collection } = require('../db/store');
const players = require('./player');
const matches = require('./match');

const col = collection('teams');

module.exports = {
  all: () => col.list(),
  find: col.find,
  byCategory: slug => (slug === 'todas' ? col.list() : col.where(t => t.category === slug)),
  map: () => Object.fromEntries(col.list().map(t => [t.id, t])),
  create: data => col.insert(data, 'team'),
  update: col.update,
  // Eliminar un club elimina sus jugadores y partidos: se hace explícito aquí, no en el controlador.
  remove(id) {
    players.removeByTeam(id);
    matches.removeByTeam(id);
    return col.remove(id);
  }
};
