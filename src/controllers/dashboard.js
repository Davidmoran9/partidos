const Match = require('../models/match');
const Team = require('../models/team');
const Player = require('../models/player');
const { Sanction, Transaction } = require('../models/ledger');
const standings = require('../services/standings');
const { suspendedPlayers } = require('../services/discipline');
const { withTeams, byOrder } = require('../services/viewdata');
const { CATEGORIES, bySlug } = require('../config');

exports.index = (req, res) => {
  const cat = req.cat;
  const matches = withTeams(Match.byCategory(cat));
  const upcoming = matches.filter(m => !m.played && m.status !== 'Suspendido').sort(byOrder).slice(0, 8);
  const recent = matches.filter(m => m.played).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 6);
  const unsigned = matches.filter(m => m.played && m.sigCount < 4).length;

  const tableSlug = cat === 'todas' ? 'maxima' : cat;
  const table = standings.compute(tableSlug);

  const catOf = Object.fromEntries(Team.all().map(t => [t.id, t.category]));
  const teams = Team.map();
  const scorers = Player.withStats()
    .filter(p => cat === 'todas' || catOf[p.teamId] === cat)
    .filter(p => p.goals > 0).sort((a, b) => b.goals - a.goals).slice(0, 5)
    .map(p => Object.assign(p, { team: teams[p.teamId] }));

  const pendingFines = Sanction.all().filter(s => !s.paid && Number(s.fine) > 0 && (cat === 'todas' || catOf[s.teamId] === cat));
  const totals = Transaction.totals();
  const suspended = suspendedPlayers().filter(p => cat === 'todas' || catOf[p.teamId] === cat);

  // Avance de la etapa por categoría
  const progress = CATEGORIES.filter(c => cat === 'todas' || c.slug === cat).map(c => {
    const all = Match.byCategory(c.slug);
    const played = all.filter(Match.isPlayed).length;
    return { cat: c, played, total: all.length, pct: all.length ? Math.round((played / all.length) * 100) : 0 };
  });

  res.page('dashboard', {
    title: 'Resumen', section: 'dashboard', upcoming, recent, unsigned, table, tableCat: bySlug[tableSlug],
    scorers, pendingFines, pendingTotal: pendingFines.reduce((a, s) => a + Number(s.fine), 0),
    totals, suspended, progress
  });
};
