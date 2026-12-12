// Asistente de la Liga. No usa servicios externos ni cuesta nada: responde con
//  1) el reglamento (búsqueda por palabras y por número de artículo),
//  2) los datos reales de la app (posiciones, partidos, goleadores, multas, caja),
//  3) guías cortas de cómo usar cada sección.
const Team = require('../models/team');
const Match = require('../models/match');
const Player = require('../models/player');
const Settings = require('../models/settings');
const { Sanction, Transaction } = require('../models/ledger');
const standings = require('./standings');
const { suspendedPlayers } = require('./discipline');
const { parse } = require('./rules');
const { withTeams, byOrder } = require('./viewdata');
const { bySlug, CATEGORIES } = require('../config');
const { money, dateEs } = require('../views/helpers');

const norm = s => String(s || '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const STOP = new Set('de la el los las un una unos unas que es en y a o por para con se como cual cuales cuanto cuanta cuantos cuando donde quien quienes hay del al mi lo si no me puedo puede debo esta este son muy mas pero sobre tiene tienen hacer'.split(' '));
const tokens = s => norm(s).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter(t => t && !STOP.has(t) && (t.length > 2 || /^\d$/.test(t)));
const has = (q, re) => re.test(q);
function lev(a, b) {
  if (Math.abs(a.length - b.length) > 1) return 9;
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}

const CHIPS = ['¿Quién va en primer lugar?', '¿Cuál es el próximo partido?', '¿Cuánto cuesta un pase?', '¿Qué pasa con 4 amarillas?', '¿Cómo registro un resultado?', '¿Cuánto hay en caja?'];

// ---------- guías de uso ----------
const GUIDES = [
  { keys: ['resultado', 'registrar', 'vocalia', 'hoja de vocalia', 'poner goles', 'anotar', 'marcador del partido'], title: 'Registrar un resultado',
    text: 'Entra a Vocalía, abre el partido y marca quién jugó, los goles y las tarjetas de cada jugador. El marcador se calcula solo con los goles. Pon el estado en "Jugado", traza las firmas y toca "Guardar hoja de vocalía". La tabla, los goleadores y las multas se actualizan al guardar.', link: ['Abrir vocalía', '/vocalia'] },
  { keys: ['firma', 'firmar', 'acta', 'capitan', 'capitanes'], title: 'Firmar el acta',
    text: 'En la hoja de vocalía, al final, hay 4 recuadros: vocal, árbitro y los dos capitanes (Art. 60.k). Se firma con el dedo o el mouse y se guarda con la hoja. El capitán que no firma paga $2.50 (Art. 103).', link: ['Abrir vocalía', '/vocalia'] },
  { keys: ['agregar jugador', 'calificar', 'jugador nuevo', 'inscribir jugador', 'nomina', 'anadir jugador'], title: 'Calificar un jugador',
    text: 'Jugadores > "Calificar jugador". Elige el club, número y datos. Cada equipo puede tener hasta 20 jugadores (Art. 25). Desde la vocalía también puedes agregar uno rápido al pie de la nómina.', link: ['Nuevo jugador', '/jugadores/nuevo'] },
  { keys: ['inscribir club', 'nuevo club', 'equipo nuevo', 'agregar equipo', 'inscribir equipo', 'anadir club'], title: 'Inscribir un club',
    text: 'Clubes > "Inscribir club". Después ve a Partidos > "Regenerar calendario" para que el club entre al calendario de su categoría (los partidos ya jugados se conservan).', link: ['Inscribir club', '/equipos/nuevo'] },
  { keys: ['cobrar', 'pagar multa', 'multa pagada', 'cobro de multa', 'registrar multa', 'poner multa', 'sancionar'], title: 'Multas y sanciones',
    text: 'Las multas por tarjeta se crean solas al guardar la vocalía (amarilla $0.50, roja $1.00, Art. 94). Para otras sanciones: Sanciones > "Registrar sanción". Para cobrar, toca "Cobrar" en esa fila y el valor entra solo a Tesorería.', link: ['Ver sanciones', '/sanciones'] },
  { keys: ['compartir', 'whatsapp', 'imagen del resultado', 'tarjeta del resultado', 'mandar resultado'], title: 'Compartir por WhatsApp',
    text: 'En la hoja de vocalía toca "Compartir resultado", y en Posiciones "Compartir tabla". Se crea una imagen lista para mandar por WhatsApp o guardar.', link: ['Posiciones', '/posiciones'] },
  { keys: ['modo marcador', 'pantalla', 'proyector', 'en vivo', 'televisor', 'pantalla grande'], title: 'Modo marcador',
    text: 'Es una pantalla para proyectar en la cancha o una TV: rota sola entre próximos partidos, resultados, tablas y goleadores. Ábrela con el botón "Marcador" de arriba. Con F va a pantalla completa, con Espacio pausa y con las flechas cambias de diapositiva.', link: ['Abrir modo marcador', '/en-vivo'] },
  { keys: ['respaldo', 'copia de seguridad', 'backup', 'guardar datos', 'perder datos', 'se borra', 'restaurar'], title: 'Respaldo de datos',
    text: 'En Respaldo puedes descargar todo el campeonato en un archivo y restaurarlo después. Descárgalo seguido: es tu copia de seguridad.', link: ['Ir a Respaldo', '/respaldo'] },
  { keys: ['calendario', 'fixture', 'regenerar', 'programar partido', 'jornada', 'fecha del partido', 'cambiar hora', 'cambiar fecha'], title: 'Calendario',
    text: 'Partidos muestra el calendario por fecha. "Programar partido" crea uno suelto, el lápiz edita día, hora y cancha, y "Regenerar calendario" rehace el de la categoría sin tocar los partidos ya jugados.', link: ['Ver partidos', '/partidos'] },
  { keys: ['documento', 'certificar', 'sello', 'resolucion', 'acta de sesion', 'certificado'], title: 'Documentos certificados',
    text: 'En Documentos elige el tipo (acta de sesión, resolución, certificado de pase o constancia), escribe el contenido y traza al menos una firma. Se guarda con un sello SHA-256 y se puede verificar o imprimir.', link: ['Documentos', '/documentos'] },
  { keys: ['buscar', 'ctrl k', 'atajo', 'encontrar'], title: 'Buscador rápido',
    text: 'Presiona Ctrl + K (o toca "Buscar" arriba) y escribe un club, jugador, partido o página. Enter abre el resultado.', link: null },
  { keys: ['cambiar categoria', 'categoria', 'maxima', 'primera', 'femenino'], title: 'Cambiar de categoría',
    text: 'Arriba a la derecha están los botones Máxima, Primera, Femenino y Todas. Toda la app se filtra por la categoría elegida.', link: null },
  { keys: ['tesoreria', 'ingreso', 'egreso', 'registrar pago', 'inscripcion', 'garantia pagada', 'cobros'], title: 'Registrar un pago',
    text: 'En Tesorería usa los botones de cobros frecuentes (garantía, inscripción, pase) o escribe el concepto y el valor. Cada club tiene su cuenta y el saldo de caja se actualiza solo.', link: ['Tesorería', '/tesoreria'] }
];

// ---------- reglamento ----------
function rulesIndex() {
  const items = [];
  parse(Settings.get().rules).forEach(sec => sec.items.forEach(it => {
    items.push({ label: it.label || sec.title, text: it.text, section: sec.title, key: sec.key, toks: new Set(tokens(`${it.label} ${it.text}`)) });
  }));
  const df = {};
  items.forEach(i => i.toks.forEach(t => { df[t] = (df[t] || 0) + 1; }));
  const idf = t => Math.log(1 + items.length / (df[t] || 0.5));
  return { items, idf };
}

const SYN = { ganar: ['ganado', 'puntaje'], gana: ['ganado', 'puntaje'], victoria: ['ganado', 'puntaje'], empatar: ['empate', 'puntaje'], perder: ['perdido', 'puntaje'], puntos: ['puntaje', 'pts'], horario: ['horas', 'duracion', 'miercoles'], dura: ['duracion', 'minutos'], duracion: ['minutos'], cancha: ['jugadores', 'cancha'], cambios: ['cambios'], tarjetas: ['tarjeta'], castigo: ['sancion', 'multa'], castigos: ['sancion', 'multa'], expulsion: ['roja', 'tarjeta'], expulsado: ['roja', 'tarjeta'], pelea: ['gresca'], wo: ['presentacion', 'perdida'], balon: ['balon'] };

function searchRules(q, limit = 3, minScore = 2) {
  const { items, idf } = rulesIndex();
  const base = tokens(q);
  const qt = [...new Set(base.concat(...base.map(t => SYN[t] || [])))];
  if (!qt.length) return [];
  const scored = items.map(it => {
    let score = 0, hits = 0;
    qt.forEach(t => {
      let ok = it.toks.has(t);
      if (!ok && t.length >= 5) ok = [...it.toks].some(x => x.length >= 5 && (x.startsWith(t.slice(0, 5)) || t.startsWith(x.slice(0, 5))));
      if (ok) { score += idf(t); hits++; }
    });
    return { it, score, hits };
  }).filter(x => x.hits > 0 && x.score >= minScore).sort((a, b) => b.score - a.score);
  const top = scored.length ? scored[0].score : 0;
  return scored.filter(x => x.score >= top * 0.6).slice(0, limit).map(x => x.it);
}

function ruleByNumber(q) {
  const m = /art(?:iculo|\.)?\s*(\d{1,3})/.exec(norm(q));
  if (!m) return null;
  const n = m[1];
  const { items } = rulesIndex();
  const found = items.filter(i => new RegExp(`(^|[^\\d])${n}([^\\d]|$)`).test(i.label));
  return found.slice(0, 3);
}

// ---------- equipos y categorías ----------
function findTeams(q, prefCat) {
  const nq = norm(q);
  const words = nq.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
  const qSet = new Set(words);
  const GENERIC = new Set(['fc', 'club', 'deportivo', 'liga']);
  const scored = Team.all().map(t => {
    const full = norm(t.name);
    const toks = full.replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(x => x && (x.length === 1 || !STOP.has(x)) && !GENERIC.has(x));
    const last = toks[toks.length - 1];
    // letras sueltas (A, B, C) solo cuentan al final del nombre: "Seis de Diciembre B"
    const sig = toks.filter((x, i) => x.length > 1 || (i === toks.length - 1 && toks.length > 1));
    let matched = sig.filter(x => qSet.has(x) || (x.length >= 5 && words.some(w => w.length >= 5 && lev(w, x) <= 1))).length;
    // siglas con puntos: J.R, J.B.T
    const letters = full.replace(/[^a-z0-9]/g, '');
    if (letters.length <= 4 && toks.every(x => x.length === 1)) {
      const re = new RegExp('(^|[^a-z0-9])' + letters.split('').join('\\.?') + '([^a-z0-9]|$)');
      if (re.test(nq)) matched = sig.length || 1;
    }
    let s = sig.length ? matched / sig.length : 0;
    if (full.length > 3 && nq.includes(full)) s = Math.max(s, 1);
    // si el nombre termina en letra (A/B/C) y la pregunta no la trae, no es una coincidencia completa
    if (last && last.length === 1 && toks.length > 1 && !qSet.has(last)) s = Math.min(s, 0.55);
    const distinct = sig.some(x => x.length >= 4 && (qSet.has(x) || (x.length >= 5 && words.some(w => w.length >= 5 && lev(w, x) <= 1)))) || (letters.length <= 4 && s >= 1);
    return { t, s, matched, distinct };
  }).filter(x => x.s >= 0.5 && x.distinct);
  if (!scored.length) return [];
  const best = Math.max(...scored.map(x => x.s));
  let top = scored.filter(x => x.s === best);
  const bestMatched = Math.max(...top.map(x => x.matched));
  top = top.filter(x => x.matched === bestMatched);
  let cands = top.map(x => x.t);
  const cat = detectCat(q) || prefCat;
  if (cands.length > 1 && cat && cat !== 'todas') {
    const inCat = cands.filter(t => t.category === cat);
    if (inCat.length) cands = inCat;
  }
  return cands;
}

function detectCat(q) {
  const n = norm(q);
  if (/\bmaxima\b/.test(n)) return 'maxima';
  if (/\bprimera\b/.test(n)) return 'primera';
  if (/\bfemenin[oa]\b|\bdamas\b|\bmujeres\b/.test(n)) return 'femenino';
  return null;
}

const catName = slug => (bySlug[slug] ? bySlug[slug].short : slug);
const plural = (n, a, b) => (n === 1 ? a : b);

// ---------- respuestas con datos reales ----------
const ORDINALS = [[/\b(primero|primer)\b/, 1], [/\bsegundo\b/, 2], [/\b(tercero|tercer)\b/, 3], [/\bcuarto\b/, 4], [/\bquinto\b/, 5]];
function ordinal(q) {
  if (/\bpenultim[oa]\b/.test(q)) return 'penultimo';
  if (/\b(ultim[oa]|colista|farolero)\b/.test(q)) return 'ultimo';
  if (/\b(lider|lidera|puntero|punta|campeon)\b/.test(q)) return 1;
  for (const [re, n] of ORDINALS) if (re.test(q)) return n;
  return null;
}
const defaultCat = (q, ctx) => detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : 'maxima');
const ord = n => `${n}.º`;
const pts = n => `${n} ${n === 1 ? 'punto' : 'puntos'}`;
const jug = n => `${n} ${n === 1 ? 'partido jugado' : 'partidos jugados'}`;

