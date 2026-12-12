const Settings = require('../models/settings');
const { text } = require('../services/viewdata');

const { parse } = require('../services/rules');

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
