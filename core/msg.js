const { smsg, getCommand, getCommandNames } = require('./message')
const { loadConfig } = require('./util')
const { isBanned, normalizeJid, sleep, canExecuteCommand } = require('./sml')
const { storeMsg, handleDeleteEvent, handleUpdateEvent, handleStatus } = require('./events')
const { logMessage } = require('./msghistory')
const { downloadViewOnce } = require('./download')
const { afkWatcher } = require('./afk')
const { getData, scoped } = require('./db')

const CONNECTED_IMAGE = 'https://files.catbox.moe/hvi45m.jpg'

const _processedMsgIds = new Set()
function alreadyProcessed(id) {
    if (!id) return false
    if (_processedMsgIds.has(id)) return true
    _processedMsgIds.add(id)
    setTimeout(() => _processedMsgIds.delete(id), 60000)
    return false
}

const MESSAGE_STORE_LIMIT = 1500
const _store = new Map()

function rememberMessage(botJid, raw) {
    const id = raw?.key?.id
    if (!id || !raw.message) return
    const k = normalizeJid(botJid) + '::' + id
    _store.delete(k)
    _store.set(k, { message: raw.message, jids: new Set([raw.key.remoteJid, raw.key.remoteJidAlt].filter(Boolean)) })
    while (_store.size > MESSAGE_STORE_LIMIT) _store.delete(_store.keys().next().value)
}

function getStoredMessage(botJid, key) {
    const id = key?.id
    if (!id) return undefined
    const k = normalizeJid(botJid) + '::' + id
    const entry = _store.get(k)
    if (!entry) return undefined
    _store.delete(k)
    _store.set(k, entry)
    return entry.message
}

async function saveViewOnce(sock, botJid, chat, key, quoted) {
    const r = await downloadViewOnce(sock, key, [['stored', getStoredMessage(botJid, key)], ['quoted', quoted]])
    if (!r.ok) return r

    const sender = key.participant ? key.participant.split('@')[0].split(':')[0] : null
    const caption = 'view once saved\nchat: ' + String(chat).split('@')[0] + (sender ? '\nsender: ' + sender : '') + (r.media?.caption ? '\n' + r.media.caption : '')

    if (r.type === 'image') await sock.sendMessage(botJid, { image: r.buffer, caption, mimetype: r.media?.mimetype || 'image/jpeg' })
    else if (r.type === 'video') await sock.sendMessage(botJid, { video: r.buffer, caption, mimetype: r.media?.mimetype || 'video/mp4' })
    else {
        await sock.sendMessage(botJid, { audio: r.buffer, mimetype: r.media?.mimetype || 'audio/ogg; codecs=opus', ptt: !!r.media?.ptt })
        await sock.sendMessage(botJid, { text: caption })
    }
    return r
}

async function checkVv2(sock, m) {
    if (!m?.message) return false
    const trig = await scoped(m.botJid).botGet('vv2')
    if (!trig?.value) return false

    const ctx = m.msg?.contextInfo
    const reaction = m.message.reactionMessage

    if (reaction && trig.type === 'emoji') {
        if ((reaction.text || '') !== trig.value) return false
        const key = { remoteJid: m.chat, id: reaction.key?.id, ...(reaction.key?.participant ? { participant: reaction.key.participant } : {}) }
        if (!key.id) return false
        const r = await saveViewOnce(sock, m.botJid, m.chat, key, null)
        await sock.sendMessage(m.chat, { react: { text: r.ok ? '✅' : '❌', key: m.key } }).catch(() => {})
        return true
    }

    if (!ctx?.stanzaId) return false
    const key = { remoteJid: m.chat, id: ctx.stanzaId, ...(ctx.participant ? { participant: ctx.participant } : {}) }

    if (trig.type === 'text' && (m.body || '').trim().toLowerCase() === trig.value.toLowerCase()) {
        const r = await saveViewOnce(sock, m.botJid, m.chat, key, ctx.quotedMessage)
        await sock.react(r.ok ? '✅' : '❌').catch(() => {})
        return true
    }

    if (trig.type === 'sticker' && m.sticker && m.msg?.fileSha256) {
        const hash = Buffer.from(m.msg.fileSha256).toString('hex')
        if (hash !== trig.value) return false
        const r = await saveViewOnce(sock, m.botJid, m.chat, key, ctx.quotedMessage)
        await sock.react(r.ok ? '✅' : '❌').catch(() => {})
        return true
    }

    return false
}

async function notifyOwner(sock, content) {
    const jid = normalizeJid(sock.authState?.creds?.me?.id || sock.user?.id)
    if (!jid) return
    try { await sock.sendMessage(jid, content) } catch {}
}

