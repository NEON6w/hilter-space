const { db } = require('./db')
const { scoped, get, set, del } = require('./syncdb')

const sql_store = {
    raw: db,
    get: (botJid, k) => get(botJid, k),
    set: (botJid, k, v) => set(botJid, k, v),
    del: (botJid, k) => del(botJid, k),
    scoped,
}

module.exports = sql_store
