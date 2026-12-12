const Settings = require('../models/settings');
const { text } = require('../services/viewdata');

// Convierte el texto plano del reglamento en capítulos y artículos para leerlo y buscarlo.
function parse(raw) {
  const sections = [];
  let cur = { key: 'PREAMBULO', title: 'Encabezado', items: [] };
  sections.push(cur);
  raw.split(/\r?\n/).forEach(line => {
    const l = line.trim();
    if (!l || /^=+$/.test(l)) return;
    const chap = /^CAPÍTULO\s+([IVX]+):\s*(.*)$/.exec(l);
    if (chap) { cur = { key: `CAP-${chap[1]}`, short: `Cap. ${chap[1]}`, title: chap[2], items: [] }; sections.push(cur); return; }
    if (/^DIRECTORIO/.test(l)) { cur = { key: 'DIRECTORIO', short: 'Directorio', title: 'Directorio de la Liga', items: [] }; sections.push(cur); return; }
    if (/^MODALIDADES/.test(l)) { cur = { key: 'MODALIDAD', short: 'Modalidades', title: 'Modalidades de campeonato 2026', items: [] }; sections.push(cur); return; }
    const art = /^(Art\.\s.+?)\.-\s+(.*)$/.exec(l);
    cur.items.push(art ? { label: art[1], text: art[2] } : { label: '', text: l.replace(/^-\s*/, '') });
  });
  return sections.filter(s => s.items.length);
}

exports.index = (req, res) => {
  const sections = parse(Settings.get().rules);
  const articles = sections.reduce((a, s) => a + s.items.filter(i => i.label).length, 0);
  res.page('rules', { title: 'Reglamento', section: 'rules', sections, articles });
};

exports.editForm = (req, res) => res.page('rules-edit', { title: 'Editar reglamento', section: 'rules', rules: Settings.get().rules });

exports.save = (req, res) => {
  const t = text(req.body.rules, 60000);
  if (t.length < 200) { res.flash('El reglamento quedó demasiado corto; no se guardó.', 'bad'); return res.redirect('/reglamento/editar'); }
  Settings.setRules(t);
  res.flash('Reglamento guardado.');
  res.redirect('/reglamento');
};

exports.restore = (req, res) => {
  Settings.restoreRules();
  res.flash('Reglamento oficial 2026–2027 restaurado.');
  res.redirect('/reglamento');
};