function tableLines(rows) {
  return rows.map(r => `• ${ord(r.pos)} ${r.team.name}: ${pts(r.pts + r.bonus)} (${jug(r.pj)}, DG ${r.gd > 0 ? '+' : ''}${r.gd})`).join('\n');
}

function positionReply(q, ctx, teams) {
  const slug = teams.length ? teams[0].category : defaultCat(q, ctx);
  const t = standings.compute(slug);
  const links = [{ label: 'Ver tabla completa', href: `/posiciones?cat=${slug}` }];
  if (teams.length) {
    const r = t.rows.find(x => x.team.id === teams[0].id);
    if (!r) return { text: `No encontré a ${teams[0].name} en la tabla.`, links };
    if (!t.played) return { text: `${r.team.name} (${catName(slug)}) todavía no ha jugado: tiene 0 puntos, igual que los demás.`, links };
    return { text: `${r.team.name} va en el puesto ${r.pos} de ${catName(slug)} con ${pts(r.pts + r.bonus)}.\n• Jugados: ${r.pj} (${r.pg} ${plural(r.pg, 'ganado', 'ganados')}, ${r.pe} ${plural(r.pe, 'empatado', 'empatados')}, ${r.pp} ${plural(r.pp, 'perdido', 'perdidos')})\n• Goles: ${r.gf} a favor y ${r.gc} en contra`, links, chips: [`¿Cuándo juega ${r.team.name}?`] };
  }
  if (!t.played) return { text: `En ${catName(slug)} todavía no se juega ningún partido, así que todos tienen 0 puntos y no hay líder.`, links };
  const o = ordinal(q);
  let one = null, label = '';
  if (o === 'ultimo') { one = t.rows[t.rows.length - 1]; label = 'El último'; }
  else if (o === 'penultimo') { one = t.rows[t.rows.length - 2]; label = 'El penúltimo'; }
  else if (typeof o === 'number') { one = t.rows[o - 1]; label = o === 1 ? 'El primero' : `El ${['', '', 'segundo', 'tercero', 'cuarto', 'quinto'][o]}`; }
  if (one) {
    const tied = t.rows.filter(r => r.pts + r.bonus === one.pts + one.bonus && r.team.id !== one.team.id && (typeof o === 'number' && o <= 3));
    return { text: `${label} de ${catName(slug)} es **${one.team.name}** con ${pts(one.pts + one.bonus)} (${jug(one.pj)}).${tied.length ? '\nEstá igualado en puntos con ' + tied.map(x => x.team.name).join(', ') + '; se desempata por diferencia de goles.' : ''}\n\nLos 3 primeros:\n${tableLines(t.rows.slice(0, 3))}`, links, chips: ['¿Y el último?', '¿Y en Primera?'] };
  }
  return { text: `Así va ${catName(slug)} (${t.played} de ${t.total} partidos jugados):\n${tableLines(t.rows.slice(0, 3))}`, links, chips: ['¿Quién va último?', '¿Y en Primera?'] };
}

