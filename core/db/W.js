const { stmt } = require('./db')
const { norm } = require('./syncdb')

const WARN_LIMIT = 3

async function incrementWarn(botJid, g, u) {
    return stmt.warnBump.get(norm(botJid), norm(g), norm(u), Date.now())?.count ?? 0
}
async function resetWarns(botJid, g, u) {
    return stmt.warnDel.run(norm(botJid), norm(g), norm(u)).changes > 0
}
async function getWarnCount(botJid, g, u) {
    return stmt.warnGet.get(norm(botJid), norm(g), norm(u))?.count || 0
}
async function resetAllWarns(botJid, g) {
    return stmt.warnDelGroup.run(norm(botJid), norm(g)).changes > 0
}
async function getAllWarns(botJid) { return stmt.warnAll.all(norm(botJid)) }

module.exports = { WARN_LIMIT, incrementWarn, resetWarns, getWarnCount, resetAllWarns, getAllWarns }
