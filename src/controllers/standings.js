const standings = require('../services/standings');
const { bySlug } = require('../config');

exports.index = (req, res) => {
  const slugs = req.cat === 'todas' ? ['maxima', 'primera', 'femenino'] : [req.cat];
  const tables = slugs.map(slug => Object.assign({ cat: bySlug[slug] }, standings.compute(slug)));
  const helpers = require('../views/helpers');
  tables.forEach(t => {
    t.share = JSON.stringify({
      type: 'table', category: t.cat.name, sub: 'Etapa 1', slug: t.cat.slug, footer: `${t.played} de ${t.total} partidos jugados`,
      rows: t.rows.map(r => ({ pos: r.pos, name: r.team.name, color: helpers.crestColor(r.team), initials: helpers.initials(r.team.name), pj: r.pj, gd: r.gd, pts: r.pts + r.bonus, zone: r.zone }))
    }).replace(/</g, '\\u003c');
  });
  res.page('standings', { title: 'Tabla de posiciones', section: 'standings', tables });
};