function scorersReply(q, ctx) {
  const teams = Team.map();
  const cat = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : null);
  const rows = Player.withStats().filter(p => p.goals > 0 && teams[p.teamId] && (!cat || teams[p.teamId].category === cat)).sort((a, b) => b.goals - a.goals).slice(0, 3);
  if (!rows.length) return { text: 'Todavía no hay goles registrados.', links: [{ label: 'Goleadores', href: '/goleadores' }] };
  return { text: `Los goleadores${cat ? ' de ' + catName(cat) : ''}:\n` + rows.map((p, i) => `• ${ord(i + 1)} ${p.name} (${teams[p.teamId].name}): ${p.goals} ${plural(p.goals, 'gol', 'goles')}`).join('\n'), links: [{ label: 'Ver goleadores', href: '/goleadores' }] };
}

function matchLine(m) {
  const when = [m.date ? dateEs(m.date) : 'fecha por fijar', m.time].filter(Boolean).join(' · ');
  const res = m.played ? ` · resultado ${m.homeScore}-${m.awayScore}` : ` · ${when}`;
  return `Fecha ${m.round} (${catName(m.category)}): ${m.home.name} vs ${m.away.name}${res}`;
}

function nextReply(q, ctx, teams) {
  const all = withTeams(Match.all());
  if (teams.length) {
    const t = teams[0];
    const mine = all.filter(m => m.homeTeamId === t.id || m.awayTeamId === t.id);
    const next = mine.filter(m => !m.played && m.status !== 'Suspendido').sort(byOrder)[0];
    if (!next) return { text: `${t.name} no tiene partidos pendientes en el calendario.`, links: [{ label: 'Ver partidos', href: '/partidos' }] };
    const rival = next.homeTeamId === t.id ? next.away.name : next.home.name;
    return { text: `El próximo partido de ${t.name} es contra ${rival}:\n${matchLine(next)}`, links: [{ label: 'Ver el partido', href: `/vocalia/${next.id}` }], chips: [`¿Cómo le fue a ${t.name}?`] };
  }
  const cat = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : null);
  const next = all.filter(m => !m.played && m.status !== 'Suspendido' && (!cat || m.category === cat)).sort(byOrder).slice(0, 3);
  if (!next.length) return { text: 'No hay partidos por jugar en el calendario.', links: [{ label: 'Ver partidos', href: '/partidos' }] };
  return { text: 'Lo que viene:\n' + next.map(m => '• ' + matchLine(m)).join('\n'), links: [{ label: 'Todo el calendario', href: '/partidos' }] };
}

