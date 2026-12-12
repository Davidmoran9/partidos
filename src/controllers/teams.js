const Team = require('../models/team');
const Player = require('../models/player');
const Match = require('../models/match');
const { Transaction } = require('../models/ledger');
const { text } = require('../services/viewdata');
const { bySlug, CATEGORIES } = require('../config');

const MAX_IMG = 250000;

exports.index = (req, res) => {
  const teams = Team.byCategory(req.cat).slice().sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  const count = {};
  Player.all().forEach(p => { count[p.teamId] = (count[p.teamId] || 0) + 1; });
  res.page('teams', { title: 'Clubes', section: 'teams', teams, count });
};

exports.show = (req, res) => {
  const t = Team.find(req.params.id);
  if (!t) return res.status(404).page('notfound', { title: 'No encontrado' });
  const players = Player.withStats(Player.byTeam(t.id)).sort((a, b) => Number(a.number) - Number(b.number));
  const { withTeams } = require('../services/viewdata');
  const matches = withTeams(Match.all().filter(m => m.homeTeamId === t.id || m.awayTeamId === t.id)).sort((a, b) => a.round - b.round);
  const tx = Transaction.all().filter(x => x.club === t.name);
  res.page('team', { title: t.name, section: 'teams', t, players, matches, tx, balance: tx.reduce((a, x) => a + (x.type === 'ingreso' ? Number(x.amount) : -Number(x.amount)), 0), catMeta: bySlug[t.category] });
};

exports.newForm = (req, res) => res.page('team-form', { title: 'Nuevo club', section: 'teams', t: { category: req.cat === 'todas' ? 'maxima' : req.cat, name: '', delegate: '', guaranteePaid: false, logo: '' }, CATEGORIES, error: '' });

exports.editForm = (req, res) => {
  const t = Team.find(req.params.id);
  if (!t) return res.redirect('/equipos');
  res.page('team-form', { title: `Editar ${t.name}`, section: 'teams', t, CATEGORIES, error: '' });
};

function parse(b) {
  const logo = String(b.logo || '');
  return {
    name: text(b.name, 60).toUpperCase(),
    category: bySlug[b.category] ? b.category : 'maxima',
    delegate: text(b.delegate, 80) || 'Delegado Oficial',
    guaranteePaid: b.guaranteePaid === 'on',
    logo: logo.startsWith('data:image/') && logo.length < MAX_IMG ? logo : (logo === 'CLEAR' ? '' : undefined)
  };
}

exports.create = (req, res) => {
  const d = parse(req.body);
  if (!d.name) return res.status(422).page('team-form', { title: 'Nuevo club', section: 'teams', t: d, CATEGORIES, error: 'El nombre del club es obligatorio.' });
  if (Team.byCategory(d.category).some(t => t.name === d.name)) return res.status(422).page('team-form', { title: 'Nuevo club', section: 'teams', t: d, CATEGORIES, error: 'Ya existe un club con ese nombre en la categoría.' });
  Team.create(Object.assign({}, d, { logo: d.logo || '' }));
  res.flash(`Club ${d.name} inscrito. Regenera el calendario de la categoría para incluirlo.`);
  res.redirect('/equipos');
};

exports.update = (req, res) => {
  const t = Team.find(req.params.id);
  if (!t) return res.redirect('/equipos');
  const d = parse(req.body);
  if (!d.name) return res.status(422).page('team-form', { title: `Editar ${t.name}`, section: 'teams', t: Object.assign({}, t, d), CATEGORIES, error: 'El nombre del club es obligatorio.' });
  if (d.logo === undefined) delete d.logo;
  // La categoría de un club con partidos no se cambia: rompería el calendario.
  if (d.category !== t.category && Match.all().some(m => m.homeTeamId === t.id || m.awayTeamId === t.id)) d.category = t.category;
  Team.update(t.id, d);
  res.flash('Club actualizado.');
  res.redirect(`/equipos/${t.id}`);
};

exports.remove = (req, res) => {
  const t = Team.find(req.params.id);
  if (t) { Team.remove(t.id); res.flash(`Club ${t.name} eliminado junto con sus jugadores y partidos.`); }
  res.redirect('/equipos');
};
