// Arma datos listos para mostrar a partir de los modelos (une partidos con sus equipos, etc.).
const Team = require('../models/team');
const Match = require('../models/match');

function withTeams(list) {
  const map = Team.map();
  return list.map(m => Object.assign({}, m, {
    home: map[m.homeTeamId], away: map[m.awayTeamId],
    played: Match.isPlayed(m),
    sigCount: ['vocal', 'referee', 'caphome', 'capaway'].filter(k => m.signatures && m.signatures[k]).length
  })).filter(m => m.home && m.away);
}

const CAT_ORDER = { maxima: 0, primera: 1, femenino: 2 };
// Primero lo que tiene fecha, luego por jornada y, dentro de la jornada, Máxima, Primera y Femenino.
const byOrder = (a, b) => ((a.date || '9999').localeCompare(b.date || '9999')) || (a.round - b.round) || ((CAT_ORDER[a.category] || 0) - (CAT_ORDER[b.category] || 0));

const int = (v, min = 0, max = 99) => {
  const n = parseInt(v, 10);
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
};
const num = (v, min = 0, max = 100000) => {
  const n = Number(String(v).replace(',', '.'));
  return Number.isFinite(n) ? Math.max(min, Math.min(max, n)) : min;
};
const text = (v, max = 500) => String(v == null ? '' : v).trim().slice(0, max);

module.exports = { withTeams, byOrder, int, num, text };