function roundReply(q, ctx) {
  const m = /(?:fecha|jornada)\s*(?:n[.º°o]*\s*)?(\d{1,2})/.exec(q);
  if (!m) return null;
  const n = Number(m[1]);
  const cat = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : null);
  const list = withTeams(Match.all()).filter(x => x.round === n && (!cat || x.category === cat)).sort(byOrder);
  if (!list.length) return { text: `No hay partidos en la fecha ${n}${cat ? ' de ' + catName(cat) : ''}.`, links: [{ label: 'Ver partidos', href: '/partidos' }] };
  return { text: `Partidos de la fecha ${n}${cat ? ' (' + catName(cat) + ')' : ''}:\n` + list.slice(0, 8).map(x => '• ' + x.home.name + ' vs ' + x.away.name + (x.played ? ` · ${x.homeScore}-${x.awayScore}` : (x.date ? ' · ' + dateEs(x.date) : ' · por fijar'))).join('\n') + (list.length > 8 ? `\n… y ${list.length - 8} más.` : ''), links: [{ label: 'Ver partidos', href: `/partidos?fecha=${n}` }] };
}

function todayReply() {
  const today = new Date().toISOString().slice(0, 10);
  const list = withTeams(Match.all()).filter(m => m.date === today).sort(byOrder);
  if (!list.length) return { text: 'No hay partidos con fecha de hoy en el calendario. Algunos partidos todavía no tienen fecha fijada.', links: [{ label: 'Ver partidos', href: '/partidos' }] };
  return { text: 'Hoy se juega:\n' + list.map(m => '• ' + matchLine(m)).join('\n'), links: [{ label: 'Ver partidos', href: '/partidos' }] };
}

