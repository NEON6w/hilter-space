const { scoped } = require('./db')
const { extractPhone } = require('./sml')

function formatDuration(ms) {
    const s = Math.floor(ms / 1000)
    if (s < 60) return s + 's'
    if (s < 3600) return Math.floor(s / 60) + 'm'
    if (s < 86400) return Math.floor(s / 3600) + 'h'
    return Math.floor(s / 86400) + 'd'
}

async function allAfk(botJid) {
    return (await scoped(botJid).botGet('afk')) || {}
}
async function getAfk(botJid, jid) {
    const map = await allAfk(botJid)
    return map[extractPhone(jid)] || null
}
async function setAfk(botJid, jid, reason, name) {
    const ns = scoped(botJid)
    const map = await allAfk(botJid)
    map[extractPhone(jid)] = { since: Date.now(), reason: reason || '', name: name || '' }
    return ns.botSet('afk', map)
}
async function clearAfk(botJid, jid) {
    const ns = scoped(botJid)
    const map = await allAfk(botJid)
    const p = extractPhone(jid)
    if (!map[p]) return false
    delete map[p]
    await ns.botSet('afk', map)
    return true
}

async function afkWatcher(sock, m, text, cfg) {
    const botJid = m.botJid
    if (!botJid) return false

    const self = await getAfk(botJid, m.sender)
    if (self) {
        await clearAfk(botJid, m.sender)
        await sock.sendMessage(m.chat, {
            text: 'welcome back @' + m.sender.split('@')[0] + ' — afk for ' + formatDuration(Date.now() - self.since),
            mentions: [m.sender],
        }).catch(() => {})
        return true
    }

    const mentioned = m.msg?.contextInfo?.mentionedJid || []
    const target = mentioned[0] || (m.quoted ? m.quoted.sender : null)
    if (!target) return false

    const other = await getAfk(botJid, target)
    if (!other) return false

    await sock.sendMessage(m.chat, {
        text: '@' + target.split('@')[0] + ' is afk for ' + formatDuration(Date.now() - other.since) + (other.reason ? ' — ' + other.reason : ''),
        mentions: [target],
    }, { quoted: m }).catch(() => {})
    return true
}

module.exports = { getAfk, setAfk, clearAfk, formatDuration, afkWatcher }
