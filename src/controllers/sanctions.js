const { Sanction } = require('../models/ledger');
const Team = require('../models/team');
const { text, num, int } = require('../services/viewdata');
const { bySlug } = require('../config');

exports.index = (req, res) => {
  const teamMap = Team.map();
  const list = Sanction.all()
    .filter(s => teamMap[s.teamId] && (req.cat === 'todas' || teamMap[s.teamId].category === req.cat))
    .map(s => Object.assign({}, s, { team: teamMap[s.teamId] }))
    .sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const pending = list.filter(s => !s.paid && Number(s.fine) > 0);
  res.page('sanctions', {
    title: 'Sanciones', section: 'sanctions', list,
    pendingTotal: pending.reduce((a, s) => a + Number(s.fine), 0), pendingCount: pending.length,
    paidTotal: list.filter(s => s.paid).reduce((a, s) => a + Number(s.fine), 0),
    pointsLost: list.reduce((a, s) => a + Number(s.pointsLost || 0), 0)
  });
};

exports.newForm = (req, res) => {
  const teams = Team.byCategory(req.cat).slice().sort((a, b) => a.name.localeCompare(b.name));
  res.page('sanction-form', { title: 'Nueva sanción', section: 'sanctions', teams, error: '', s: { teamId: '', person: '', reason: '', matchesSuspended: 0, fine: '0.00', pointsLost: 0 } });
};

exports.create = (req, res) => {
  const b = req.body;
  const team = Team.find(b.teamId);
  const s = { teamId: text(b.teamId, 40), person: text(b.person, 100), reason: text(b.reason, 300), matchesSuspended: int(b.matchesSuspended, 0, 99), fine: num(b.fine, 0, 5000).toFixed(2), pointsLost: num(b.pointsLost, 0, 99) };
  if (!team || !s.person || !s.reason) {
    const teams = Team.byCategory(req.cat);
    return res.status(422).page('sanction-form', { title: 'Nueva sanción', section: 'sanctions', teams, s, error: 'Elige el club e indica a quién se sanciona y por qué.' });
  }
  Sanction.create(Object.assign({}, s, { fine: Number(s.fine), createdBy: 'Comisión de Sanciones' }));
  res.flash('Sanción registrada.');
  res.redirect('/sanciones');
};

exports.togglePaid = (req, res) => {
  const s = Sanction.find(req.params.id);
  if (s) {
    const t = Team.find(s.teamId);
    Sanction.togglePaid(s.id, t ? t.name : 'Club sancionado', t ? t.category : 'maxima');
    res.flash(s.paid ? 'Multa cobrada y registrada en tesorería.' : 'Cobro anulado y retirado de tesorería.');
  }
  res.redirect('/sanciones');
};

exports.remove = (req, res) => {
  Sanction.remove(req.params.id);
  res.flash('Sanción eliminada.');
  res.redirect('/sanciones');
};
