const { hilter, isBotAdmin, scoped, parsedJid, systemBox, sendViolation, resetWarns, loadConfig } = require('../core')
const { getHistory } = require('../core/msghistory')

function formatTimeAgo(seconds) {
    if (seconds < 60) return seconds + 's ago'
    if (seconds < 3600) return Math.floor(seconds / 60) + 'm ago'
    if (seconds < 86400) return Math.floor(seconds / 3600) + 'h ago'
    return Math.floor(seconds / 86400) + 'd ago'
}

hilter({ cmd: 'warn', desc: 'warn a user, kicks if warnings exceed the limit', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('_bot needs to be admin_')
        const user = m.mentionedJid?.[0] || m.quoted?.sender
        if (!user) return m.reply('_mention or reply to a user, or use !warn reset to clear their warnings_')
        if (text?.toLowerCase().trim() === 'reset') {
            const cleared = await resetWarns(m.botJid, m.chat, user)
            return m.reply(cleared ? '_warnings cleared_' : "_user hasn't been warned before_")
        }
        const reason = text?.trim() || null
        await sendViolation(m.client, m.botJid, m.chat, user, 'MANUAL', 'warn', m, reason)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'akick', desc: 'permanently auto-kick a user from any group they rejoin', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('_bot needs to be admin_')
        const args = (text || '').trim().split(/\s+/)
        const isRemove = args[0]?.toLowerCase() === 'remove'
        const numberArg = isRemove ? args[1] : args[0]
        const user = m.mentionedJid?.[0] || m.quoted?.sender || (numberArg ? parsedJid(numberArg) : null)
        if (!user) return m.reply('_reply to or mention a member_\n_to remove: !akick remove 234xxxxxxxxx_')

        let list = (await scoped(m.botJid).botGet('akick')) || []
        if (!Array.isArray(list)) list = []

        if (isRemove) {
            if (!list.includes(user)) return m.reply('_user is not on the auto-kick list_')
            list = list.filter(e => e !== user)
            await scoped(m.botJid).botSet('akick', list)
            return m.reply('_user is now free_')
        }

        if (!list.includes(user)) { list.push(user); await scoped(m.botJid).botSet('akick', list) }
        await m.client.groupParticipantsUpdate(m.chat, [user], 'remove')

        const cfg = await loadConfig(m.botJid)
        if (cfg.kickAndBlock) { try { await m.client.updateBlockStatus(user, 'block') } catch {} }

        return m.client.sendMessage(m.chat, { text: systemBox('AUTOKICK', ['USER: @' + user.split('@')[0]], ['STATUS: removed and blacklisted']), mentions: [user] }, { quoted: m })
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'msgs', desc: 'show message stats for this group', groupAdmin: true, type: 'tools' }, async (m, text) => {
    try {
        const rows = await getHistory(m.botJid, m.chat, 99999)
        if (!rows.length) return m.reply('_no messages found_')
        const stats = {}
        const now = Math.floor(Date.now() / 1000)
        for (const row of rows) {
            const jid = row.sender.split('@')[0]
            if (!stats[jid]) stats[jid] = { name: row.pushName || jid, total: 0, text: 0, sticker: 0, image: 0, video: 0, audio: 0, document: 0, others: 0, lastSeen: row.timestamp }
            stats[jid].total++
            if (stats[jid][row.type] !== undefined) stats[jid][row.type]++
            else stats[jid].others++
            if (row.timestamp > stats[jid].lastSeen) stats[jid].lastSeen = row.timestamp
        }
        const sorted = Object.entries(stats).sort((a, b) => b[1].total - a[1].total)
        const sliced = text?.trim().toLowerCase() === 'all' ? sorted : sorted.slice(0, 10)
        const report = sliced.map(([jid, d]) => {
            const ago = formatTimeAgo(now - d.lastSeen)
            const lines = ['Number: ' + jid, 'Name: ' + d.name, 'Total: ' + d.total, 'Text: ' + d.text]
            if (d.sticker) lines.push('Sticker: ' + d.sticker)
            if (d.image) lines.push('Image: ' + d.image)
            if (d.video) lines.push('Video: ' + d.video)
            if (d.audio) lines.push('Audio: ' + d.audio)
            if (d.document) lines.push('Document: ' + d.document)
            if (d.others) lines.push('Other: ' + d.others)
            lines.push('Last seen: ' + ago)
            return lines.join('\n')
        }).join('\n\n')
        return m.reply(report)
    } catch (e) { return m.sendErr(e) }
})
