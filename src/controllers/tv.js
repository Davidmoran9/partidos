// Modo marcador: pantalla completa para proyectar en la cancha o en una TV. Rota sola entre diapositivas.
const Match = require('../models/match');
const Team = require('../models/team');
const Player = require('../models/player');
const standings = require('../services/standings');
const { withTeams, byOrder } = require('../services/viewdata');
const { CATEGORIES } = require('../config');

exports.index = (req, res) => {
  const all = withTeams(Match.all());
  const upcoming = all.filter(m => !m.played && m.status !== 'Suspendido').sort(byOrder).slice(0, 6);
  const recent = all.filter(m => m.played).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt))).slice(0, 6);
  const tables = CATEGORIES.map(c => Object.assign({ cat: c }, standings.compute(c.slug)));
  const teams = Team.map();
  const scorers = Player.withStats().filter(p => p.goals > 0 && teams[p.teamId])
    .sort((a, b) => b.goals - a.goals).slice(0, 8).map(p => Object.assign(p, { team: teams[p.teamId] }));
  res.render('tv', { title: 'Marcador', upcoming, recent, tables, scorers, seconds: Math.min(60, Math.max(5, parseInt(req.query.s, 10) || 11)) });
};

// Buscador rápido (Ctrl+K): páginas, clubes, jugadores y partidos.
exports.search = (req, res) => {
  const q = String(req.query.q || '').trim().toLowerCase().slice(0, 60);
  const pages = [
    ['Resumen', '/'], ['Posiciones', '/posiciones'], ['Partidos', '/partidos'], ['Hojas de vocalía', '/vocalia'], ['Clubes', '/equipos'],
    ['Jugadores', '/jugadores'], ['Goleadores', '/goleadores'], ['Sanciones', '/sanciones'], ['Tesorería', '/tesoreria'],
    ['Documentos firmados', '/documentos'], ['Reglamento', '/reglamento'], ['Respaldo de datos', '/respaldo'], ['Modo marcador (TV)', '/en-vivo'],
    ['Programar partido', '/partidos/nuevo'], ['Inscribir club', '/equipos/nuevo'], ['Calificar jugador', '/jugadores/nuevo'], ['Registrar sanción', '/sanciones/nueva']
  ].map(([label, href]) => ({ type: 'Ir a', label, sub: '', href }));
  const teams = Team.map();
  const out = [];
  const add = r => { if (out.length < 24) out.push(r); };
  if (!q) { pages.slice(0, 8).forEach(add); return res.json(out); }
  pages.filter(p => p.label.toLowerCase().includes(q)).forEach(add);
  Team.all().filter(t => t.name.toLowerCase().includes(q)).forEach(t => add({ type: 'Club', label: t.name, sub: t.category, href: `/equipos/${t.id}`, color: require('../views/helpers').crestColor(t) }));
  Player.all().filter(p => (p.name + ' ' + p.cedula).toLowerCase().includes(q)).slice(0, 8).forEach(p => add({ type: 'Jugador', label: p.name, sub: `#${p.number} · ${(teams[p.teamId] || {}).name || ''}`, href: `/jugadores/${p.id}/editar` }));
  withTeams(Match.all()).filter(m => (m.home.name + ' ' + m.away.name).toLowerCase().includes(q)).slice(0, 8)
    .forEach(m => add({ type: 'Partido', label: `${m.home.name} vs ${m.away.name}`, sub: `Fecha ${m.round}${m.played ? ` · ${m.homeScore}-${m.awayScore}` : ''}`, href: `/vocalia/${m.id}` }));
  res.json(out);
};
