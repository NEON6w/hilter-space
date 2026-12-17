const fs = require('fs');
const path = require('path');
const FILE = path.join(__dirname, '..', 'admins.json');

function load() { try { return JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch { return []; } }
function save(l) { fs.writeFileSync(FILE, JSON.stringify([...new Set(l)], null, 2)); }
const owner = () => String(process.env.OWNER_ID || '');

function isAdmin(id) {
  const s = String(id);
  return s === owner() || load().includes(s);
}
function add(id) {
  const l = load();
  if (l.includes(String(id))) return false;
  l.push(String(id)); save(l); return true;
}
function remove(id) { save(load().filter(x => x !== String(id))); return true; }

module.exports = { isAdmin, add, remove, owner };
