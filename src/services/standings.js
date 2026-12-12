const { POINTS, bySlug } = require('../config');
const Team = require('../models/team');
const Match = require('../models/match');
const { Sanction } = require('../models/ledger');

// Tabla de posiciones de una categoría (Art. 37: ganado 3, empate 1, perdido 0).
// - Las sanciones con pérdida de puntos se descuentan.
// - La bonificación de etapa (1.º +1, 2.º +0,5) solo se otorga cuando todos los partidos de la etapa están jugados.
function compute(slug, stage = 'Etapa 1') {
  const teams = Team.byCategory(slug);
  const table = {};
  teams.forEach(t => { table[t.id] = { team: t, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, gd: 0, base: 0, deducted: 0, bonus: 0, pts: 0, hist: [] }; });

  const all = Match.byCategory(slug).filter(m => (m.stage || 'Etapa 1') === stage);
  all.filter(Match.isPlayed).forEach(m => {
    const h = table[m.homeTeamId];
    const a = table[m.awayTeamId];
    if (!h || !a) return;
    const hs = Number(m.homeScore);
    const as = Number(m.awayScore);
    h.pj++; a.pj++;
    h.gf += hs; h.gc += as; a.gf += as; a.gc += hs;
    if (hs > as) { h.pg++; h.base += POINTS.win; a.pp++; h.hist.push([m.round, 'G']); a.hist.push([m.round, 'P']); }
    else if (hs < as) { a.pg++; a.base += POINTS.win; h.pp++; h.hist.push([m.round, 'P']); a.hist.push([m.round, 'G']); }
    else { h.pe++; a.pe++; h.base += POINTS.draw; a.base += POINTS.draw; h.hist.push([m.round, 'E']); a.hist.push([m.round, 'E']); }
  });

  Sanction.all().forEach(s => {
    if (Number(s.pointsLost) > 0 && table[s.teamId]) table[s.teamId].deducted += Number(s.pointsLost);
  });

  const rows = Object.values(table).map(r => {
    r.gd = r.gf - r.gc;
    r.pts = r.base - r.deducted;
    r.form = r.hist.sort((x, y) => x[0] - y[0]).slice(-5).map(x => x[1]);
    return r;
  });
  rows.sort((x, y) => y.pts - x.pts || y.gd - x.gd || y.gf - x.gf || x.team.name.localeCompare(y.team.name));

  const stageComplete = all.length > 0 && all.every(Match.isPlayed);
  if (stageComplete && rows.length > 1) {
    rows[0].bonus = 1;
    rows[1].bonus = 0.5;
  }

  const cat = bySlug[slug];
  rows.forEach((r, i) => {
    r.pos = i + 1;
    r.zone = cat && i < cat.direct ? 'dir' : cat && i < cat.total ? 'acc' : '';
    if (cat && cat.relegation && i >= rows.length - cat.relegation && rows.length >= cat.expected) r.zone = 'rel';
  });
  return { rows, stageComplete, played: all.filter(Match.isPlayed).length, total: all.length };
}

module.exports = { compute };
