const assistant = require('../services/assistant');

const INTENTS = ['position', 'scorers', 'next', 'result', 'fines', 'squad', 'progress'];
const CATS = ['maxima', 'primera', 'femenino', 'todas'];

// GET /asistente?q=...&cat=maxima&last={"intent":"position","cat":"maxima","teamId":""}
exports.ask = (req, res) => {
  const q = String(req.query.q || '').slice(0, 300);
  const cat = CATS.includes(req.query.cat) ? req.query.cat : '';
  let last = null;
  try {
    const l = JSON.parse(String(req.query.last || 'null'));
    if (l && INTENTS.includes(l.intent)) last = { intent: l.intent, cat: CATS.includes(l.cat) ? l.cat : '', teamId: typeof l.teamId === 'string' ? l.teamId.slice(0, 40) : '' };
  } catch (e) { last = null; }
  res.set('Cache-Control', 'no-store');
  res.json(assistant.answer(q, { cat, last }));
};

exports.chips = (req, res) => res.json({ chips: assistant.CHIPS });
