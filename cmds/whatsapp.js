const { hilter, getData, storeData, isAdmin, isBotAdmin } = require('../core')

hilter({ cmd: 'delete|del|dlt', desc: 'delete a replied message', type: 'whatsapp' }, async (m) => {
    if (!m.quoted) return m.reply('_reply to a message to delete_')
    if (m.isGroup) {
        if (m.quoted.fromMe && m.isCreator) {
            await m.send(m.quoted, {}, 'delete')
            return m.send(m, {}, 'delete')
        }
        if (!(await isBotAdmin(m))) return m.reply("_i'm not admin_")
        if (!(await isAdmin(m))) return m.reply("_you're not admin_")
        await m.send(m.quoted, {}, 'delete')
        return m.send(m, {}, 'delete')
    }
    if (!m.isCreator) return m.reply('_owner only in dms_')
    await m.send(m.quoted, {}, 'delete')
    if (m.fromMe) return m.send(m, {}, 'delete')
})

hilter({ cmd: 'jid', desc: 'get the jid of a chat or user', type: 'whatsapp' }, async (m) => {
    return m.reply(m.quoted?.sender || m.chat)
})

hilter({ cmd: 'clear', desc: 'clear this chat', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.chatModify({
        delete: true,
        lastMessages: [{ key: m.key, messageTimestamp: m.timestamp }]
    }, m.chat)
    return m.reply('_chat cleared_')
})

hilter({ cmd: 'archive', desc: 'archive this chat', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.chatModify({
        archive: true,
        lastMessages: [{ message: m.message, key: m.key, messageTimestamp: m.timestamp }]
    }, m.chat)
    return m.reply('_archived_')
})

hilter({ cmd: 'unarchive', desc: 'unarchive this chat', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.chatModify({
        archive: false,
        lastMessages: [{ message: m.message, key: m.key, messageTimestamp: m.timestamp }]
    }, m.chat)
    return m.reply('_unarchived_')
})

hilter({ cmd: 'pinchat|chatpin', desc: 'pin this chat', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.chatModify({ pin: true }, m.chat)
    return m.reply('_pinned_')
})

hilter({ cmd: 'unpinchat|unchatpin', desc: 'unpin this chat', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.chatModify({ pin: false }, m.chat)
    return m.reply('_unpinned_')
})

hilter({ cmd: 'block', desc: 'block a user', type: 'whatsapp', fromMe: true }, async (m) => {
    const who = m.quoted?.sender || (m.isGroup ? null : m.chat)
    if (!who) return m.reply('_reply to a user_')
    await m.client.updateBlockStatus(who, 'block')
    return m.reply('_blocked_')
})

hilter({ cmd: 'unblock', desc: 'unblock a user', type: 'whatsapp', fromMe: true }, async (m) => {
    const who = m.quoted?.sender || (m.isGroup ? null : m.chat)
    if (!who) return m.reply('_reply to a user_')
    await m.client.updateBlockStatus(who, 'unblock')
    return m.reply('_unblocked_')
})

hilter({ cmd: 'blocklist', desc: 'list blocked numbers', type: 'whatsapp', fromMe: true }, async (m) => {
    const list = await m.client.fetchBlocklist()
    if (!list?.length) return m.reply('_nobody is blocked_')
    return m.reply('*blocked*\n\n' + list.map(n => '+ ' + n.split('@')[0]).join('\n'))
})

hilter({ cmd: 'setname', desc: 'change profile name', type: 'whatsapp', fromMe: true }, async (m, text) => {
    if (!text) return m.reply('_provide a name_')
    await m.client.updateProfileName(text.trim())
    return m.reply('_name set to_ *' + text.trim() + '*')
})

hilter({ cmd: 'bio|setbio', desc: 'change profile bio', type: 'whatsapp', fromMe: true }, async (m, text) => {
    if (!text) return m.reply('_provide a bio_')
    await m.client.updateProfileStatus(text.trim())
    return m.reply('_bio updated_')
})

hilter({ cmd: 'getpp', desc: 'fetch a profile picture', type: 'whatsapp', fromMe: true }, async (m) => {
    const who = m.quoted?.sender || (m.isGroup ? m.chat : m.chat)
    try {
        const link = await m.client.profilePictureUrl(who, 'image')
        const buf = await getBuffer(link)
        return m.send(buf, {}, 'image')
    } catch { return m.reply('_no profile picture_') }
})

hilter({ cmd: 'pp|setpp', desc: 'set profile picture from replied image', type: 'whatsapp', fromMe: true }, async (m) => {
    const q = m.quoted?.image ? m.quoted : m.image ? m : null
    if (!q) return m.reply('_reply to an image_')
    const buf = await q.download()
    await m.client.updateProfilePicture(m.user?.jid || m.client.user.id, buf)
    return m.reply('_profile picture changed_')
})

