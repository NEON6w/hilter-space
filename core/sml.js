const crypto = require('crypto')
const { scoped } = require('./db')

function extractPhone(jid) {
    if (!jid) return ''
    let n = String(jid)
    n = n.split('@')[0]
    n = n.split(':')[0]
    return n.replace(/\D/g, '')
}
function normalizeJid(jid) {
    if (!jid || typeof jid !== 'string') return ''
    let n = jid.replace(/:\d+@/, '@')
    if (n.includes('@lid')) return n
    if (!n.includes('@')) return n + '@s.whatsapp.net'
    return n
}
function jidsMatch(a, b) {
    if (!a || !b) return false
    if (a === b) return true
    if (extractPhone(a) === extractPhone(b)) return true
    return normalizeJid(a) === normalizeJid(b)
}
function parseMention(text = '') { return [...text.matchAll(/@([0-9]{5,16}|0)/g)].map(v => v[1] + '@s.whatsapp.net') }
function toJid(num) { const d = String(num || '').replace(/\D/g, ''); return d ? d + '@s.whatsapp.net' : '' }
function parsedJid(input) { if (!input) return ''; if (typeof input === 'string' && input.includes('@')) return normalizeJid(input); return toJid(input) }
function extractUrlsFromString(text = '') { if (!text) return []; return [...text.matchAll(/(https?:\/\/[^\s]+)/gi)].map(m => m[1]) }
function rand(length = 8) { return crypto.randomBytes(Math.ceil(length / 2)).toString('hex').slice(0, length) }
function sleep(ms) { return new Promise(r => setTimeout(r, ms)) }

function getOwnerJids(config = {}) {
    const raw = [config.OWNER_NUMBER, config.MODS].flat().filter(Boolean)
    return [...new Set(raw.map(toJid).filter(Boolean))]
}
function setCreatorFlag(m, config = {}) {
    const owners = getOwnerJids(config).map(extractPhone)
    m.isCreator = !!m.fromMe || owners.includes(extractPhone(m.sender))
    return m.isCreator
}

function getParticipantId(p) { return p.id || p.jid || p.phoneNumber || '' }
function findParticipant(meta, targetJid, targetPhone) {
    let f = meta.participants.find(p => getParticipantId(p) === targetJid)
    if (f) return f
    if (targetPhone) { f = meta.participants.find(p => extractPhone(getParticipantId(p)) === targetPhone); if (f) return f }
    return null
}
async function isAdmin(m) {
    if (!m.isGroup) return false
    const meta = await m.client.groupMetadata(m.chat)
    const user = findParticipant(meta, m.key?.participant || m.sender, extractPhone(m.sender))
    return !!user && user.admin != null
}
async function isBotAdmin(m) {
    if (!m.isGroup) return false
    const meta = await m.client.groupMetadata(m.chat)
    const botRaw = m.client.user?.id
    const botLid = m.client.user?.lid
    let bot = findParticipant(meta, botRaw, extractPhone(botRaw))
    if (!bot && botLid) bot = findParticipant(meta, botLid, extractPhone(botLid))
    return !!bot && bot.admin != null
}
async function isadminn(m, userJid) {
    if (!m.isGroup) return false
    const target = parsedJid(userJid)
    const meta = await m.client.groupMetadata(m.chat)
    const member = findParticipant(meta, target, extractPhone(target))
    return !!member && member.admin != null
}

async function loadList(botJid, key) {
    const l = await scoped(botJid).botGet(key)
    return Array.isArray(l) ? l : []
}
async function saveList(botJid, key, list) { return scoped(botJid).botSet(key, list) }

async function isSudo(jid, botJid) { return (await loadList(botJid, 'sudo')).includes(extractPhone(jid)) }
async function addSudo(phone, botJid) { const l = await loadList(botJid, 'sudo'); if (!l.includes(phone)) { l.push(phone); await saveList(botJid, 'sudo', l); return true } return false }
async function removeSudo(phone, botJid) { const l = await loadList(botJid, 'sudo'); const i = l.indexOf(phone); if (i === -1) return false; l.splice(i, 1); await saveList(botJid, 'sudo', l); return true }

async function isPremium(jid, botJid) { return (await loadList(botJid, 'premium')).includes(extractPhone(jid)) }
async function addPremium(phone, botJid) { const l = await loadList(botJid, 'premium'); if (!l.includes(phone)) { l.push(phone); await saveList(botJid, 'premium', l); return true } return false }
async function removePremium(phone, botJid) { const l = await loadList(botJid, 'premium'); const i = l.indexOf(phone); if (i === -1) return false; l.splice(i, 1); await saveList(botJid, 'premium', l); return true }

async function isBanned(jid, botJid) { return (await loadList(botJid, 'banned')).includes(extractPhone(jid)) }
async function addBan(phone, botJid) { const l = await loadList(botJid, 'banned'); if (!l.includes(phone)) { l.push(phone); await saveList(botJid, 'banned', l); return true } return false }
async function removeBan(phone, botJid) { const l = await loadList(botJid, 'banned'); const i = l.indexOf(phone); if (i === -1) return false; l.splice(i, 1); await saveList(botJid, 'banned', l); return true }
async function getBannedList(botJid) { return loadList(botJid, 'banned') }

async function isPermitted(chat, jid, botJid) {
    const list = (await scoped(botJid).botGet('permitted::' + chat)) || []
    return list.includes(extractPhone(jid))
}

async function canExecuteCommand(m, command, cfg) {
    if (m.isCreator) return true
    if (await isSudo(m.sender, m.botJid)) return true
    if (command.fromMe) return false
    const mode = cfg.mode || 'public'
    if (mode === 'private') return false
    if (command.groupAdmin) {
        if (!m.isGroup) return false
        if (await isAdmin(m)) return true
        return isPermitted(m.chat, m.sender, m.botJid)
    }
    if (command.groupOnly && !m.isGroup) return false
    return true
}
function handleCommandError(sock, m, err, msg = null) {
    const e = err.message?.toLowerCase() || ''
    if (e.includes('not-authorized') || e.includes('admin')) { sock.sendMessage(m.chat, { text: 'Bot needs to be admin.' }, { quoted: m }); return }
    if (msg) sock.sendMessage(m.chat, { text: msg }, { quoted: m })
}

module.exports = {
    extractPhone, normalizeJid, jidsMatch, parseMention, toJid, parsedJid, extractUrlsFromString, rand, sleep,
    getOwnerJids, setCreatorFlag, isAdmin, isBotAdmin, isadminn,
    isSudo, addSudo, removeSudo, isPremium, addPremium, removePremium,
    isBanned, addBan, removeBan, getBannedList, isPermitted,
    canExecuteCommand, handleCommandError
}