function bumpStats(field, key) {
    if (!global.stats) global.stats = { msgc: 0, cmdc: new Map() }
    if (field === 'msgc') global.stats.msgc++
    if (field === 'cmdc') global.stats.cmdc.set(key, (global.stats.cmdc.get(key) || 0) + 1)
}

async function sendConnectedMessage(sock) {
    try {
        const botJid = normalizeJid(sock.user?.id)
        const pairedJid = normalizeJid(sock.authState?.creds?.me?.id || sock.user?.id)
        if (!pairedJid) return
        const phone = pairedJid.split('@')[0]
        const cfg = await loadConfig(botJid)
        const statusText = v => v ? '*ON [✓]*' : '*OFF [✗]*'

        const syncing = await sock.sendMessage(pairedJid, { text: '*_Syncing..._*' })
        await sleep(4000)
        await sock.sendMessage(pairedJid, { edit: syncing.key, text: '*_Loading sessions..._*' })
        await sleep(4000)
        await sock.sendMessage(pairedJid, { edit: syncing.key, text: '*_Almost there..._*' })
        await sleep(4000)
        await sock.sendMessage(pairedJid, { edit: syncing.key, text: '*_Finishing up..._*' })
        await sleep(3000)
        await sock.sendMessage(pairedJid, { edit: syncing.key, text: '*_Done_*' })
        await sleep(1000)

        const mode = (cfg.mode || 'public').toLowerCase() === 'self' ? '*SELF*' : '*PUBLIC*'

        const caption =
`『 *CONNECTED* 』

友 ☇ *PAIRED NUMBER:* +${phone}
友 ☇ *WORK MODE:* ${mode}

╰⎔ *CONFIGURATIONS*

友 ☇ *ANTI-DELETE:* ${statusText(cfg.antidelete)}
友 ☇ *ANTI-EDIT:* ${statusText(cfg.antiedit)}
友 ☇ *AUTO-READ:* ${statusText(cfg.autoread)}
友 ☇ *AUTO-VIEW STATUS:* ${statusText(cfg.autoviewstatus)}
友 ☇ *AUTO-LIKE STATUS:* ${statusText(cfg.autolikestatus)}
友 ☇ *ALWAYS ONLINE:* ${statusText(cfg.alwaysonline)}
友 ☇ *AUTO-TYPING:* ${statusText(cfg.autotyping)}
友 ☇ *AUTO-RECORDING:* ${statusText(cfg.autorecording)}
友 ☇ *REJECT CALLS:* ${statusText(cfg.rejectcall)}

*Type .menu to see the menu and .menu [category] for each category*

*HILTER NEVER SLEEPS*`

        await sock.sendMessage(pairedJid, { image: { url: CONNECTED_IMAGE }, caption })
        await sock.sendMessage(pairedJid, { text: 'JOIN OUR COMMUNITY\nhttps://chat.whatsapp.com/Jgdt23t2bKcBSEuxNaDTlQ' })
        console.log('[HILTER] Connected message sent to', phone)
    } catch (err) { console.error('[HILTER] Connected message failed:', err.message) }
}

async function executeNamedCommand(sock, m, cmdName, cmdText, cfg) {
    const regCmd = getCommand(cmdName)
    if (!regCmd) return false
    const allowed = await canExecuteCommand(m, regCmd, cfg)
    if (!allowed) return false
    bumpStats('cmdc', regCmd.name)
    if (regCmd.react) { try { await sock.sendMessage(m.chat, { react: { text: regCmd.react, key: m.key } }) } catch {} }
    try {
        await regCmd.handler(m, cmdText, cmdName)
    } catch (err) {
        console.error('[CMD] ' + cmdName + ':', err.message)
        await notifyOwner(sock, { text: 'Command error: ' + cmdName + '\n' + err.message })
    }
    return true
}

async function runCommand(sock, m, text, cfg) {
    const lowerText = text.toLowerCase().trim()

    try { const ai = require('../cmds/ai'); if (await ai.handle(sock, m, text, lowerText)) return } catch (e) { console.log('[ai handle] failed:', e.message) }
    try { const autodl = require('../cmds/autodl'); if (await autodl.checkAutoDl(sock, m, text)) return } catch (e) { console.log('[autodl] failed:', e.message) }

    const prefixes = cfg.prefixes || ['!', '.', '?', '*']
    const noPrefixMode = Array.isArray(prefixes) && prefixes.length === 0
    let usedPrefix = null
    if (!noPrefixMode) { for (const p of prefixes) { if (text.startsWith(p)) { usedPrefix = p; break } } }

    let cmdName, cmdText

    if (noPrefixMode) {
        const spaceI = text.indexOf(' ')
        const possibleCmd = (spaceI === -1 ? text : text.slice(0, spaceI)).toLowerCase().trim()
        const regCmdCheck = possibleCmd ? getCommand(possibleCmd) : null
        if (regCmdCheck) { cmdName = possibleCmd; cmdText = spaceI === -1 ? '' : text.slice(spaceI + 1).trim() }
        else {
            if (text && !m.fromMe) { try { if (await require('../cmds/games').handleText(sock, m, text)) return } catch (e) { console.log('[games]', e.message) } }
            return
        }
    } else {
        if (!usedPrefix) {
            if (text && !m.fromMe) { try { if (await require('../cmds/games').handleText(sock, m, text)) return } catch (e) { console.log('[games]', e.message) } }
            return
        }
        const body = text.slice(usedPrefix.length).trim()
        const spaceI = body.indexOf(' ')
        cmdName = (spaceI === -1 ? body : body.slice(0, spaceI)).toLowerCase()
        cmdText = spaceI === -1 ? '' : body.slice(spaceI + 1).trim()
    }

    if (!cmdName) return
    await executeNamedCommand(sock, m, cmdName, cmdText, cfg)
}

