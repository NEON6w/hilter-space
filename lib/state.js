const pending = new Map();
const TTL = 5 * 60 * 1000;
const MAX_ENTRIES = 5000;
function set(id, action) {
  const key = String(id);
  if (pending.size >= MAX_ENTRIES && !pending.has(key)) {
    const oldest = pending.keys().next().value;
    if (oldest !== undefined) pending.delete(oldest);
  }
  pending.set(key, { action, at: Date.now() });
}
function get(id) {
  const key = String(id);
  const item = pending.get(key);
  if (!item) return null;
  if (Date.now() - item.at > TTL) { pending.delete(key); return null; }
  return item.action;
}
function clear(id) { pending.delete(String(id)); }
module.exports = { set, get, clear };