function resultReply(teams) {
  const t = teams[0];
  const played = withTeams(Match.all()).filter(m => m.played && (m.homeTeamId === t.id || m.awayTeamId === t.id)).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (!played.length) return { text: `${t.name} todavía no tiene partidos jugados.`, links: [{ label: 'Ver partidos', href: '/partidos' }] };
  const m = played[0];
  const mine = m.homeTeamId === t.id ? m.homeScore : m.awayScore, other = m.homeTeamId === t.id ? m.awayScore : m.homeScore;
  const verdict = mine > other ? 'ganó' : mine < other ? 'perdió' : 'empató';
  return { text: `El último partido de ${t.name}: ${verdict}.\nFecha ${m.round}: ${m.home.name} ${m.homeScore} - ${m.awayScore} ${m.away.name}`, links: [{ label: 'Ver el acta', href: `/vocalia/${m.id}` }], chips: [`¿En qué puesto está ${t.name}?`] };
}

function finesReply(teams) {
  const list = Sanction.all().filter(s => !s.paid && Number(s.fine) > 0);
  if (teams.length) {
    const t = teams[0];
    const mine = list.filter(s => s.teamId === t.id);
    const total = mine.reduce((a, s) => a + Number(s.fine), 0);
    return { text: mine.length ? `${t.name} tiene ${mine.length} ${plural(mine.length, 'multa pendiente', 'multas pendientes')} por ${money(total)}.` : `${t.name} no tiene multas pendientes.`, links: [{ label: 'Ver sanciones', href: '/sanciones?cat=todas' }] };
  }
  const total = list.reduce((a, s) => a + Number(s.fine), 0);
  return { text: list.length ? `Hay ${list.length} ${plural(list.length, 'multa pendiente', 'multas pendientes')} por ${money(total)} en toda la liga.` : 'No hay multas pendientes de cobro.', links: [{ label: 'Ver sanciones', href: '/sanciones?cat=todas' }] };
}

function cashReply() {
  const t = Transaction.totals();
  return { text: `Tesorería:\n• Ingresos: ${money(t.income)}\n• Egresos: ${money(t.expense)}\n• Saldo en caja: ${money(t.balance)}`, links: [{ label: 'Abrir tesorería', href: '/tesoreria?cat=todas' }] };
}

