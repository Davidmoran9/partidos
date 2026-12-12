const { Document } = require('../models/ledger');
const { text } = require('../services/viewdata');

const MAX_SIG = 400000;

const TEMPLATES = {
  acta_sesion: { code: 'ACTA-SES', title: 'Acta de sesión ordinaria / Asamblea General', body: 'En el Barrio El Mirador Alto, sector La Argelia, Distrito Metropolitano de Quito, se reúnen los delegados de los clubes afiliados conforme al Reglamento Interno 2026–2027 (Acuerdo Ministerial No. 3865) para tratar los asuntos reglamentarios, programaciones y resoluciones aprobadas.' },
  resolucion_disciplina: { code: 'RES-DIS', title: 'Resolución de la Comisión de Disciplina y Sanciones (Art. 69–86)', body: 'Vista la documentación e informes preliminares y ampliatorios del encuentro, la Comisión de Disciplina y Sanciones resuelve aplicar las sanciones disciplinarias, multas o pérdidas de puntos correspondientes según el Reglamento Interno 2026–2027.' },
  pase_jugador: { code: 'PASE-JUG', title: 'Certificado de pase / préstamo de jugador(a) (Art. 27–29)', body: 'Se certifica que el o la deportista se encuentra habilitado/a para tramitar su pase conforme a los artículos 27, 28 y 29 del Reglamento Interno de la Liga Deportiva Barrial "El Mirador".' },
  informe_tesoreria: { code: 'TES-INF', title: 'Constancia económica y de tesorería (Art. 12 y Art. 19)', body: 'La Tesorería de la Liga deja constancia de los valores registrados por concepto de garantías, inscripciones, pases, tarjetas y multas de acuerdo con la contabilidad institucional.' }
};

exports.index = (req, res) => {
  const docs = Document.all().slice().reverse().map(d => Object.assign({}, d, { intact: Document.verify(d) }));
  res.page('documents', { title: 'Documentos firmados', section: 'documents', docs, TEMPLATES, year: new Date().getFullYear() });
};

function sig(body, key) {
  const img = String(body[`sig_${key}`] || '');
  if (!img.startsWith('data:image/png;base64,') || img.length > MAX_SIG) return null;
  return { name: text(body[`signame_${key}`], 80) || 'Firmante', image: img, signedAt: new Date().toISOString() };
}

exports.create = (req, res) => {
  const b = req.body;
  const title = text(b.title, 200);
  const content = text(b.body, 6000);
  const signer1 = sig(b, '1');
  const signer2 = sig(b, '2');
  if (!title || !content || (!signer1 && !signer2)) {
    res.flash('Completa título y contenido, y traza al menos una firma.', 'bad');
    return res.redirect('/documentos');
  }
  const code = `${text(b.code, 30) || 'DOC'}-${String(Document.all().length + 1).padStart(3, '0')}/${new Date().getFullYear()}`;
  const doc = Document.create({ code, title, body: content, signer1, signer2 });
  res.flash(`Documento ${code} certificado.`);
  res.redirect(`/documentos/${doc.id}`);
};

exports.show = (req, res) => {
  const d = Document.find(req.params.id);
  if (!d) return res.status(404).page('notfound', { title: 'No encontrado' });
  res.page('document', { title: d.code, section: 'documents', d, intact: Document.verify(d) });
};

exports.remove = (req, res) => {
  Document.remove(req.params.id);
  res.flash('Documento eliminado.');
  res.redirect('/documentos');
};
