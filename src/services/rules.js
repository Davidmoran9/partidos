// Convierte el texto plano del reglamento en capítulos y artículos (lo usan la vista de lectura y el asistente).
function parse(raw) {
  const sections = [];
  let cur = { key: 'PREAMBULO', title: 'Encabezado', items: [] };
  sections.push(cur);
  String(raw).split(/\r?\n/).forEach(line => {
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

module.exports = { parse };