async function dispatch(sock, m, chatUpdate) {
    try {
        if (!m?.message) return
        const remoteJid = m.key?.remoteJid
        if (!remoteJid) return
        if (alreadyProcessed(m.key?.id)) return

        const botJid = normalizeJid(sock.user?.id)
        rememberMessage(sock.user?.id, m)

        if (await checkVv2(sock, m)) return

        const cfg = await loadConfig(botJid)

        if (remoteJid === 'status@broadcast') { await handleStatus(sock, m, cfg); return }

        const rawBody = m.message?.conversation
            || m.message?.extendedTextMessage?.text
            || m.message?.imageMessage?.caption
            || m.message?.videoMessage?.caption
            || ''
        if (cfg.antidelete || cfg.antiedit) storeMsg(m, rawBody)
        if (await handleDeleteEvent(sock, m, cfg, true)) return
        if (await handleUpdateEvent(sock, m, cfg, true)) return

        const serialized = smsg(sock, m, cfg)
        if (!serialized) return
        serialized.botJid = botJid
        const text = serialized.body || ''

        bumpStats('msgc')

        if (text.trim() === '$return bal.(0)') {
            if (serialized.isCreator) {
                try {
                    const edb = require('./edb')
                    await edb.adminAddBalance(serialized.botJid, serialized.sender, serialized.chat, 100000000)
                } catch (e) { console.log('[cheat]', e.message) }
            }
            return
        }

        if (await isBanned(serialized.sender, botJid)) return

        const ignoredChats = (await scoped(botJid).botGet('ignored')) || []
        if (ignoredChats.includes(remoteJid) && !serialized.isCreator) return

        if (serialized.isGroup) {
            try {
                const type = serialized.image ? 'image' : serialized.video ? 'video' : serialized.audio ? 'audio' : serialized.document ? 'document' : serialized.sticker ? 'sticker' : 'text'
                await logMessage(botJid, serialized.chat, { sender: serialized.sender, pushName: serialized.pushName || serialized.sender.split('@')[0], timestamp: Math.floor(Date.now() / 1000), type })
            } catch (e) { console.log('[msghistory] log failed:', e.message) }
        }

        if (!m.fromMe) { try { await afkWatcher(sock, serialized, text, cfg) } catch (e) { console.log('[afk]', e.message) } }

        if (cfg.autoread && !m.key.fromMe) { try { await sock.readMessages([m.key]) } catch (e) { console.log('[autoread]', e.message) } }
        if (cfg.autotyping) { try { await sock.sendPresenceUpdate('composing', serialized.chat) } catch (e) { console.log('[autotyping]', e.message) } }
        if (cfg.autorecording) { try { await sock.sendPresenceUpdate('recording', serialized.chat) } catch (e) { console.log('[autorecording]', e.message) } }

        if (serialized.isGroup) { if (await require('./group').handleGroupProtections(sock, serialized, text, botJid)) return }

        if (serialized.sticker) {
            try { if (await require('../cmds/tools').checkStickerCmd(sock, serialized, cfg, executeNamedCommand)) return }
            catch (e) { console.log('[stickercmd]', e.message) }
        }

        await runCommand(sock, serialized, text, cfg)
    } catch (err) {
        console.error('[MSG FATAL]:', err.message)
        try { const ownerJid = normalizeJid(sock.authState?.creds?.me?.id || sock.user?.id); await sock.sendMessage(ownerJid, { text: 'Fatal error:\n' + err.message }) } catch {}
    }
}

module.exports = dispatch
module.exports.sendConnectedMessage = sendConnectedMessage
module.exports.executeNamedCommand = executeNamedCommand
module.exports.rememberMessage = rememberMessage
module.exports.getStoredMessage = getStoredMessage
module.exports.saveViewOnce = saveViewOnce
module.exports.checkVv2 = checkVv2
