const { getData, storeData } = require('./db')
const { norm } = require('./db')
const { downloadMediaMessage } = require('@whiskeysockets/baileys')

const CACHE_TTL = 6 * 60 * 60 * 1000
const cache = new Map()
const keyOf = (botJid, id) => norm(botJid) + '::' + id

function storeMsg(m, body) {
    if (!m?.key?.id) return
    cache.set(keyOf(m.client?.user?.id, m.key.id), {
        chat: m.key.remoteJid,
        sender: m.key.participant || m.key.remoteJid,
        body: body || '',
        at: Date.now(),
    })
    if (cache.size > 3000) cache.delete(cache.keys().next().value)
}

function takeMsg(botJid, id) {
    const k = keyOf(botJid, id)
    const v = cache.get(k)
    if (!v) return null
    cache.delete(k)
    if (Date.now() - v.at > CACHE_TTL) return null
    return v
}

async function handleDeleteEvent(sock, m, cfg, inbound = false) {
    const del = m.message?.protocolMessage
    if (!del || del.type !== 0) return false
    if (!cfg.antidelete) return false

    const botJid = norm(sock.user?.id)
    const cached = takeMsg(botJid, del.key?.id)
    if (!cached) return true

    const where = cached.chat?.split('@')[0]
    const who = cached.sender?.split('@')[0].split(':')[0]
    await sock.sendMessage(botJid + '@s.whatsapp.net', {
        text: 'deleted message\nchat: ' + where + '\nby: ' + who + '\n\n' + (cached.body || '(media)'),
    }).catch(() => {})
    return true
}

async function handleUpdateEvent(sock, m, cfg, inbound = false) {
    const upd = m.message?.protocolMessage?.editedMessage
    if (!upd) return false
    if (!cfg.antiedit) return false

    const before = getData('__noop') && null
    const newBody = upd.conversation || upd.extendedTextMessage?.text || ''
    if (!newBody) return true

    const botJid = norm(sock.user?.id)
    await sock.sendMessage(botJid + '@s.whatsapp.net', {
        text: 'edited message\nchat: ' + (m.key?.remoteJid || '').split('@')[0] + '\n\n' + newBody,
    }).catch(() => {})
    return true
}

async function handleStatus(sock, m, cfg) {
    try {
        if (cfg.autoviewstatus) await sock.readMessages([m.key])
        if (cfg.autolikestatus) {
            const emoji = cfg.statuslike?.emoji || '❤️'
            await sock.sendMessage(m.key.remoteJid, {
                react: { text: emoji, key: m.key },
            }).catch(() => {})
        }
    } catch {}
}

async function handlePollUpdate(sock, updates) {
    for (const u of updates || []) {
        const poll = u.update?.pollUpdates
        if (!poll) continue
    }
}

module.exports = { storeMsg, handleDeleteEvent, handleUpdateEvent, handleStatus, handlePollUpdate }
