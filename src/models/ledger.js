// Sanciones, transacciones de tesorería y documentos firmados.
const crypto = require('crypto');
const { collection, load, save } = require('../db/store');

const sanctions = collection('sanctions');
const transactions = collection('transactions');
const documents = collection('documents');

const today = () => new Date().toISOString().slice(0, 10);

const Sanction = {
  all: () => sanctions.list(),
  find: sanctions.find,
  create: data => sanctions.insert(Object.assign({ date: today(), paid: false, auto: false, matchId: '', playerId: '' }, data), 'san'),
  update: sanctions.update,
  remove(id) {
    transactions.removeWhere(t => t.sanctionId === id);
    return sanctions.remove(id);
  },
  // Alternar pago: crea o retira el ingreso en tesorería (así la caja nunca queda desfasada).
  togglePaid(id, teamName, category) {
    const s = sanctions.find(id);
    if (!s) return null;
    s.paid = !s.paid;
    if (s.paid && Number(s.fine) > 0) {
      Transaction.create({ date: today(), club: teamName, category, concept: `Pago de multa: ${s.reason}`, type: 'ingreso', amount: Number(s.fine), sanctionId: id });
    } else {
      transactions.removeWhere(t => t.sanctionId === id);
    }
    save();
    return s;
  }
};

const Transaction = {
  all: () => transactions.list(),
  create: data => transactions.insert(Object.assign({ date: today(), sanctionId: '' }, data), 'tx'),
  remove: id => {
    const t = transactions.find(id);
    if (t && t.sanctionId) { const s = sanctions.find(t.sanctionId); if (s) { s.paid = false; save(); } }
    return transactions.remove(id);
  },
  totals(list) {
    const rows = list || transactions.list();
    const income = rows.filter(t => t.type === 'ingreso').reduce((a, t) => a + Number(t.amount), 0);
    const expense = rows.filter(t => t.type !== 'ingreso').reduce((a, t) => a + Number(t.amount), 0);
    return { income, expense, balance: income - expense };
  }
};

function hashDocument(doc) {
  const payload = JSON.stringify({
    code: doc.code, title: doc.title, body: doc.body, createdAt: doc.createdAt,
    signers: [doc.signer1, doc.signer2].map(s => (s ? { name: s.name, image: s.image } : null))
  });
  return crypto.createHash('sha256').update(payload).digest('hex').toUpperCase();
}

const Document = {
  all: () => documents.list(),
  find: documents.find,
  create(data) {
    const doc = Object.assign({ createdAt: new Date().toISOString() }, data);
    doc.hash = hashDocument(doc);
    return documents.insert(doc, 'doc');
  },
  verify(doc) { return hashDocument(doc) === doc.hash; },
  remove: documents.remove
};

module.exports = { Sanction, Transaction, Document };
