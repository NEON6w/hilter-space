const { hilter, getCommands, addBan, removeBan, getBannedList, extractPhone, loadConfig, runtime, systemBox, normalizeJid, scoped, addSudo, removeSudo, addPremium, removePremium } = require('../core')
const { exec } = require('child_process')

hilter({ cmd: 'ping', desc: 'check bot ping', react: '🙂', type: 'bot' }, async (m) => {
    try {
        const start = performance.now()
        const msg = await m.sendEditable('pinging...')
        const ping = Math.round(performance.now() - start)
        await msg.edit('pong! ' + ping + 'ms')
    } catch (e) { return m.sendErr(e) }
})

async function resolveTarget(m, text) {
    if (m.isGroup) {
        if (m.mentionedJid?.length) return extractPhone(m.mentionedJid[0])
        if (m.quoted?.sender) return extractPhone(m.quoted.sender)
        return null
    }
    if (text) return text.replace(/[^\d]/g, '')
    return null
}

hilter({ cmd: 'ban', desc: 'ban a user from using the bot', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        if (m.isCreator && phone === extractPhone(m.sender)) return m.reply('why would you want to do that?')
        const added = await addBan(phone, m.botJid)
        return m.reply(added ? 'user is now banned' : 'user is already banned')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'unban', desc: 'unban a user', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        const removed = await removeBan(phone, m.botJid)
        return m.reply(removed ? 'user is now unbanned' : 'user is not banned')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'banlist', desc: 'show all banned users', fromMe: true, type: 'bot' }, async (m) => {
    try {
        const list = await getBannedList(m.botJid)
        if (!list.length) return m.reply('no users are currently banned')
        const mentions = list.map(phone => phone + '@s.whatsapp.net')
        const lines = list.map((phone, i) => (i + 1) + '. @' + phone)
        return m.client.sendMessage(m.chat, { text: 'banned users:\n\n' + lines.join('\n'), mentions }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'sudo', desc: 'grant sudo to a user', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        const added = await addSudo(phone, m.botJid)
        return m.reply(added ? 'user is now sudo' : 'user is already sudo')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'unsudo', desc: 'revoke sudo from a user', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        const removed = await removeSudo(phone, m.botJid)
        return m.reply(removed ? 'user is no longer sudo' : 'user is not sudo')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'sudolist', desc: 'show all sudo users', fromMe: true, type: 'bot' }, async (m) => {
    try {
        const list = (await scoped(m.botJid).botGet('sudo')) || []
        if (!list.length) return m.reply('no sudo users')
        const mentions = list.map(p => p + '@s.whatsapp.net')
        return m.client.sendMessage(m.chat, { text: 'sudo users:\n\n' + list.map((p, i) => (i + 1) + '. @' + p).join('\n'), mentions }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'premium', desc: 'grant premium to a user', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        const added = await addPremium(phone, m.botJid)
        return m.reply(added ? 'user is now premium' : 'user is already premium')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'unpremium', desc: 'revoke premium from a user', fromMe: true, type: 'bot' }, async (m, text) => {
    try {
        const phone = await resolveTarget(m, text)
        if (!phone) return m.reply('reply, mention or send a number')
        const removed = await removePremium(phone, m.botJid)
        return m.reply(removed ? 'user is no longer premium' : 'user is not premium')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'premiumlist', desc: 'show all premium users', fromMe: true, type: 'bot' }, async (m) => {
    try {
        const list = (await scoped(m.botJid).botGet('premium')) || []
        if (!list.length) return m.reply('no premium users')
        const mentions = list.map(p => p + '@s.whatsapp.net')
        return m.client.sendMessage(m.chat, { text: 'premium users:\n\n' + list.map((p, i) => (i + 1) + '. @' + p).join('\n'), mentions }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'uptime', desc: "check the bot's uptime", react: '💨', type: 'bot' }, async (m) => {
    try { return m.reply('uptime: ' + runtime(process.uptime())) } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'runtime', desc: 'get bot runtime with detailed status', type: 'bot' }, async (m) => {
    try {
        return m.reply(systemBox('RUNTIME', [], ['UPTIME: ' + runtime(process.uptime()), 'MEMORY: ' + (process.memoryUsage().heapUsed / 1024 / 1024).toFixed(2) + 'MB', 'PID: ' + process.pid, 'NODE: ' + process.version, 'PLATFORM: ' + process.platform]))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'quoted', desc: 'resend the message a reply was itself replying to', type: 'tools' }, async (m) => {
    try {
        if (!m.quoted) return m.reply('reply to a message that itself replies to something')
        const innerCtx = m.quoted.message?.extendedTextMessage?.contextInfo || m.quoted.message?.[Object.keys(m.quoted.message)[0]]?.contextInfo
        const innerQuoted = innerCtx?.quotedMessage
        if (!innerQuoted) return m.reply("that message isn't a reply to anything")
        const innerType = Object.keys(innerQuoted)[0]
        const innerSender = innerCtx.participant

        if (innerType === 'conversation' || innerType === 'extendedTextMessage') {
            const txt = innerQuoted.conversation || innerQuoted.extendedTextMessage?.text
            return m.reply('original message from @' + (innerSender || '').split('@')[0] + ':\n\n' + txt)
        }
        const { downloadMediaMessage } = require('@whiskeysockets/baileys')
        const buf = await downloadMediaMessage({ key: { remoteJid: m.chat, id: innerCtx.stanzaId, participant: innerSender, fromMe: false }, message: innerQuoted }, 'buffer', {})
        const typeMap = { imageMessage: 'image', videoMessage: 'video', audioMessage: 'audio', stickerMessage: 'sticker', documentMessage: 'document' }
        return m.send(buf, {}, typeMap[innerType] || 'document')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'list', desc: 'list all commands with descriptions', react: '☯️', type: 'help' }, async (m) => {
    try {
        let out = '', count = 1
        for (const cmd of getCommands()) out += count++ + '. *' + cmd.name + '*\n' + (cmd.desc || '') + '\n\n'
        return m.reply(out.trim())
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'owner', desc: "send this session's owner contact", type: 'bot' }, async (m) => {
    try {
        const cfg = await loadConfig(m.botJid)
        const ownerPhone = m.botJid.split('@')[0]
        const vcard = 'BEGIN:VCARD\nVERSION:3.0\nFN:' + (cfg.ownerName || 'Owner') + '\nTEL;type=CELL;type=VOICE;waid=' + ownerPhone + ':' + ownerPhone + '\nEND:VCARD'
        return m.client.sendMessage(m.chat, { contacts: { displayName: cfg.ownerName || 'Owner', contacts: [{ vcard }] } }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'repo|sc|script', desc: 'send the repository link', type: 'bot' }, async (m) => {
    try { return m.reply(systemBox('REPOSITORY', [], ['LINK: https://github.com/NEON6w/hilter-space.git', 'DESC: WhatsApp bot built with Baileys'])) } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'update', desc: 'pull latest changes from the repo', fromMe: true, type: 'bot' }, async (m) => {
    try {
        const status = await m.sendEditable('checking for updates...')
        exec('git pull https://github.com/NEON6w/hilter-space.git main', { cwd: process.cwd() }, async (err, stdout) => {
            if (err) { await status.edit('update failed: ' + err.message); return }
            if (/Already up to date/i.test(stdout)) { await status.edit('already up to date'); return }
            await status.edit('updated:\n' + stdout.trim().slice(0, 1200) + '\n\nrestart with !restart to apply')
        })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'restart|reboot', desc: 'restart the bot process', fromMe: true, type: 'process' }, async (m) => {
    try {
        await m.reply('restarting...')
        process.exit(0)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'shutdown', desc: 'shut the bot down', fromMe: true, type: 'process' }, async (m) => {
    try {
        await m.reply('shutting down...')
        process.exit(0)
    } catch (e) { return m.sendErr(e) }
})
