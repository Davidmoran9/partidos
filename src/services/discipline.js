// Disciplina automática desde la vocalía (Art. 94: amarilla $0,50 · roja $1,00).
// Cada jugador con tarjetas en un partido genera una sanción "auto" que se actualiza si se corrige el acta.
const { FEES } = require('../config');
const { Sanction } = require('../models/ledger');
const Player = require('../models/player');
const Team = require('../models/team');
const Match = require('../models/match');

function syncCardFines(match) {
  const wanted = new Map();
  [['home', match.homeTeamId], ['away', match.awayTeamId]].forEach(([side, teamId]) => {
    Object.entries(match.roster[side] || {}).forEach(([pid, st]) => {
      const y = Number(st.yellow || 0);
      const r = Number(st.red || 0);
      if (y + r === 0) return;
      const pl = Player.find(pid);
      const bits = [];
      if (y) bits.push(`${y} amarilla${y > 1 ? 's' : ''}`);
      if (r) bits.push(`${r} roja${r > 1 ? 's' : ''}`);
      wanted.set(pid, {
        teamId,
        person: pl ? `#${pl.number} ${pl.name}` : 'Jugador',
        reason: `Art. 94 - ${bits.join(' y ')} en Fecha ${match.round}`,
        fine: Math.round((y * FEES.yellow + r * FEES.red) * 100) / 100,
        matchesSuspended: r ? 1 : 0
      });
    });
  });

  Sanction.all().filter(s => s.auto && s.matchId === match.id).forEach(s => {
    const w = wanted.get(s.playerId);
    if (!w) { if (!s.paid) Sanction.remove(s.id); return; }
    if (!s.paid) Sanction.update(s.id, w);
    wanted.delete(s.playerId);
  });
  wanted.forEach((w, pid) => Sanction.create(Object.assign({ auto: true, matchId: match.id, playerId: pid, pointsLost: 0, createdBy: 'Vocalía (automático)' }, w), 'san'));
}

// Jugadores con 4 amarillas acumuladas por categoría (Art. 75), para avisar en jugadores y vocalía.
function suspendedPlayers() {
  const teams = Team.map();
  return Player.withStats()
    .filter(p => p.yellow > 0 && p.yellow % 4 === 0)
    .map(p => Object.assign({}, p, { team: teams[p.teamId] }));
}

module.exports = { syncCardFines, suspendedPlayers };
