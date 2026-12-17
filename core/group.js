const { normalizeJid, extractPhone, isAdmin, isBotAdmin } = require('./sml')
const { getBuffer, getGroupSetting, systemBox } = require('./util')
const { scoped } = require('./db')
const { incrementWarn, resetWarns, WARN_LIMIT } = require('./db').warn

const userMsgMap = new Map()
const LINK_RX = /(?:https?:\/\/)?(?:www\.)?[a-zA-Z0-9\-]+(?:\.[a-zA-Z]{2,})(?:\/[^\s]*)?/i
const OBF_RX = /h[\s\W]*t[\s\W]*t[\s\W]*p[\s\W]*s?[\s\W]*:[\s\W]*\/[\s\W]*\//i
const DOT_RX = /\b\w+\s+dot\s+\w{2,}\b/i
const STATUS_RX = /@s\.whatsapp\.net|@everyone|@all/i

function containsLink(text) { if (!text) return false; if (LINK_RX.test(text) || OBF_RX.test(text) || DOT_RX.test(text)) return true; const c = text.replace(/[\s.,\/#!$%\^&\*;:{}=\-_`~()\[\]]/g, ''); return /[a-zA-Z0-9]{3,}\.[a-zA-Z]{2,}/.test(c) }
function isGcStatusPost(m) { if (m.key?.remoteJid?.endsWith('@newsletter')) return true; if (m.message?.protocolMessage?.type === 7) return true; return false }
function containsStatusMention(text, jids = []) { if (text && STATUS_RX.test(text)) return true; return jids.some(j => j === 'status@broadcast' || j?.includes('@broadcast')) }
async function tryDelete(sock, chatId, key, retries = 3) { for (let i = 0; i < retries; i++) { try { await sock.sendMessage(chatId, { delete: key }); return true } catch { await new Promise(r => setTimeout(r, (i + 1) * 500)) } } return false }

async function sendViolation(sock, botJid, chatId, userJid, type, action, originalMsg, customReason) {
    const mention = '@' + userJid.split('@')[0]
    const MSGS = { LINKS: mention + ' links are not allowed here.', BADWORDS: mention + ' bad words are not allowed here.', SPAM: mention + ' spam is not allowed here.', BOTS: mention + ' bots are not allowed here.', STATUSMENTION: mention + ' status mentions are not allowed here.', GCMENTION: mention + ' mass mentions are not allowed here.', GCSTATUS: mention + ' posting to group status is not allowed.', MANUAL: customReason ? mention + ' ' + customReason : mention + ' you have been warned.' }
    const msg = MSGS[type] || (mention + ' this is not allowed here.')
    if (action === 'delete') { await sock.sendMessage(chatId, { text: msg, mentions: [userJid] }, { quoted: originalMsg }); await tryDelete(sock, chatId, originalMsg.key) }
    else if (action === 'kick') { await sock.sendMessage(chatId, { text: msg + ' goodbye.', mentions: [userJid] }, { quoted: originalMsg }); await tryDelete(sock, chatId, originalMsg.key); await sock.groupParticipantsUpdate(chatId, [userJid], 'remove') }
    else if (action === 'warn') {
        const count = await incrementWarn(botJid, chatId, userJid)
        if (type === 'MANUAL') {
            await sock.sendMessage(chatId, { text: systemBox('WARNING', ['USER: ' + mention, 'REASON: ' + (customReason || 'not specified'), 'COUNT: ' + count + '/' + WARN_LIMIT], ['ISSUED BY: @' + (originalMsg.sender || '').split('@')[0]]), mentions: [userJid, originalMsg.sender] })
        } else {
            await sock.sendMessage(chatId, { text: msg + ' warning (' + count + '/' + WARN_LIMIT + ') — ' + (WARN_LIMIT - count) + ' remaining', mentions: [userJid] }, { quoted: originalMsg })
            await tryDelete(sock, chatId, originalMsg.key)
        }
        if (count >= WARN_LIMIT) {
            await sock.sendMessage(chatId, { text: systemBox('AUTOKICK', ['USER: ' + mention], ['REASON: warnings exceeded']), mentions: [userJid] })
            await sock.groupParticipantsUpdate(chatId, [userJid], 'remove')
            await resetWarns(botJid, chatId, userJid)
        }
    }
}

const DEFAULT_WELCOME = '_user:_ @user\n_group:_ @gname\n_members:_ @count\n_hope you have a nice stay_'
const DEFAULT_GOODBYE = '_user:_ @user\n_group:_ @gname\n_members:_ @count\n_hope you had a nice stay_'

async function handleGroupUpdate(sock, chatUpdate) {
    if (chatUpdate?.type !== 'groups.participants.update') return false
    const { action, participants, id } = chatUpdate
    if (!participants?.length) return true
    const chatId = id
    if (!chatId) return true
    const botJid = normalizeJid(sock.user?.id)

    let metadata
    try { metadata = await sock.groupMetadata(chatId) } catch { return true }

    const botRaw = sock.user?.id?.split(':')[0].split('@')[0]
    const botP = (metadata.participants || []).find(p => p.id.split('@')[0].split(':')[0] === botRaw)
    const isBotAdminFlag = botP?.admin === 'admin' || botP?.admin === 'superadmin'

    for (const pJid of participants) {
        if (action === 'add') {
            const akickList = (await scoped(botJid).botGet('akick')) || []
            if (Array.isArray(akickList) && akickList.includes(pJid)) {
                try { await sock.groupParticipantsUpdate(chatId, [pJid], 'remove') } catch {}
                continue
            }
        }
        if (action === 'add' || action === 'remove') {
            const gs = await getGroupSetting(botJid, 'welcome', chatId)
            const shouldSend = action === 'add' ? gs.enabled !== false : gs.goodbyeEnabled !== false
            if (shouldSend) {
                const template = action === 'add' ? (gs.welcome || DEFAULT_WELCOME) : (gs.goodbye || DEFAULT_GOODBYE)
                const message = template.replace(/@user/g, '@' + pJid.split('@')[0]).replace(/@count/g, metadata.participants.length).replace(/@gname/g, metadata.subject || 'group')
                try {
                    const ppUrl = await sock.profilePictureUrl(pJid, 'image')
                    const buf = await getBuffer(ppUrl)
                    await sock.sendMessage(chatId, { image: buf, caption: message, mentions: [pJid] })
                } catch {
                    await sock.sendMessage(chatId, { text: message, mentions: [pJid] })
                }
            }
        }
        if (isBotAdminFlag && (action === 'promote' || action === 'demote')) {
            const settings = await getGroupSetting(botJid, 'antipromote', chatId)
            const isPromote = action === 'promote' && settings.antipromote?.enabled
            const isDemote = action === 'demote' && settings.antidemote?.enabled
            if (isPromote || isDemote) {
                const actorJid = normalizeJid(chatUpdate.actor || sock.user?.id || '')
                const actorRaw = actorJid.split(':')[0].split('@')[0]
                const actorP = (metadata.participants || []).find(p => p.id.split('@')[0].split(':')[0] === actorRaw)
                if (actorP?.admin !== 'superadmin') {
                    if (isPromote) { await sock.groupParticipantsUpdate(chatId, [pJid], 'demote'); await sock.sendMessage(chatId, { text: "_you shouldn't promote @" + pJid.split('@')[0] + '_', mentions: [pJid] }) }
                    else { await sock.groupParticipantsUpdate(chatId, [pJid], 'promote'); await sock.sendMessage(chatId, { text: "_you shouldn't demote @" + pJid.split('@')[0] + '_', mentions: [pJid] }) }
                }
            }
        }
    }
    return true
}

async function handleGroupProtections(sock, m, text, botJid) {
    const chatId = m.chat
    const senderJid = normalizeJid(m.sender)
    if (extractPhone(senderJid) === extractPhone(botJid)) return false
    if (await isAdmin(m)) return false
    if (!(await isBotAdmin(m))) return false

    const mentionedJids = m.msg?.contextInfo?.mentionedJid || []

    if (isGcStatusPost(m)) { const s = await getGroupSetting(botJid, 'antigcstatus', chatId); if (s?.enabled) { await sendViolation(sock, botJid, chatId, senderJid, 'GCSTATUS', s.action, m); return true } }

    const als = await getGroupSetting(botJid, 'antilink', chatId)
    if (als?.enabled && text && containsLink(text)) { await sendViolation(sock, botJid, chatId, senderJid, 'LINKS', als.action, m); return true }

    const abw = await getGroupSetting(botJid, 'antibadword', chatId)
    if (abw?.enabled && abw.badwords?.length && text) { const lower = text.toLowerCase(); if (abw.badwords.some(w => lower.includes(w.toLowerCase()))) { await sendViolation(sock, botJid, chatId, senderJid, 'BADWORDS', abw.action, m); return true } }

    const asp = await getGroupSetting(botJid, 'antispam', chatId)
    if (asp?.enabled) {
        const now = Date.now()
        const chatMap = userMsgMap.get(chatId) || {}
        const ud = chatMap[senderJid] || { count: 0, first: now }
        if (now - ud.first < (asp.interval || 5) * 1000) {
            ud.count++
            if (ud.count > (asp.maxMessages || 5)) { await sendViolation(sock, botJid, chatId, senderJid, 'SPAM', asp.action, m); delete chatMap[senderJid]; userMsgMap.set(chatId, chatMap); return true }
        } else { ud.count = 1; ud.first = now }
        chatMap[senderJid] = ud
        userMsgMap.set(chatId, chatMap)
    }

    const abt = await getGroupSetting(botJid, 'antibot', chatId)
    if (abt?.enabled) { try { const c = await sock.onWhatsApp(senderJid); if (c?.[0]?.isBusiness) { await sendViolation(sock, botJid, chatId, senderJid, 'BOTS', abt.action, m); return true } } catch {} }

    const astm = await getGroupSetting(botJid, 'antistatusmention', chatId)
    if (astm?.enabled && containsStatusMention(text, mentionedJids)) { await sendViolation(sock, botJid, chatId, senderJid, 'STATUSMENTION', astm.action, m); return true }

    const agcm = await getGroupSetting(botJid, 'antigcmention', chatId)
    if (agcm?.enabled && mentionedJids.length >= (agcm.threshold || 5)) { await sendViolation(sock, botJid, chatId, senderJid, 'GCMENTION', agcm.action, m); return true }

    return false
}

module.exports = { handleGroupUpdate, handleGroupProtections, containsLink, containsStatusMention, isGcStatusPost, sendViolation, resetWarns }
