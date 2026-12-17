const { db, stmt } = require('./db')

const GLOBAL = '_global'
const norm = jid => {
    const s = String(jid || '').split('@')[0].split(':')[0]
    return s || GLOBAL
}

const parse = row => {
    if (!row) return null
    try { return JSON.parse(row.value) } catch { return row.value }
}

async function get(botJid, key) { return parse(stmt.kvGet.get(norm(botJid), key)) }
async function set(botJid, key, value) {
    stmt.kvSet.run(norm(botJid), key, JSON.stringify(value), Date.now())
    return true
}
async function del(botJid, key) { return stmt.kvDel.run(norm(botJid), key).changes > 0 }
async function all(botJid, prefix = '') {
    const b = norm(botJid)
    const rows = prefix ? stmt.kvByPrefix.all(b, prefix.length, prefix) : stmt.kvAll.all(b)
    const out = {}
    for (const r of rows) out[r.key] = parse(r)
    return out
}
async function setMany(botJid, entries) {
    const b = norm(botJid)
    const now = Date.now()
    db.transaction(() => {
        for (const [k, v] of Object.entries(entries)) stmt.kvSet.run(b, k, JSON.stringify(v), now)
    })()
    return true
}
async function wipe(botJid) {
    const b = norm(botJid)
    db.transaction(() => {
        stmt.kvDelAll.run(b)
        stmt.warnDelAll.run(b)
    })()
    return true
}

function scoped(botJid) {
    const b = norm(botJid)
    return {
        jid: b === GLOBAL ? null : b + '@s.whatsapp.net',
        get: k => get(b, k),
        set: (k, v) => set(b, k, v),
        del: k => del(b, k),
        all: (prefix = '') => all(b, prefix),
        cfgGet: k => get(b, 'config::' + k),
        cfgSet: (k, v) => set(b, 'config::' + k, v),
        cfgDel: k => del(b, 'config::' + k),
        cfgAll: () => all(b, 'config::'),
        groupGet: (g, f) => get(b, 'group::' + norm(g) + '::' + f),
        groupSet: (g, f, v) => set(b, 'group::' + norm(g) + '::' + f, v),
        groupAll: g => all(b, 'group::' + norm(g) + '::'),
        userGet: (c, u, t) => get(b, 'data::' + norm(c) + '::' + norm(u) + '::' + t),
        userSet: (c, u, t, v) => set(b, 'data::' + norm(c) + '::' + norm(u) + '::' + t, v),
        userAll: (c, u) => all(b, 'data::' + norm(c) + '::' + norm(u) + '::'),
        botGet: k => get(b, 'bot::' + k),
        botSet: (k, v) => set(b, 'bot::' + k, v),
        botAll: () => all(b, 'bot::'),
    }
}

const storeData = (k, v) => set(GLOBAL, k, v)
const getData = k => get(GLOBAL, k)
const getAllData = (prefix = '') => all(GLOBAL, prefix)
const deleteData = k => del(GLOBAL, k)

module.exports = { GLOBAL, norm, scoped, setMany, wipe, get, set, del, all, storeData, getData, getAllData, deleteData }
