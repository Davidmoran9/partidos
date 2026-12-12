// Capa de persistencia. Hoy guarda en un archivo JSON; cuando se elija base de datos,
// solo hay que reemplazar este archivo (load/save/collection) sin tocar modelos ni controladores.
const fs = require('fs');
const path = require('path');
const { DATA_FILE } = require('../config');

let db = null;

function load() {
  if (db) return db;
  try {
    db = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  } catch (e) {
    db = require('./seed').build();
    save();
  }
  return db;
}

function save() {
  fs.mkdirSync(path.dirname(DATA_FILE), { recursive: true });
  const tmp = DATA_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(db));
  fs.renameSync(tmp, DATA_FILE);
}

function replaceAll(next) {
  db = next;
  save();
}

function reset() {
  db = require('./seed').build();
  save();
}

function uid(prefix) {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

// Colección genérica: list / find / insert / update / remove.
function collection(name) {
  const rows = () => load()[name];
  return {
    list: () => rows(),
    find: id => rows().find(r => r.id === id) || null,
    where: fn => rows().filter(fn),
    insert(data, prefix) {
      const row = Object.assign({ id: uid(prefix || name.slice(0, 3)) }, data);
      rows().push(row);
      save();
      return row;
    },
    update(id, patch) {
      const row = rows().find(r => r.id === id);
      if (!row) return null;
      Object.assign(row, patch);
      save();
      return row;
    },
    remove(id) {
      const d = load();
      const before = d[name].length;
      d[name] = d[name].filter(r => r.id !== id);
      if (d[name].length !== before) save();
      return d[name].length !== before;
    },
    removeWhere(fn) {
      const d = load();
      d[name] = d[name].filter(r => !fn(r));
      save();
    }
  };
}

module.exports = { load, save, reset, replaceAll, uid, collection };
