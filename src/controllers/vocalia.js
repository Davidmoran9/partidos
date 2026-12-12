const Match = require('../models/match');
const Team = require('../models/team');
const Player = require('../models/player');
const { syncCardFines } = require('../services/discipline');
const { withTeams, byOrder, int, text } = require('../services/viewdata');
const helpers = require('../views/helpers');
const { MATCH_STATUS, REFEREE_RATINGS, bySlug, POSITIONS } = require('../config');

const SIG_KEYS = ['vocal', 'referee', 'caphome', 'capaway'];
const MAX_SIG = 400000; // caracteres de un dataURL de firma

exports.index = (req, res) => {
  const all = withTeams(Match.byCategory(req.cat)).sort(byOrder);
  const pending = all.filter(m => !m.played && m.status !== 'Suspendido');
  const incomplete = all.filter(m => m.played && m.sigCount < 4);
  const done = all.filter(m => m.played && m.sigCount === 4).reverse();
  res.page('vocalia-index', { title: 'Hojas de vocalía', section: 'vocalia', pending: pending.slice(0, 40), incomplete, done: done.slice(0, 20) });
};

function sheet(req, res, extra = {}) {
  const m = Match.find(req.params.id);
  if (!m) return res.status(404).page('notfound', { title: 'No encontrado' });
  const [view] = withTeams([m]);
  if (!view) return res.status(404).page('notfound', { title: 'No encontrado' });
  const homePlayers = Player.withStats(Player.byTeam(m.homeTeamId));
  const awayPlayers = Player.withStats(Player.byTeam(m.awayTeamId));
  const nameOf = id => (Player.find(id) || {}).name || 'Jugador';
  const scorersOf = side => Object.entries(m.roster[side] || {}).filter(([, r]) => r.goals > 0).map(([pid, r]) => ({ name: nameOf(pid), goals: r.goals }));
  const share = {
    type: 'match', played: view.played, category: bySlug[m.category].short.toUpperCase(), round: m.round,
    sub: bySlug[m.category].name, when: [view.date ? helpers.dateEs(view.date) : '', m.time || '', m.venue || ''].filter(Boolean).join(' · '),
    footer: 'Liga Deportiva Barrial El Mirador', slug: m.id,
    home: { name: view.home.name, color: helpers.crestColor(view.home), initials: helpers.initials(view.home.name), goals: m.homeScore, scorers: scorersOf('home') },
    away: { name: view.away.name, color: helpers.crestColor(view.away), initials: helpers.initials(view.away.name), goals: m.awayScore, scorers: scorersOf('away') }
  };
  res.page('vocalia', Object.assign({
    share: JSON.stringify(share).replace(/</g, '\\u003c'),
    title: `Vocalía · Fecha ${m.round}`, section: 'vocalia', m: view, homePlayers, awayPlayers,
    MATCH_STATUS, REFEREE_RATINGS, catMeta: bySlug[m.category], error: ''
  }, extra));
}
exports.show = sheet;

function readRoster(body, side, players) {
  const input = (body[side] && typeof body[side] === 'object') ? body[side] : {};
  const out = {};
  players.forEach(p => {
    const r = input[p.id];
    if (!r) return;
    const played = r.played === 'on';
    const goals = int(r.goals, 0, 30);
    const yellow = int(r.yellow, 0, 2);
    const red = int(r.red, 0, 1);
    if (played || goals || yellow || red) out[p.id] = { played: true, goals, yellow, red };
  });
  return out;
}

function quickAdd(body, side, teamId) {
  const name = text(body[`qa_${side}_name`], 80);
  if (!name) return false;
  Player.create({
    name, number: text(body[`qa_${side}_num`], 3) || '0', cedula: '', teamId,
    passType: 'Definitivo', originTeam: (Team.find(teamId) || {}).name || '', position: 'Jugador',
    baseGoals: 0, baseYellow: 0, baseRed: 0, photo: ''
  });
  return true;
}

exports.save = (req, res) => {
  const m = Match.find(req.params.id);
  if (!m) return res.redirect('/vocalia');
  const body = req.body;

  const added = quickAdd(body, 'home', m.homeTeamId) | quickAdd(body, 'away', m.awayTeamId);

  const homePlayers = Player.byTeam(m.homeTeamId);
  const awayPlayers = Player.byTeam(m.awayTeamId);
  const roster = { home: readRoster(body, 'home', homePlayers), away: readRoster(body, 'away', awayPlayers) };
  const goalSum = side => Object.values(roster[side]).reduce((a, r) => a + r.goals, 0);

  const status = MATCH_STATUS.includes(body.status) ? body.status : 'Programado';
  let homeScore = body.homeScore === '' || body.homeScore == null ? null : int(body.homeScore, 0, 99);
  let awayScore = body.awayScore === '' || body.awayScore == null ? null : int(body.awayScore, 0, 99);
  if ((status === 'Jugado' || status === 'Walkover') && homeScore === null && awayScore === null) {
    homeScore = goalSum('home');
    awayScore = goalSum('away');
  }
  if (status === 'Programado' || status === 'Suspendido') { homeScore = homeScore; awayScore = awayScore; }
  if (homeScore === null !== (awayScore === null)) { homeScore = homeScore ?? 0; awayScore = awayScore ?? 0; }

  // Firmas trazadas: un dataURL nuevo reemplaza, "CLEAR" borra, vacío conserva.
  const signatures = Object.assign({}, m.signatures);
  SIG_KEYS.forEach(k => {
    const img = String(body[`sig_${k}`] || '');
    const name = text(body[`signame_${k}`], 80);
    if (img === 'CLEAR') { delete signatures[k]; return; }
    if (img.startsWith('data:image/png;base64,') && img.length < MAX_SIG) {
      signatures[k] = { name: name || (signatures[k] && signatures[k].name) || 'Firmante', image: img, signedAt: new Date().toISOString() };
    } else if (signatures[k] && name) {
      signatures[k].name = name;
    }
  });

  Match.update(m.id, {
    status, homeScore, awayScore, roster, signatures,
    vocalClub: text(body.vocalClub, 80), vocalPerson: text(body.vocalPerson, 80),
    referee: text(body.referee, 80), refereeRating: REFEREE_RATINGS.includes(body.refereeRating) ? body.refereeRating : 'BUENO',
    vocalReport: text(body.vocalReport, 3000), refereeReport: text(body.refereeReport, 3000)
  });
  syncCardFines(Match.find(m.id));

  res.flash(added ? 'Hoja guardada y jugador agregado a la nómina.' : 'Hoja de vocalía guardada. La tabla y las multas se actualizaron.');
  res.redirect(`/vocalia/${m.id}`);
};