function suspendedReply() {
  const list = suspendedPlayers();
  if (!list.length) return { text: 'Ningún jugador tiene suspensión por acumulación de amarillas ahora mismo.', links: [{ label: 'Ver jugadores', href: '/jugadores' }] };
  return { text: 'Con 4 amarillas acumuladas (1 partido de suspensión, Art. 75):\n' + list.map(p => `• ${p.name} (${p.team.name}): ${p.yellow} amarillas`).join('\n'), links: [{ label: 'Ver jugadores', href: '/jugadores' }] };
}

function squadReply(teams) {
  const t = teams[0];
  const players = Player.withStats(Player.byTeam(t.id)).sort((a, b) => Number(a.number) - Number(b.number));
  if (!players.length) return { text: `${t.name} todavía no tiene jugadores calificados (máximo 20, Art. 25).`, links: [{ label: 'Calificar jugador', href: `/jugadores/nuevo?equipo=${t.id}` }] };
  return { text: `${t.name} tiene ${players.length} de 20 jugadores calificados:\n` + players.slice(0, 8).map(p => `• #${p.number} ${p.name} (${p.position})`).join('\n') + (players.length > 8 ? `\n… y ${players.length - 8} más.` : ''), links: [{ label: 'Ver el club', href: `/equipos/${t.id}` }] };
}

function countsReply() {
  return { text: 'Equipos inscritos:\n' + CATEGORIES.map(c => `• ${c.short}: ${Team.byCategory(c.slug).length} equipos`).join('\n'), links: [{ label: 'Ver clubes', href: '/equipos?cat=todas' }] };
}

function progressReply(q, ctx) {
  const cats = detectCat(q) ? [detectCat(q)] : (ctx.cat && ctx.cat !== 'todas' ? [ctx.cat] : CATEGORIES.map(c => c.slug));
  const lines = cats.map(slug => { const all = Match.byCategory(slug); const played = all.filter(Match.isPlayed).length; return `• ${catName(slug)}: ${played} jugados, ${all.length - played} por jugar (de ${all.length})`; });
  return { text: 'Avance del campeonato:\n' + lines.join('\n'), links: [{ label: 'Ver partidos', href: '/partidos' }] };
}

function directoryReply(q) {
  const sec = parse(Settings.get().rules).find(s => s.key === 'DIRECTORIO');
  if (!sec) return null;
  return { text: 'Directorio de la Liga:\n' + sec.items.map(i => '• ' + i.text).join('\n'), links: [{ label: 'Abrir el reglamento', href: '/reglamento#DIRECTORIO' }] };
}

const formatRule = r => `${r.label}: ${r.text}`;

// ---------- reconocimiento de intención ----------
const RE = {
  greet: /^(hola|holi|buenas|buenos dias|buenas tardes|buenas noches|hey|que tal|saludos)\b/,
  thanks: /^(gracias|muchas gracias|ok|listo|vale|perfecto|genial|chao|adios|hasta luego)\b/,
  help: /(ayuda|que puedes|que sabes|que haces|como funcionas|en que me ayudas|para que sirves|que preguntas)/,
  ruleSignal: /(cuantos puntos (da|vale|se)|puntos por (ganar|empate|victoria)|que pasa (si|con|cuando)|que dice|reglamento|articulo|permitido|prohibido|esta permitido|cuanto (cuesta|vale|se paga|pago|es la multa)|requisito|obligatorio|se puede|puedo jugar)/,
  position: /(\b(primero|segundo|tercero|cuarto|quinto|ultimo|penultimo|colista)\b|\b(primer|segundo|tercer|cuarto|quinto|ultimo)\s+(lugar|puesto)\b|\b(lider|lidera|puntero|campeon)\b|\b(puesto|lugar|posicion|posiciones|tabla|clasificacion|clasificados)\b|va ganando|va arriba|como va|como esta|va en)/,
  teamStat: /(puntos|goles|puesto|lugar|posicion|como va|como esta|va en|clasificad|cuantos (ganados|partidos)|diferencia)/,
  scorers: /(goleador|goleadores|artillero|maximo anotador|quien (hizo|metio|anoto).*(mas )?goles|mas goles)/,
  suspended: /(quien|quienes|que jugadores|hay|lista).*suspendid|suspendidos/,
  cash: /\b(caja|saldo|tesoreria|ingresos|egresos|cuanta plata|cuanto dinero|cuanto hay en caja|presupuesto)\b/,
  fines: /(multa|multas|deuda|debe|adeuda|pendiente de pago|sancion|sanciones)/,
  next: /(proximo|siguiente|cuando juega|cuando es (el )?(partido|juego)|contra quien|que partido|que juega|a que hora juega|donde juega)/,
  result: /(resultado|como quedo|cuanto quedo|como le fue|gano|perdio|empato|marcador|score)/,
  squad: /(jugadores de|plantilla|nomina|cuantos jugadores|quienes juegan|integrantes)/,
  counts: /(cuantos equipos|cuantos clubes|equipos hay|clubes hay|cuantos hay)/,
  progress: /(cuantos partidos (se han|han|faltan|quedan|hay)|partidos (jugados|faltan|pendientes)|avance|que tan avanzado)/,
  today: /\b(hoy|esta semana|este fin de semana|manana)\b/,
  directory: /(presidente|vicepresidente|secretari[oa]|tesorer[oa]|directiva|directorio|comision (de|tecnica)|quien (dirige|manda|lleva la liga))/
};
const HOWTO = /(como|donde|que paso|pasos|puedo|se hace|hago|manera de|quiero|necesito|me enseñas|ensename)/;

