const { collection } = require('../db/store');
const matches = require('./match');

const col = collection('players');

// Las estadísticas salen de las actas (vocalía) más un ajuste manual base. Nunca se teclean dos veces.
function statsMap() {
  const map = {};
  matches.all().forEach(m => {
    ['home', 'away'].forEach(side => {
      Object.entries((m.roster && m.roster[side]) || {}).forEach(([pid, st]) => {
        const s = map[pid] || (map[pid] = { goals: 0, yellow: 0, red: 0, played: 0 });
        s.goals += Number(st.goals || 0);
        s.yellow += Number(st.yellow || 0);
        s.red += Number(st.red || 0);
        if (st.played) s.played += 1;
      });
    });
  });
  return map;
}

function decorate(p, map) {
  const s = map[p.id] || { goals: 0, yellow: 0, red: 0, played: 0 };
  const yellow = Number(p.baseYellow || 0) + s.yellow;
  return Object.assign({}, p, {
    goals: Number(p.baseGoals || 0) + s.goals,
    yellow,
    red: Number(p.baseRed || 0) + s.red,
    played: s.played,
    // Art. 75: cada 4 amarillas acumuladas = 1 partido de suspensión.
    yellowsToNext: 4 - (yellow % 4),
    suspensionsEarned: Math.floor(yellow / 4)
  });
}

module.exports = {
  all: () => col.list(),
  find: col.find,
  withStats(list) { const map = statsMap(); return (list || col.list()).map(p => decorate(p, map)); },
  byTeam: teamId => col.where(p => p.teamId === teamId),
  create: data => col.insert(data, 'pl'),
  update: col.update,
  remove: col.remove,
  removeByTeam: teamId => col.removeWhere(p => p.teamId === teamId)
};
