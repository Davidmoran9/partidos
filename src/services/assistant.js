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

const CHIPS = ['¿Quién va primero?', '¿Cuál es el próximo partido?', '¿Cuánto cuesta un pase?', '¿Qué pasa con 4 amarillas?', '¿Cómo registro un resultado?', '¿Cuánto hay en caja?'];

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

const SYN = { horario: ['horas', 'duracion', 'miercoles'], dura: ['duracion', 'minutos'], duracion: ['minutos'], cancha: ['jugadores', 'cancha'], cambios: ['cambios'], tarjetas: ['tarjeta'], castigo: ['sancion', 'multa'], castigos: ['sancion', 'multa'], expulsion: ['roja', 'tarjeta'], expulsado: ['roja', 'tarjeta'], pelea: ['gresca'], wo: ['presentacion', 'perdida'], balon: ['balon'] };

function searchRules(q, limit = 3) {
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
  }).filter(x => x.hits > 0 && x.score >= 2).sort((a, b) => b.score - a.score);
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
    let matched = sig.filter(x => qSet.has(x)).length;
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
    const distinct = sig.some(x => x.length >= 4 && qSet.has(x)) || (letters.length <= 4 && s >= 1);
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
function standingsReply(q, ctx) {
  const slug = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : 'maxima');
  const t = standings.compute(slug);
  if (!t.played) return { text: `En ${catName(slug)} todavía no se juega ningún partido, así que no hay líder.`, links: [{ label: 'Ver posiciones', href: `/posiciones?cat=${slug}` }] };
  const top = t.rows.slice(0, 3).map((r, i) => `• ${i + 1}.º ${r.team.name}: ${r.pts + r.bonus} pts (${r.pj} PJ, DG ${r.gd > 0 ? '+' : ''}${r.gd})`).join('\n');
  return { text: `Así va ${catName(slug)} (${t.played} de ${t.total} partidos jugados):\n${top}`, links: [{ label: 'Ver tabla completa', href: `/posiciones?cat=${slug}` }], chips: ['¿Quién es el goleador?'] };
}

function scorersReply(q, ctx) {
  const teams = Team.map();
  const cat = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : null);
  const rows = Player.withStats().filter(p => p.goals > 0 && teams[p.teamId] && (!cat || teams[p.teamId].category === cat)).sort((a, b) => b.goals - a.goals).slice(0, 3);
  if (!rows.length) return { text: 'Todavía no hay goles registrados.', links: [{ label: 'Goleadores', href: '/goleadores' }] };
  return { text: `Los goleadores${cat ? ' de ' + catName(cat) : ''}:\n` + rows.map((p, i) => `• ${i + 1}.º ${p.name} (${teams[p.teamId].name}): ${p.goals} ${plural(p.goals, 'gol', 'goles')}`).join('\n'), links: [{ label: 'Ver goleadores', href: '/goleadores' }] };
}

function matchLine(m) {
  const when = [m.date ? dateEs(m.date) : 'fecha por fijar', m.time].filter(Boolean).join(' · ');
  return `Fecha ${m.round} (${catName(m.category)}): ${m.home.name} vs ${m.away.name} · ${when}`;
}

function nextReply(q, ctx, teams) {
  const all = withTeams(Match.all());
  if (teams.length) {
    const t = teams[0];
    const mine = all.filter(m => m.homeTeamId === t.id || m.awayTeamId === t.id);
    const next = mine.filter(m => !m.played && m.status !== 'Suspendido').sort(byOrder)[0];
    if (!next) return { text: `${t.name} no tiene partidos pendientes en el calendario.`, links: [{ label: 'Ver partidos', href: '/partidos' }] };
    return { text: `El próximo partido de ${t.name}:\n${matchLine(next)}`, links: [{ label: 'Ver el partido', href: `/vocalia/${next.id}` }] };
  }
  const cat = detectCat(q) || (ctx.cat && ctx.cat !== 'todas' ? ctx.cat : null);
  const next = all.filter(m => !m.played && m.status !== 'Suspendido' && (!cat || m.category === cat)).sort(byOrder).slice(0, 3);
  if (!next.length) return { text: 'No hay partidos por jugar en el calendario.', links: [{ label: 'Ver partidos', href: '/partidos' }] };
  return { text: 'Lo que viene:\n' + next.map(m => '• ' + matchLine(m)).join('\n'), links: [{ label: 'Todo el calendario', href: '/partidos' }] };
}

function resultReply(teams) {
  const t = teams[0];
  const played = withTeams(Match.all()).filter(m => m.played && (m.homeTeamId === t.id || m.awayTeamId === t.id)).sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
  if (!played.length) return { text: `${t.name} todavía no tiene partidos jugados.`, links: [{ label: 'Ver partidos', href: '/partidos' }] };
  const m = played[0];
  return { text: `Último resultado de ${t.name}:\nFecha ${m.round}: ${m.home.name} ${m.homeScore} - ${m.awayScore} ${m.away.name}`, links: [{ label: 'Ver el acta', href: `/vocalia/${m.id}` }] };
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
  const lines = CATEGORIES.map(c => `• ${c.short}: ${Team.byCategory(c.slug).length} equipos`);
  return { text: 'Equipos inscritos:\n' + lines.join('\n'), links: [{ label: 'Ver clubes', href: '/equipos?cat=todas' }] };
}

const formatRule = r => `${r.label}: ${r.text}`;

