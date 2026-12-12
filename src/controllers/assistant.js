const assistant = require('../services/assistant');

// GET /asistente?q=...&cat=maxima  ->  { text, links, chips }
exports.ask = (req, res) => {
  const q = String(req.query.q || '').slice(0, 300);
  const cat = ['maxima', 'primera', 'femenino', 'todas'].includes(req.query.cat) ? req.query.cat : '';
  res.set('Cache-Control', 'no-store');
  res.json(assistant.answer(q, { cat }));
};

exports.chips = (req, res) => res.json({ chips: assistant.CHIPS });
