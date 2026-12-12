const path = require('path');
const { CATEGORIES, bySlug, LEAGUE, BASIC_AUTH_USER, BASIC_AUTH_PASS } = require('../config');
const helpers = require('../views/helpers');

function parseCookies(header) {
  const out = {};
  String(header || '').split(';').forEach(p => {
    const i = p.indexOf('=');
    if (i > 0) out[p.slice(0, i).trim()] = decodeURIComponent(p.slice(i + 1).trim());
  });
  return out;
}

// Protección opcional por usuario/clave (HTTP Basic). Apagada si no hay variables de entorno.
function basicAuth(req, res, next) {
  if (!BASIC_AUTH_USER || req.path === '/salud') return next();
  const [type, token] = String(req.headers.authorization || '').split(' ');
  if (type === 'Basic' && token) {
    const [u, ...rest] = Buffer.from(token, 'base64').toString().split(':');
    if (u === BASIC_AUTH_USER && rest.join(':') === BASIC_AUTH_PASS) return next();
  }
  res.set('WWW-Authenticate', 'Basic realm="Gestor Pro"');
  res.status(401).send('Acceso restringido');
}

const ASSET_V = Date.now().toString(36);

function context(req, res, next) {
  res.set({ 'X-Content-Type-Options': 'nosniff', 'X-Frame-Options': 'SAMEORIGIN', 'Referrer-Policy': 'same-origin' });
  const cookies = parseCookies(req.headers.cookie);

  // Categoría activa: ?cat=maxima|primera|femenino|todas, recordada en cookie.
  let cat = cookies.cat || 'maxima';
  if (req.query.cat && (req.query.cat === 'todas' || bySlug[req.query.cat])) {
    cat = req.query.cat;
    res.append('Set-Cookie', `cat=${cat}; Path=/; Max-Age=31536000; SameSite=Lax`);
  }
  if (cat !== 'todas' && !bySlug[cat]) cat = 'maxima';
  req.cat = cat;

  // Mensaje flash de la acción anterior.
  let flash = null;
  if (cookies.flash) {
    try { flash = JSON.parse(cookies.flash); } catch (e) { flash = null; }
    res.append('Set-Cookie', 'flash=; Path=/; Max-Age=0');
  }
  res.flash = (msg, kind = 'ok') => res.append('Set-Cookie', `flash=${encodeURIComponent(JSON.stringify({ msg, kind }))}; Path=/; Max-Age=30; SameSite=Lax`);

  // Redirección segura: solo rutas internas.
  res.back = (fallback, target) => {
    const t = String(target || req.body?.volver || '');
    res.redirect(t.startsWith('/') && !t.startsWith('//') ? t : fallback);
  };

  Object.assign(res.locals, helpers, {
    cats: CATEGORIES, activeCat: cat, activeCatMeta: bySlug[cat] || null,
    league: LEAGUE, assetV: ASSET_V, flash, currentPath: req.path, fullUrl: req.originalUrl,
    title: '', section: ''
  });

  // Renderiza la vista de página dentro del layout común.
  res.page = (view, locals = {}) => {
    req.app.render(`pages/${view}`, Object.assign({}, res.locals, locals), (err, body) => {
      if (err) return next(err);
      res.render('layout', Object.assign({}, locals, { body }));
    });
  };
  next();
}

module.exports = { context, basicAuth, parseCookies };