// ---------- principal ----------
function answer(question, ctx = {}) {
  const raw = String(question || '').trim().slice(0, 300);
  const q = norm(raw);
  if (!raw) return { text: 'Escríbeme tu pregunta. Por ejemplo: "¿cuánto cuesta un pase?"', chips: CHIPS.slice(0, 3) };

  if (/^(hola|buenas|buenos dias|buenas tardes|buenas noches|hey|holi|que tal)\b/.test(q)) {
    return { text: 'Hola. Soy el asistente de la Liga El Mirador. Te respondo sobre el reglamento, los partidos, las posiciones, las multas y cómo usar el sistema.', chips: CHIPS };
  }
  if (/^(gracias|ok|listo|vale|perfecto|genial|chao|adios)\b/.test(q)) return { text: 'Con gusto. Si necesitas algo más, aquí estoy.', chips: CHIPS.slice(0, 3) };
  if (/(ayuda|que puedes|que sabes|que haces|como funcionas|en que me ayudas)/.test(q)) {
    return { text: 'Puedo ayudarte con:\n• El reglamento (garantías, pases, tarjetas, sanciones, horarios…)\n• Posiciones, próximos partidos, resultados y goleadores\n• Multas pendientes y saldo de caja\n• Cómo usar cada parte del sistema\n\nPregúntame como hablarías normalmente.', chips: CHIPS };
  }

  // Artículo por número
  const byNum = ruleByNumber(raw);
  if (byNum && byNum.length) return { text: byNum.map(formatRule).join('\n\n'), links: [{ label: 'Abrir el reglamento', href: '/reglamento' }] };

  const teams = findTeams(raw, ctx.cat);
  const ambiguous = teams.length > 1;
  const howto = /(como|donde|que paso|pasos|puedo|se hace|hago|manera de|quiero)/.test(q);

  // Guías de uso (preguntas de "cómo")
  if (howto) {
    let best = null, bestScore = 0;
    GUIDES.forEach(g => {
      const sc = g.keys.reduce((a, k) => a + (q.includes(norm(k)) ? (k.includes(' ') ? 2 : 1) : 0), 0);
      if (sc > bestScore) { best = g; bestScore = sc; }
    });
    if (best && bestScore >= 1) return { text: `${best.title}: ${best.text}`, links: best.link ? [{ label: best.link[0], href: best.link[1] }] : [], chips: ['¿Qué más puedo hacer?'] };
  }

  // Datos reales
  if (has(q, /(quien|quienes).*(primero|lider|puntero|ganando|arriba)|\b(posicion|posiciones|tabla|clasificacion|puntero|lider)\b/) && !teams.length) return standingsReply(q, ctx);
  if (has(q, /goleador|artillero|quien.*mas goles|mas goles/)) return scorersReply(q, ctx);
  if (has(q, /(quien|quienes|que jugadores|hay|lista).*suspendid|suspendidos/)) return suspendedReply();
  if (has(q, /\b(caja|saldo|tesoreria|ingresos|egresos|cuanta plata|cuanto dinero|cuanto hay)\b/) && !has(q, /multa/)) return cashReply();
  if (has(q, /(multa|multas|deuda|debe|adeuda|pendiente de pago)/) && (teams.length || has(q, /(cuant|hay|pendiente|debe|deuda|adeuda|tiene)/))) {
    if (ambiguous) return clarify(teams);
    return finesReply(teams);
  }
  if (has(q, /(proximo|siguiente|cuando juega|cuando es (el )?(partido|juego)|contra quien|que partido|que juega)/) || (has(q, /\bjuega\b/) && teams.length)) {
    if (ambiguous) return clarify(teams);
    return nextReply(q, ctx, teams);
  }
  if (has(q, /(resultado|como quedo|cuanto quedo|como le fue|gano|perdio|empato|marcador)/) && teams.length) {
    if (ambiguous) return clarify(teams);
    return resultReply(teams);
  }
  if (has(q, /(jugadores de|plantilla|nomina|cuantos jugadores|quienes juegan)/) && teams.length) {
    if (ambiguous) return clarify(teams);
    return squadReply(teams);
  }
  if (has(q, /cuantos equipos|cuantos clubes|equipos hay|clubes hay/)) return countsReply();
  if (teams.length === 1 && !howto) {
    // Pregunta solo con el nombre de un club: resumen rápido
    return { text: `${teams[0].name} (${catName(teams[0].category)}). ¿Qué quieres saber?`, links: [{ label: 'Ver el club', href: `/equipos/${teams[0].id}` }], chips: [`¿Cuándo juega ${teams[0].name}?`, `¿Cómo le fue a ${teams[0].name}?`, `¿Cuántas multas tiene ${teams[0].name}?`] };
  }
  if (ambiguous) return clarify(teams);

  // Reglamento
  const rules = searchRules(raw);
  if (rules.length) {
    return { text: rules.map(formatRule).join('\n\n'), links: [{ label: 'Abrir el reglamento', href: '/reglamento' }], chips: ['¿Qué más dice el reglamento?'].slice(0, 0) };
  }

  // Guía aunque no dijera "cómo"
  let best = null, bestScore = 0;
  GUIDES.forEach(g => { const sc = g.keys.reduce((a, k) => a + (q.includes(norm(k)) ? 1 : 0), 0); if (sc > bestScore) { best = g; bestScore = sc; } });
  if (best) return { text: `${best.title}: ${best.text}`, links: best.link ? [{ label: best.link[0], href: best.link[1] }] : [] };

  return { text: 'No encontré eso. Puedo responder sobre el reglamento, las posiciones, los partidos, las multas, la caja y cómo usar el sistema. Prueba con una de estas:', chips: CHIPS };
}

function clarify(teams) {
  return { text: 'Hay varios clubes con ese nombre. ¿Cuál de estos?', chips: teams.slice(0, 5).map(t => `${t.name} ${catName(t.category)}`) };
}

module.exports = { answer, searchRules, CHIPS };
