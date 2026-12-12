const Match = require('../models/match');
const Team = require('../models/team');
const { withTeams, byOrder, int, text } = require('../services/viewdata');
const { bySlug, MATCH_STATUS, CATEGORIES } = require('../config');

exports.index = (req, res) => {
  const cat = req.cat;
  const fecha = req.query.fecha ? int(req.query.fecha, 1, 99) : 0;
  const estado = MATCH_STATUS.includes(req.query.estado) ? req.query.estado : '';

  const all = withTeams(Match.byCategory(cat));
  const rounds = [...new Set(all.map(m => m.round))].sort((a, b) => a - b);
  let list = all;
  if (fecha) list = list.filter(m => m.round === fecha);
  if (estado) list = list.filter(m => m.status === estado);
  list.sort(byOrder);

  // Agrupa por categoría y fecha, e indica quién descansa.
  const groups = [];
  list.forEach(m => {
    let g = groups.find(x => x.category === m.category && x.round === m.round);
    if (!g) {
      const ids = Team.byCategory(m.category).map(t => t.id);
      const map = Team.map();
      g = { category: m.category, catName: bySlug[m.category].short, round: m.round, matches: [], bye: Match.byeTeams(m.category, m.round, ids).map(id => map[id]).filter(Boolean) };
      groups.push(g);
    }
    g.matches.push(m);
  });

  res.page('matches', { title: 'Partidos', section: 'matches', groups, rounds, fecha, estado, total: list.length, MATCH_STATUS });
};

function formData(match) {
  const teams = Team.all().slice().sort((a, b) => a.category.localeCompare(b.category) || a.name.localeCompare(b.name));
  return { match, teams, MATCH_STATUS, CATEGORIES };
}

exports.newForm = (req, res) => {
  const cat = req.cat === 'todas' ? 'maxima' : req.cat;
  res.page('match-form', Object.assign({ title: 'Nuevo partido', section: 'matches', error: '' }, formData({ category: cat, round: 1, status: 'Programado', date: '', time: '', venue: 'Cancha Barrio El Mirador Alto' })));
};

exports.editForm = (req, res) => {
  const m = Match.find(req.params.id);
  if (!m) return res.status(404).page('notfound', { title: 'No encontrado' });
  res.page('match-form', Object.assign({ title: 'Editar partido', section: 'matches', error: '' }, formData(m)));
};

function parse(body) {
  return {
    category: bySlug[body.category] ? body.category : 'maxima',
    round: int(body.round, 1, 99),
    homeTeamId: text(body.homeTeamId, 40), awayTeamId: text(body.awayTeamId, 40),
    date: /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : '',
    time: /^\d{2}:\d{2}$/.test(body.time) ? body.time : '',
    venue: text(body.venue, 120),
    stage: 'Etapa 1'
  };
}

function check(data) {
  const home = Team.find(data.homeTeamId);
  const away = Team.find(data.awayTeamId);
  if (!home || !away) return 'Elige los dos equipos.';
  if (home.id === away.id) return 'Un equipo no puede jugar contra sí mismo.';
  if (home.category !== data.category || away.category !== data.category) return 'Los dos equipos deben pertenecer a la categoría del partido.';
  return '';
}

exports.create = (req, res) => {
  const data = parse(req.body);
  const error = check(data);
  if (error) return res.status(422).page('match-form', Object.assign({ title: 'Nuevo partido', section: 'matches', error }, formData(Object.assign({ status: 'Programado' }, data))));
  Match.create(data);
  res.flash('Partido programado.');
  res.redirect('/partidos');
};

exports.update = (req, res) => {
  const m = Match.find(req.params.id);
  if (!m) return res.redirect('/partidos');
  const data = parse(req.body);
  const error = check(data);
  if (error) return res.status(422).page('match-form', Object.assign({ title: 'Editar partido', section: 'matches', error }, formData(Object.assign({}, m, data))));
  Match.update(m.id, data);
  res.flash('Partido actualizado.');
  res.redirect('/partidos');
};

exports.remove = (req, res) => {
  Match.remove(req.params.id);
  res.flash('Partido eliminado.');
  res.redirect('/partidos');
};

exports.regenerate = (req, res) => {
  const slug = bySlug[req.body.category] ? req.body.category : null;
  if (!slug) return res.redirect('/partidos');
  const ids = Team.byCategory(slug).map(t => t.id);
  const r = Match.regenerate(slug, ids);
  res.flash(`Calendario de ${bySlug[slug].short} regenerado: ${r.created} partidos nuevos, ${r.kept} ya jugados conservados.`);
  res.redirect('/partidos');
};
