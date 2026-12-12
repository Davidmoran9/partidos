const { Transaction } = require('../models/ledger');
const Team = require('../models/team');
const { text, num } = require('../services/viewdata');

exports.index = (req, res) => {
  const cat = req.cat;
  const teams = Team.byCategory(cat).slice().sort((a, b) => a.name.localeCompare(b.name));
  const inCat = t => cat === 'todas' || !t.category || t.category === cat || t.club === 'Liga General';
  const ledger = Transaction.all().filter(inCat).slice().sort((a, b) => String(b.date).localeCompare(String(a.date)));
  const totals = Transaction.totals(ledger);

  const clubs = teams.map(t => {
    const rows = ledger.filter(x => x.club === t.name);
    return { team: t, rows, balance: rows.reduce((a, x) => a + (x.type === 'ingreso' ? Number(x.amount) : -Number(x.amount)), 0) };
  });

  res.page('treasury', {
    title: 'Tesorería', section: 'treasury', ledger, totals, clubs, teams,
    today: new Date().toISOString().slice(0, 10),
    presets: [
      { label: 'Garantía Senior', concept: 'Garantía Senior (Art. 19)', amount: 80 },
      { label: 'Inscripción Senior', concept: 'Inscripción Senior (Art. 19)', amount: 40 },
      { label: 'Inscripción Femenino', concept: 'Inscripción Femenino (Art. 19)', amount: 35 },
      { label: 'Inscripción Infantil', concept: 'Inscripción Infantil (Art. 19)', amount: 20 },
      { label: 'Pase Senior', concept: 'Pase Senior (Art. 27)', amount: 10 },
      { label: 'Pase Femenino', concept: 'Pase Femenino (Art. 27)', amount: 6 },
      { label: 'Reclamo', concept: 'Garantía de reclamo (Art. 55)', amount: 2 }
    ]
  });
};

exports.create = (req, res) => {
  const b = req.body;
  const amount = num(b.amount, 0, 100000);
  const concept = text(b.concept, 200);
  if (!concept || amount <= 0) {
    res.flash('Escribe el concepto y un valor mayor a cero.', 'bad');
    return res.redirect('/tesoreria');
  }
  const team = Team.all().find(t => t.name === b.club && (!b.clubId || t.id === b.clubId));
  Transaction.create({
    date: /^\d{4}-\d{2}-\d{2}$/.test(b.date) ? b.date : undefined,
    club: team ? team.name : 'Liga General',
    category: team ? team.category : (req.cat === 'todas' ? 'general' : req.cat),
    concept, type: b.type === 'egreso' ? 'egreso' : 'ingreso', amount
  });
  res.flash('Movimiento registrado en tesorería.');
  res.redirect('/tesoreria');
};

exports.remove = (req, res) => {
  Transaction.remove(req.params.id);
  res.flash('Movimiento eliminado.');
  res.redirect('/tesoreria');
};
