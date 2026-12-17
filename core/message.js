'use strict'
const { downloadMediaMessage } = require('@whiskeysockets/baileys')
const { normalizeJid, jidsMatch, setCreatorFlag } = require('./sml')

const _registry = []
const _map = new Map()

function hilter(meta, handler) {
    const names   = String(meta.cmd).split('|').map(c => c.trim().toLowerCase())
    const primary = names[0]
    const command = {
        name: primary,
        aliases: names.slice(1),
        desc: meta.desc || '',
        type: meta.type || 'misc',
        fromMe: meta.fromMe ?? false,
        groupOnly: meta.groupOnly ?? false,
        groupAdmin: meta.groupAdmin ?? false,
        botAdmin: meta.botAdmin ?? false,
        react: meta.react || null,
        handler
    }
    _registry.push(command)
    for (const name of names) _map.set(name, command)
    return command
}
function getCommand(name)     { return _map.get(name?.toLowerCase()) || null }
function getCommands()        { return _registry }
function getCommandsByType(t) { return _registry.filter(c => c.type === t) }
function getCommandNames()    { return _registry.map(c => c.name) }

function smsg(client, m, cfg = {}) {
    if (!m) return m
    if (m.key) {
        m.id        = m.key.id
        m.isBaileys = m.id?.startsWith('BAE5') && m.id.length === 16
        m.chat      = m.key.remoteJid
        m.fromMe    = m.key.fromMe
        m.isGroup   = m.chat?.endsWith('@g.us') || false
        m.sender    = normalizeJid(
            m.fromMe && client.user?.id || m.participant || m.key.participant || m.chat || ''
        )
        if (m.isGroup) m.participant = normalizeJid(m.key.participant) || ''
    }
    if (m.message) {
        try {
            m.mtype = Object.keys(m.message)[0]
            m.msg   = m.message[m.mtype]
            if (m.mtype === 'viewOnceMessage' || m.mtype === 'viewOnceMessageV2' || m.mtype === 'viewOnceMessageV2Extension') {
                const inner = m.msg.message
                const it    = Object.keys(inner)[0]
                m.msg   = inner[it]
                m.mtype = it
            }
            m.body = m.message.conversation || m.msg?.text || m.msg?.caption || ''
            m.mentionedJid = m.msg?.contextInfo?.mentionedJid || []
            m.image    = m.mtype === 'imageMessage'
            m.video    = m.mtype === 'videoMessage'
            m.audio    = m.mtype === 'audioMessage'
            m.sticker  = m.mtype === 'stickerMessage'
            m.document = m.mtype === 'documentMessage'

            if (m.msg?.contextInfo?.quotedMessage) {
                const qc = m.msg.contextInfo
                const qt = Object.keys(qc.quotedMessage)[0]
                const qm = qc.quotedMessage[qt]
                m.quoted = {
                    mtype: qt,
                    sender: normalizeJid(qc.participant),
                    fromMe: jidsMatch(qc.participant, client.user?.id || ''),
                    message: qc.quotedMessage,
                    key: {
                        remoteJid: m.chat,
                        fromMe: jidsMatch(qc.participant, client.user?.id || ''),
                        id: qc.stanzaId,
                        participant: qc.participant
                    },
                    text: qm?.text || qm?.caption || qm?.conversation || '',
                    image: qt === 'imageMessage',
                    video: qt === 'videoMessage',
                    audio: qt === 'audioMessage',
                    sticker: qt === 'stickerMessage',
                    document: qt === 'documentMessage',
                    isAnimated: qm?.isAnimated || false,
                    media: ['imageMessage','videoMessage','audioMessage','stickerMessage','documentMessage'].includes(qt),
                    mentionedJid: qm?.contextInfo?.mentionedJid || [],
                    fileSha256: qm?.fileSha256,
                    download: () => downloadMediaMessage({
                        key: { remoteJid: m.chat, fromMe: false, id: qc.stanzaId, participant: qc.participant },
                        message: qc.quotedMessage
                    }, 'buffer', {})
                }
            }
        } catch (e) {
            console.error('smsg error:', e.message)
            m.msg = {}
            m.body = ''
        }
    }

    m.text   = m.body || ''
    m.client = client
    m.user   = { jid: normalizeJid(client.user?.id) }
    setCreatorFlag(m, cfg)

    m.download = () => downloadMediaMessage(m, 'buffer', {})
    m.storedMessage = key => {
        try { return require('./msg').getStoredMessage(normalizeJid(client.user?.id), key) } catch { return null }
    }
    m.reply    = (text, chatId = m.chat, opts = {}) =>
        client.sendMessage(chatId, { text: String(text) }, { quoted: m, ...opts })
    m.react    = (emoji) =>
        client.sendMessage(m.chat, { react: { text: emoji, key: m.key } })
    m.send     = async (content, opts = {}, type = 'text') => {
        try {
            if (type === 'text') return client.sendMessage(m.chat, { text: String(content), ...opts }, { quoted: m })
            if (type === 'image') {
                const isLink = typeof content === 'string' && content.startsWith('http')
                return client.sendMessage(m.chat, isLink ? { image: { url: content }, ...opts } : { image: content, ...opts }, { quoted: m })
            }
            if (type === 'video') {
                const isLink = typeof content === 'string' && content.startsWith('http')
                return client.sendMessage(m.chat, isLink ? { video: { url: content }, ...opts } : { video: content, ...opts }, { quoted: m })
            }
            if (type === 'audio') {
                const isLink = typeof content === 'string' && content.startsWith('http')
                return client.sendMessage(m.chat, isLink ? { audio: { url: content }, ...opts } : { audio: content, ...opts }, { quoted: m })
            }
            if (type === 'sticker')  return client.sendMessage(m.chat, { sticker: content, ...opts }, { quoted: m })
            if (type === 'document') return client.sendMessage(m.chat, { document: content, ...opts }, { quoted: m })
            if (type === 'poll')     return client.sendMessage(m.chat, { poll: content, ...opts }, { quoted: m })
        } catch (e) { console.error('m.send error:', e.message) }
    }
    m.sendstk = async (buffer, opts = {}) => {
        const { bufferToSticker } = require('./download')
        const sticker = await bufferToSticker(buffer, opts)
        return client.sendMessage(m.chat, { sticker }, { quoted: m })
    }
    m.sendEditable = async (content, chatId = m.chat, opts = {}) => {
        const sent = await client.sendMessage(chatId, { text: String(content) }, { quoted: m, ...opts })
        return { key: sent.key, edit: (t, editOpts = {}) => client.sendMessage(chatId, { text: String(t), edit: sent.key, ...editOpts }) }
    }
    m.sendErr = async (err) => {
        const msg = `_Error: ${err?.message || String(err)}_`
        try {
            const ownerJid = normalizeJid(client.user?.id)
            await client.sendMessage(ownerJid, { text: `_Command error_\n${msg}` })
        } catch {}
        return m.reply(msg)
    }
    return m
}

module.exports = { smsg, hilter, getCommand, getCommands, getCommandsByType, getCommandNames }