function guideFor(q, requireHowto) {
  let best = null, bestScore = 0;
  GUIDES.forEach(g => {
    const sc = g.keys.reduce((a, k) => a + (q.includes(norm(k)) ? (k.includes(' ') ? 2 : 1) : 0), 0);
    if (sc > bestScore) { best = g; bestScore = sc; }
  });
  return best && bestScore >= (requireHowto ? 1 : 1) ? best : null;
}

// Cada intención sabe resolverse sola; así una pregunta de seguimiento ("¿y en Primera?") repite la anterior.
const HANDLERS = {
  position: (q, ctx, teams) => positionReply(q, ctx, teams),
  scorers: (q, ctx) => scorersReply(q, ctx),
  next: (q, ctx, teams) => nextReply(q, ctx, teams),
  result: (q, ctx, teams) => (teams.length ? resultReply(teams) : null),
  fines: (q, ctx, teams) => finesReply(teams),
  squad: (q, ctx, teams) => (teams.length ? squadReply(teams) : null),
  progress: (q, ctx) => progressReply(q, ctx)
};

function run(intent, q, ctx, teams) {
  if (teams.length > 1 && ['position', 'next', 'result', 'fines', 'squad'].includes(intent)) return clarify(teams, intent);
  const r = HANDLERS[intent](q, ctx, teams);
  if (!r) return null;
  const slug = teams.length ? teams[0].category : defaultCat(q, ctx);
  r.ctx = { intent, cat: slug, teamId: teams.length ? teams[0].id : '' };
  return r;
}

