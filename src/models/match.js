const { collection, load, save } = require('../db/store');
const { makeMatches, blankMatch } = require('../db/seed');
const { roundRobin } = require('../services/fixture');

const col = collection('matches');

const isPlayed = m => (m.status === 'Jugado' || m.status === 'Walkover') && m.homeScore !== null && m.awayScore !== null;

module.exports = {
  all: () => col.list(),
  find: col.find,
  isPlayed,
  byCategory: slug => (slug === 'todas' ? col.list() : col.where(m => m.category === slug)),
  rounds(slug) {
    return [...new Set(this.byCategory(slug).map(m => m.round))].sort((a, b) => a - b);
  },
  create: data => col.insert(blankMatch(data), 'm'),
  update: (id, patch) => col.update(id, Object.assign({}, patch, { updatedAt: new Date().toISOString() })),
  remove: col.remove,
  removeByTeam: teamId => col.removeWhere(m => m.homeTeamId === teamId || m.awayTeamId === teamId),

  // Equipos de la categoría que descansan en una fecha (no aparecen en ningún partido de ella).
  byeTeams(slug, round, teamIds) {
    const playing = new Set();
    col.where(m => m.category === slug && m.round === round).forEach(m => { playing.add(m.homeTeamId); playing.add(m.awayTeamId); });
    return teamIds.filter(id => !playing.has(id));
  },

  // Regenera el calendario de una categoría. Los partidos ya jugados se conservan.
  regenerate(slug, teamIds) {
    const d = load();
    const kept = d.matches.filter(m => m.category === slug && m.status !== 'Programado');
    const keptPairs = new Set(kept.map(m => [m.homeTeamId, m.awayTeamId].sort().join('|')));
    d.matches = d.matches.filter(m => m.category !== slug || m.status !== 'Programado');
    let created = 0;
    roundRobin(teamIds).forEach(r => {
      r.pairs.forEach(([home, away], i) => {
        if (keptPairs.has([home, away].sort().join('|'))) return;
        d.matches.push(blankMatch({ category: slug, round: r.number, homeTeamId: home, awayTeamId: away, id: `m-${slug}-${r.number}-${i + 1}-${Date.now().toString(36)}` }));
        created++;
      });
    });
    save();
    return { created, kept: kept.length };
  },
  _seedAll: makeMatches
};
