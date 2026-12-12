const Player = require('../models/player');
const Team = require('../models/team');
const { text, int } = require('../services/viewdata');
const { PASS_TYPES, POSITIONS } = require('../config');

const MAX_IMG = 250000;

exports.index = (req, res) => {
  const teams = Team.byCategory(req.cat).slice().sort((a, b) => a.name.localeCompare(b.name));
  const teamMap = Team.map();
  const equipo = req.query.equipo && teamMap[req.query.equipo] ? req.query.equipo : '';
  const q = text(req.query.q, 60).toLowerCase();
  const allowed = new Set(teams.map(t => t.id));

  let players = Player.withStats().filter(p => allowed.has(p.teamId));
  if (equipo) players = players.filter(p => p.teamId === equipo);
  if (q) players = players.filter(p => (p.name + ' ' + p.cedula + ' ' + p.number).toLowerCase().includes(q));
  players = players.map(p => Object.assign(p, { team: teamMap[p.teamId] }))
    .sort((a, b) => a.team.name.localeCompare(b.team.name) || Number(a.number) - Number(b.number));
  res.page('players', { title: 'Jugadores', section: 'players', players, teams, equipo, q });
};

function formLocals(extra) {
  const teams = Team.all().slice().sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  return Object.assign({ section: 'players', teams, PASS_TYPES, POSITIONS, error: '' }, extra);
}

exports.newForm = (req, res) => res.page('player-form', formLocals({
  title: 'Nuevo jugador',
  p: { name: '', number: '', cedula: '', teamId: req.query.equipo || '', passType: 'Definitivo', originTeam: '', position: 'Jugador', photo: '' }
}));

exports.editForm = (req, res) => {
  const p = Player.find(req.params.id);
  if (!p) return res.redirect('/jugadores');
  res.page('player-form', formLocals({ title: `Editar ${p.name}`, p }));
};

function parse(b) {
  const photo = String(b.photo || '');
  return {
    name: text(b.name, 80), number: text(b.number, 3), cedula: text(b.cedula, 13).replace(/\D/g, ''),
    teamId: text(b.teamId, 40), passType: PASS_TYPES.includes(b.passType) ? b.passType : 'Definitivo',
    originTeam: text(b.originTeam, 80), position: POSITIONS.includes(b.position) ? b.position : 'Jugador',
    photo: photo.startsWith('data:image/') && photo.length < MAX_IMG ? photo : (photo === 'CLEAR' ? '' : undefined)
  };
}

function validate(d) {
  if (!d.name) return 'El nombre del jugador es obligatorio.';
  if (!Team.find(d.teamId)) return 'Elige el club del jugador.';
  if (d.number === '') return 'Indica el número de camiseta.';
  // Art. 25: máximo 20 jugadores calificados por equipo.
  return '';
}

exports.create = (req, res) => {
  const d = parse(req.body);
  let error = validate(d);
  if (!error && Player.byTeam(d.teamId).length >= 20) error = 'El Art. 25 permite máximo 20 jugadores calificados por equipo.';
  if (error) return res.status(422).page('player-form', formLocals({ title: 'Nuevo jugador', p: d, error }));
  Player.create(Object.assign({ baseGoals: 0, baseYellow: 0, baseRed: 0 }, d, { photo: d.photo || '', originTeam: d.originTeam || Team.find(d.teamId).name }));
  res.flash(`Jugador ${d.name} calificado.`);
  res.redirect(`/jugadores?equipo=${d.teamId}`);
};

exports.update = (req, res) => {
  const p = Player.find(req.params.id);
  if (!p) return res.redirect('/jugadores');
  const d = parse(req.body);
  const error = validate(d);
  if (error) return res.status(422).page('player-form', formLocals({ title: `Editar ${p.name}`, p: Object.assign({}, p, d), error }));
  if (d.photo === undefined) delete d.photo;
  Player.update(p.id, d);
  res.flash('Jugador actualizado.');
  res.redirect(`/jugadores?equipo=${d.teamId}`);
};

exports.remove = (req, res) => {
  const p = Player.find(req.params.id);
  if (p) { Player.remove(p.id); res.flash(`Jugador ${p.name} dado de baja.`); }
  res.back('/jugadores');
};

exports.scorers = (req, res) => {
  const teamMap = Team.map();
  const rows = Player.withStats()
    .filter(p => teamMap[p.teamId] && (req.cat === 'todas' || teamMap[p.teamId].category === req.cat))
    .map(p => Object.assign(p, { team: teamMap[p.teamId] }))
    .filter(p => p.goals > 0 || p.manual)
    .sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name));
  let rank = 0, last = null, shown = 0;
  rows.forEach(r => { shown++; if (r.goals !== last) { rank = shown; last = r.goals; } r.rank = rank; });
  const candidates = Player.withStats().filter(p => teamMap[p.teamId] && (req.cat === 'todas' || teamMap[p.teamId].category === req.cat) && p.goals === 0)
    .map(p => Object.assign(p, { team: teamMap[p.teamId] })).sort((a, b) => a.team.name.localeCompare(b.team.name) || a.name.localeCompare(b.name));
  res.page('scorers', { title: 'Goleadores', section: 'scorers', rows, candidates });
};

// Ajuste manual (goles anteriores al sistema o correcciones): modifica solo la base, no las actas.
exports.adjustGoals = (req, res) => {
  const p = Player.find(req.params.id);
  if (p) {
    const delta = req.body.delta === '-1' ? -1 : 1;
    const withStats = Player.withStats([p])[0];
    if (delta === -1 && withStats.goals <= 0) return res.back('/goleadores');
    Player.update(p.id, { baseGoals: Math.max(-99, Number(p.baseGoals || 0) + delta) });
  }
  res.back('/goleadores');
};
exports.addScorer = (req, res) => {
  const p = Player.find(req.body.playerId);
  if (p) Player.update(p.id, { baseGoals: Number(p.baseGoals || 0) + Math.max(1, int(req.body.goals, 1, 50)) });
  res.redirect('/goleadores');
};