function answer(question, ctx = {}) {
  const raw = String(question || '').trim().slice(0, 300);
  const q = norm(raw).replace(/[¿?¡!]/g, ' ').replace(/\s+/g, ' ').trim();
  const last = ctx.last && typeof ctx.last === 'object' ? ctx.last : null;
  if (!raw) return { text: 'Escríbeme tu pregunta. Por ejemplo: "¿cuánto cuesta un pase?"', chips: CHIPS.slice(0, 3) };

  if (RE.greet.test(q)) return { text: 'Hola. Soy el asistente de la Liga El Mirador. Te respondo sobre el reglamento, los partidos, las posiciones, las multas y cómo usar el sistema.', chips: CHIPS };
  if (RE.thanks.test(q)) return { text: 'Con gusto. Si necesitas algo más, aquí estoy.', chips: CHIPS.slice(0, 3) };
  if (RE.help.test(q)) return { text: 'Puedo ayudarte con:\n• El reglamento (garantías, pases, tarjetas, sanciones, horarios…)\n• Posiciones: quién va primero, en qué puesto está un club, puntos y goles\n• Partidos: cuándo juega un club, la fecha 3, resultados\n• Goleadores, multas pendientes y saldo de caja\n• Quién es el presidente, la tesorera…\n• Cómo usar cada parte del sistema\n\nPregúntame como hablarías normalmente.', chips: CHIPS };

  const byNum = ruleByNumber(raw);
  if (byNum && byNum.length) return { text: byNum.map(formatRule).join('\n\n'), links: [{ label: 'Abrir el reglamento', href: '/reglamento' }] };

  const teams = findTeams(raw, ctx.cat);
  const howto = HOWTO.test(q);
  const ruleish = RE.ruleSignal.test(q) && !teams.length;

  // Guías de uso
  if (howto && !ruleish) {
    const g = guideFor(q, true);
    if (g) return { text: `${g.title}: ${g.text}`, links: g.link ? [{ label: g.link[0], href: g.link[1] }] : [], chips: ['¿Qué más puedo hacer?'] };
  }

  // Directorio de la Liga
  if (RE.directory.test(q) && !ruleish && /(quien|quienes|nombre|como se llama|es el|es la|son los|directiva|directorio)/.test(q)) { const d = directoryReply(q); if (d) return d; }

  // Preguntas de seguimiento ("¿y en Primera?", "¿y el último?", "¿y Aucas?")
  const short = q.split(/\s+/).filter(Boolean).length <= 5;
  if (last && last.intent && HANDLERS[last.intent] && short && /^(y|e|entonces|ahora)\b/.test(q)) {
    const c2 = Object.assign({}, ctx, { cat: detectCat(q) || last.cat || ctx.cat });
    let useTeams = teams;
    if (!useTeams.length && !detectCat(q) && ordinal(q) === null && last.teamId && Team.find(last.teamId)) useTeams = [Team.find(last.teamId)];
    const intent = RE.result.test(q) ? 'result' : RE.next.test(q) ? 'next' : RE.fines.test(q) ? 'fines' : RE.squad.test(q) ? 'squad' : (RE.teamStat.test(q) || RE.position.test(q)) ? 'position' : last.intent;
    const r = run(intent, q, c2, useTeams);
    if (r) return r;
  }

  // Datos reales
  const rf = roundReply(q, ctx);
  if (rf && /(partido|juega|juegan|se juega|calendario|enfrentamiento|fecha)/.test(q) && !teams.length) return rf;
  if (RE.today.test(q) && /(juega|juegan|partido|se juega)/.test(q)) return todayReply();
  if (RE.scorers.test(q)) return Object.assign(scorersReply(q, ctx), { ctx: { intent: 'scorers', cat: defaultCat(q, ctx), teamId: '' } });
  if (RE.suspended.test(q)) return suspendedReply();
  if (RE.cash.test(q) && !/multa/.test(q)) return cashReply();
  if (RE.fines.test(q) && !ruleish && (teams.length || /(cuant|hay|pendiente|debe|deuda|adeuda|tiene|total)/.test(q))) return run('fines', q, ctx, teams);
  if (RE.next.test(q) || (/\bjuega\b/.test(q) && teams.length)) return run('next', q, ctx, teams);
  if (RE.result.test(q) && teams.length) return run('result', q, ctx, teams);
  if (RE.result.test(q) && !teams.length && /(le fue|quedo|gano|perdio|empato)/.test(q)) return { text: '¿De qué club quieres saber? Escribe su nombre, por ejemplo: "¿Cómo le fue a Aucas?"', chips: ['¿Cómo le fue a Aucas?', '¿Cómo le fue a Santos?'] };
  if (RE.squad.test(q) && teams.length) return run('squad', q, ctx, teams);
  if (RE.counts.test(q) && /equipo|club/.test(q)) return countsReply();
  if (RE.progress.test(q)) return run('progress', q, ctx, []);
  if (teams.length && RE.teamStat.test(q) && !ruleish) return run('position', q, ctx, teams);
  if (RE.position.test(q) && !ruleish && !howto) return run('position', q, ctx, teams);

  if (teams.length === 1 && !howto && !ruleish) {
    const t = teams[0];
    return { text: `${t.name} (${catName(t.category)}). ¿Qué quieres saber?`, links: [{ label: 'Ver el club', href: `/equipos/${t.id}` }], chips: [`¿Cuándo juega ${t.name}?`, `¿En qué puesto está ${t.name}?`, `¿Cómo le fue a ${t.name}?`, `¿Cuántas multas tiene ${t.name}?`], ctx: { intent: 'position', cat: t.category, teamId: t.id } };
  }
  if (teams.length > 1) return clarify(teams);

  // Reglamento
  const rules = searchRules(raw);
  if (rules.length) return { text: rules.map(formatRule).join('\n\n'), links: [{ label: 'Abrir el reglamento', href: '/reglamento' }] };

  const g = guideFor(q, false);
  if (g) return { text: `${g.title}: ${g.text}`, links: g.link ? [{ label: g.link[0], href: g.link[1] }] : [] };

  // Último intento: coincidencias más flojas con el reglamento
  const loose = searchRules(raw, 2, 1);
  if (loose.length) return { text: 'Esto es lo más parecido que encontré en el reglamento:\n\n' + loose.map(formatRule).join('\n\n') + '\n\nSi no era eso, intenta con otras palabras.', links: [{ label: 'Abrir el reglamento', href: '/reglamento' }], chips: CHIPS.slice(0, 3) };

  return { text: 'No encontré eso. Puedo responder sobre el reglamento, posiciones, partidos, resultados, goleadores, multas, la caja y cómo usar el sistema. Prueba con una de estas:', chips: CHIPS };
}

function clarify(teams, intent) {
  return { text: 'Hay varios clubes con ese nombre. ¿Cuál de estos?', chips: teams.slice(0, 5).map(t => `${t.name} ${catName(t.category)}`), ctx: intent ? { intent, cat: '', teamId: '' } : undefined };
}

module.exports = { answer, searchRules, CHIPS };
