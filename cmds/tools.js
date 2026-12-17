const { hilter, scoped, extractPhone } = require('../core')
const { getAfk, setAfk, clearAfk, formatDuration } = require('../core/afk')

const store = m => scoped(m.botJid)


hilter({ cmd: 'setcmd', desc: 'bind a command to a sticker', fromMe: true, type: 'tools' }, async (m, text) => {
    try {
        if (!m.quoted?.sticker) return m.reply('_reply to a sticker with the command_\n_example: setcmd ping_')
        if (!text) return m.reply('_provide a command too_')
        const first = text.trim().split(/\s+/)[0]
        const hash = m.quoted.fileSha256 ? Buffer.from(m.quoted.fileSha256).toString('hex') : null
        if (!hash) return m.reply("_couldn't read that sticker_")
        const data = (await store(m).botGet('stk_cmd')) || {}
        data[hash] = text.trim()
        await store(m).botSet('stk_cmd', data)
        return m.reply('_sticker bound to_ *' + first + '*\n_send the sticker to run it_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'delcmd', desc: 'unbind a command from a sticker', fromMe: true, type: 'tools' }, async (m) => {
    try {
        if (!m.quoted?.sticker) return m.reply('_reply to a sticker_')
        const hash = m.quoted.fileSha256 ? Buffer.from(m.quoted.fileSha256).toString('hex') : null
        if (!hash) return m.reply('_hash not found_')
        const data = (await store(m).botGet('stk_cmd')) || {}
        if (!data[hash]) return m.reply('_no command bound to that sticker_')
        const old = data[hash]
        delete data[hash]
        await store(m).botSet('stk_cmd', data)
        return m.reply('_removed binding — was_ *' + old + '*')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'listcmd|listcmds', desc: 'list sticker-bound commands', fromMe: true, type: 'tools' }, async (m) => {
    try {
        const data = (await store(m).botGet('stk_cmd')) || {}
        const rows = Object.entries(data)
        if (!rows.length) return m.reply('_no sticker commands set_')
        return m.reply('*sticker commands*\n\n' + rows.map(([h, c], i) => (i + 1) + '. ' + c + ' — ' + h.slice(0, 10)).join('\n'))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'delcmds', desc: 'delete every sticker command', fromMe: true, type: 'tools' }, async (m) => {
    try {
        const data = (await store(m).botGet('stk_cmd')) || {}
        const n = Object.keys(data).length
        if (!n) return m.reply('_nothing to delete_')
        await store(m).botSet('stk_cmd', {})
        return m.reply('_cleared_ ' + n + ' _binding(s)_')
    } catch (e) { return m.sendErr(e) }
})


hilter({ cmd: 'permit', desc: 'let a user run admin commands here', groupAdmin: true, type: 'tools' }, async (m, text) => {
    try {
        if (!m.isGroup) return m.reply('_groups only_')
        const target = m.mentionedJid?.[0] || m.quoted?.sender
        if (!target) return m.reply('_reply to or mention a user_\n_permit remove @user to revoke_')
        const key = 'permitted::' + m.chat
        let list = (await store(m).botGet(key)) || []
        const phone = extractPhone(target)

        if (text?.toLowerCase().includes('remove')) {
            if (!list.includes(phone)) return m.reply('_that user is not permitted_')
            list = list.filter(p => p !== phone)
            await store(m).botSet(key, list)
            return m.client.sendMessage(m.chat, { text: '_permission removed from_ @' + target.split('@')[0], mentions: [target] }, { quoted: m })
        }
        if (list.includes(phone)) return m.reply('_already permitted_')
        list.push(phone)
        await store(m).botSet(key, list)
        return m.client.sendMessage(m.chat, { text: '@' + target.split('@')[0] + ' _can now use admin commands here_', mentions: [target] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'permitlist', desc: 'list permitted users here', type: 'tools' }, async (m) => {
    try {
        if (!m.isGroup) return m.reply('_groups only_')
        const list = (await store(m).botGet('permitted::' + m.chat)) || []
        if (!list.length) return m.reply('_nobody is permitted here_')
        return m.client.sendMessage(m.chat, {
            text: '*permitted*\n\n' + list.map((p, i) => (i + 1) + '. @' + p).join('\n'),
            mentions: list.map(p => p + '@s.whatsapp.net'),
        }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})


hilter({ cmd: 'ignore', desc: 'ignore this chat', fromMe: true, type: 'bot' }, async (m) => {
    try {
        const list = (await store(m).botGet('ignored')) || []
        if (list.includes(m.chat)) return m.reply('_already ignored_')
        list.push(m.chat)
        await store(m).botSet('ignored', list)
        return m.reply('_chat ignored_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'allow', desc: 'stop ignoring this chat', fromMe: true, type: 'bot' }, async (m) => {
    try {
        let list = (await store(m).botGet('ignored')) || []
        if (!list.includes(m.chat)) return m.reply('_not ignored_')
        list = list.filter(j => j !== m.chat)
        await store(m).botSet('ignored', list)
        return m.reply('_chat allowed again_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'bot', desc: 'turn the bot on or off here', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        let list = (await store(m).botGet('ignored')) || []
        const off = list.includes(m.chat)
        const v = (text || '').trim().toLowerCase()

        if (v === 'off') {
            if (off) return m.reply('_already off here_')
            list.push(m.chat)
            await store(m).botSet('ignored', list)
            return m.reply('_bot off in this chat_')
        }
        if (v === 'on') {
            if (!off) return m.reply('_already on here_')
            list = list.filter(j => j !== m.chat)
            await store(m).botSet('ignored', list)
            return m.reply('_bot on in this chat_')
        }
        return m.reply('_usage: bot on / bot off_\n_currently:_ ' + (off ? '*off*' : '*on*'))
    } catch (e) { return m.sendErr(e) }
})


hilter({ cmd: 'mention', desc: 'list everyone mentioned in a replied message', type: 'tools' }, async (m) => {
    try {
        if (!m.quoted) return m.reply('_reply to a message_')
        const jids = m.quoted.msg?.contextInfo?.mentionedJid || []
        if (!jids.length) return m.reply('_no mentions in that message_')
        return m.client.sendMessage(m.chat, {
            text: '*mentions (' + jids.length + ')*\n\n' + jids.map((j, i) => (i + 1) + '. @' + j.split('@')[0]).join('\n'),
            mentions: jids,
        }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'areact', desc: 'auto react to every message here', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const v = (text || '').trim()
        const cur = await store(m).botGet('areact')
        if (!v) return m.reply(cur ? '_auto react:_ ' + cur + '\n_areact off to disable_' : '_no auto react set_\n_areact <emoji>_')
        if (v.toLowerCase() === 'off') {
            await store(m).botSet('areact', null)
            return m.reply('_auto react disabled_')
        }
        await store(m).botSet('areact', v)
        return m.reply('_auto react set to_ ' + v)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'afk', desc: 'mark yourself away', type: 'tools' }, async (m, text) => {
    try {
        const v = (text || '').trim()
        if (v.toLowerCase() === 'off') {
            const cleared = await clearAfk(m.botJid, m.sender)
            if (!cleared) return m.reply("_you're not afk_")
            return m.client.sendMessage(m.chat, { text: '_welcome back_ @' + m.sender.split('@')[0], mentions: [m.sender] }, { quoted: m })
        }
        const existing = await getAfk(m.botJid, m.sender)
        if (existing) return m.reply('_already afk for_ ' + formatDuration(Date.now() - existing.since) + (existing.reason ? ' — ' + existing.reason : '') + '\n_afk off to come back_')
        await setAfk(m.botJid, m.sender, v, m.pushName)
        return m.client.sendMessage(m.chat, {
            text: '@' + m.sender.split('@')[0] + ' _is now afk_' + (v ? '\n_reason:_ ' + v : ''),
            mentions: [m.sender],
        }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})


async function handleStickerCmd(sock, m, cfg, executeNamedCommand) {
    if (!m.msg?.fileSha256) return false
    const hash = Buffer.from(m.msg.fileSha256).toString('hex')
    const data = (await scoped(m.botJid).botGet('stk_cmd')) || {}
    const bound = data[hash]
    if (!bound) return false
    const i = bound.indexOf(' ')
    const name = (i === -1 ? bound : bound.slice(0, i)).toLowerCase().trim()
    const args = i === -1 ? '' : bound.slice(i + 1).trim()
    if (!name) return false
    return executeNamedCommand(sock, m, name, args, cfg)
}

async function handleAreact(sock, m) {
    if (!m?.key?.id) return false
    const emoji = await scoped(m.botJid).botGet('areact')
    if (!emoji) return false
    await sock.sendMessage(m.chat, { react: { text: emoji, key: m.key } }).catch(() => {})
    return false
}

module.exports = { handleStickerCmd, handleAreact }