hilter({ cmd: 'removepp', desc: 'remove profile picture', type: 'whatsapp', fromMe: true }, async (m) => {
    await m.client.removeProfilePicture(m.user?.jid || m.client.user.id)
    return m.reply('_profile picture removed_')
})

const PRIVACY = {
    lastseen: 'updateLastSeenPrivacy',
    online: 'updateOnlinePrivacy',
    mypp: 'updateProfilePicturePrivacy',
    mystatus: 'updateStatusPrivacy',
    read: 'updateReadReceiptsPrivacy',
    groupadd: 'updateGroupsAddPrivacy'
}

hilter({ cmd: 'lastseen|online|mypp|mystatus|read|groupadd', desc: 'privacy settings', type: 'whatsapp', fromMe: true }, async (m, text, cmd) => {
    const name = (cmd || '').split(' ')[0].toLowerCase()
    const fn = PRIVACY[name]
    if (!fn) return m.reply('_unknown setting_')
    const v = (text || '').trim().toLowerCase()
    const ok = name === 'online' ? ['all', 'match_last_seen']
        : name === 'read' ? ['all', 'none']
            : ['all', 'contacts', 'contact_blacklist', 'none']
    if (!v) return m.reply('_options:_ ' + ok.join(' / '))
    if (!ok.includes(v)) return m.reply('_options:_ ' + ok.join(' / '))
    await m.client[fn](v)
    return m.reply('*' + name + '* set to *' + v + '*')
})


const saveFilter = async (m, text, bucket) => {
    const [key, ...rest] = text.split(/[:=]/)
    const body = rest.join(':').trim()
    if (!key || !body) return m.reply('_usage: pfilter hi: hello there_')
    const all = (await getData(m.botJid, bucket)) || {}
    const scope = bucket === 'pfilter' ? 'pm' : m.chat
    all[scope] = all[scope] || {}
    all[scope][key.trim().toLowerCase()] = body
    await storeData(m.botJid, bucket, all)
    return m.reply('_filter saved for_ *' + key.trim() + '*')
}

hilter({ cmd: 'pfilter', desc: 'auto reply in dms', type: 'whatsapp', fromMe: true }, async (m, text) => {
    if ((text || '').toLowerCase() === 'list') {
        const all = (await getData(m.botJid, 'pfilter')) || {}
        const keys = Object.keys(all.pm || {})
        if (!keys.length) return m.reply('_no pm filters_')
        return m.reply('*pm filters*\n\n' + keys.map(k => '• ' + k).join('\n'))
    }
    return saveFilter(m, text || '', 'pfilter')
})

hilter({ cmd: 'pstop', desc: 'remove a pm filter', type: 'whatsapp', fromMe: true }, async (m, text) => {
    if (!text) return m.reply('_provide the keyword_')
    const all = (await getData(m.botJid, 'pfilter')) || {}
    delete (all.pm || {})[text.trim().toLowerCase()]
    await storeData(m.botJid, 'pfilter', all)
    return m.reply('_removed_')
})

hilter({ cmd: 'gfilter', desc: 'auto reply in this group', type: 'whatsapp' }, async (m, text) => {
    if (!m.isGroup) return m.reply('_group only_')
    if ((text || '').toLowerCase() === 'list') {
        const all = (await getData(m.botJid, 'gfilter')) || {}
        const keys = Object.keys(all[m.chat] || {})
        if (!keys.length) return m.reply('_no filters here_')
        return m.reply('*filters*\n\n' + keys.map(k => '• ' + k).join('\n'))
    }
    return saveFilter(m, text || '', 'gfilter')
})

hilter({ cmd: 'gstop', desc: 'remove a group filter', type: 'whatsapp' }, async (m, text) => {
    if (!m.isGroup) return m.reply('_group only_')
    if (!text) return m.reply('_provide the keyword_')
    const all = (await getData(m.botJid, 'gfilter')) || {}
    delete (all[m.chat] || {})[text.trim().toLowerCase()]
    await storeData(m.botJid, 'gfilter', all)
    return m.reply('_removed_')
})


async function handleFilter(m, text) {
    if (!text) return false
    const key = text.trim().toLowerCase()
    if (m.isGroup) {
        const all = (await getData(m.botJid, 'gfilter')) || {}
        const hit = all[m.chat]?.[key]
        if (hit) { await m.reply(hit); return true }
        return false
    }
    const all = (await getData(m.botJid, 'pfilter')) || {}
    const hit = all.pm?.[key]
    if (hit) { await m.reply(hit); return true }
    return false
}

module.exports = { handleFilter }
