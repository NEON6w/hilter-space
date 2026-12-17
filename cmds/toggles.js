const { hilter, loadConfig, saveConfig, isBotAdmin, getGroupSetting, setGroupSetting, handleCommandError } = require('../core')

function simpleToggle(cmd, desc, field, label) {
    hilter({ cmd, desc, fromMe: true, type: 'config' }, async (m, text) => {
        try {
            const val = text?.split(' ')[0]?.toLowerCase()
            if (!['on', 'off'].includes(val)) return m.reply('usage: !' + cmd.split('|')[0] + ' on/off')
            const cfg = await loadConfig(m.botJid)
            cfg[field] = val === 'on'
            await saveConfig(m.botJid, cfg)
            return m.reply(label + ' set to ' + val)
        } catch (e) { return m.sendErr(e) }
    })
}

simpleToggle('antidelete', 'toggle antidelete', 'antidelete', 'Antidelete')
simpleToggle('antiedit', 'toggle antiedit', 'antiedit', 'Antiedit')
simpleToggle('autoread|readmsg', 'toggle auto read messages', 'autoread', 'Auto Read')
simpleToggle('autoviewstatus|readstatus', 'toggle auto view status', 'autoviewstatus', 'Auto View Status')
simpleToggle('autolikestatus|likestatus', 'toggle auto like status', 'autolikestatus', 'Auto Like Status')
simpleToggle('alwaysonline', 'toggle always online', 'alwaysonline', 'Always Online')
simpleToggle('autotyping', 'toggle auto typing', 'autotyping', 'Auto Typing')
simpleToggle('autorecording', 'toggle auto recording', 'autorecording', 'Auto Recording')
simpleToggle('rejectcall', 'toggle reject call', 'rejectcall', 'Reject Call')
simpleToggle('blockonkick', 'toggle blocking users removed via akick', 'kickAndBlock', 'Block On Kick')

hilter({ cmd: 'savestatus', desc: "toggle auto-save contacts' status updates to your DM", fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const val = text?.split(' ')[0]?.toLowerCase()
        const cfg = await loadConfig(m.botJid)

        if (!val) {
            return m.reply('save status — currently ' + (cfg.savestatus ? 'on' : 'off') + '\n\nwhen enabled the bot forwards image and video statuses from your contacts to your DM.\n\nusage:\n!savestatus on\n!savestatus off')
        }

        if (!['on', 'off'].includes(val)) return m.reply('usage: !savestatus on/off')
        cfg.savestatus = val === 'on'
        await saveConfig(m.botJid, cfg)
        return m.reply('save status set to ' + val)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'mode', desc: 'toggle public/private mode', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const val = text?.split(' ')[0]?.toLowerCase()
        if (!['public', 'private'].includes(val)) return m.reply('usage: !mode public/private')
        const cfg = await loadConfig(m.botJid)
        cfg.mode = val
        await saveConfig(m.botJid, cfg)
        return m.reply('mode set to ' + val)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'prefix', desc: 'manage command prefixes', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const cfg = await loadConfig(m.botJid)
        if (!cfg.prefixes) cfg.prefixes = ['!', '.', '?', '*']
        const trimmed = (text || '').trim()

        if (!trimmed) return m.reply('current prefixes: ' + (cfg.prefixes.length ? cfg.prefixes.join(' ') : '(none — no-prefix mode)') + '\n\n!prefix [. ! ?] — set the list\n!prefix null — no prefix\n!prefix add <char>\n!prefix remove <char>')

        if (trimmed.toLowerCase() === 'null') { cfg.prefixes = []; await saveConfig(m.botJid, cfg); return m.reply('no-prefix mode enabled') }
        if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
            const list = trimmed.slice(1, -1).trim().split(/\s+/).filter(Boolean)
            if (!list.length) return m.reply('provide at least one prefix')
            cfg.prefixes = list
            await saveConfig(m.botJid, cfg)
            return m.reply('prefixes set to: ' + list.join(' '))
        }
        const parts = trimmed.split(/\s+/)
        const sub = parts[0].toLowerCase(), arg = parts[1]
        if (sub === 'list') return m.reply('current prefixes: ' + (cfg.prefixes.length ? cfg.prefixes.join(' ') : '(none)'))
        if (sub === 'add') { if (!arg) return m.reply('provide a prefix character'); if (!cfg.prefixes.includes(arg)) cfg.prefixes.push(arg); await saveConfig(m.botJid, cfg); return m.reply('added prefix: ' + arg) }
        if (sub === 'remove') { if (!arg) return m.reply('provide a prefix character'); cfg.prefixes = cfg.prefixes.filter(c => c !== arg); await saveConfig(m.botJid, cfg); return m.reply('removed prefix: ' + arg) }
        return m.reply('usage: !prefix [. ! ?] / !prefix null / !prefix add|remove|list')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'statuslike', desc: 'set emoji used for auto status like', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const emoji = text?.trim()
        const cfg = await loadConfig(m.botJid)
        if (!emoji) return m.reply('current emoji: ' + (cfg.statuslike?.emoji || '❤️') + '\n\nusage: !statuslike <emoji>')
        cfg.statuslike = { ...(cfg.statuslike || {}), emoji }
        await saveConfig(m.botJid, cfg)
        return m.reply('status like emoji set to ' + emoji)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'botname', desc: 'set the bot name shown in the menu', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const cfg = await loadConfig(m.botJid)
        if (!text) return m.reply('current bot name: ' + (cfg.botName || 'HILTER BOT') + '\n\nusage: !botname <name>')
        cfg.botName = text.trim()
        await saveConfig(m.botJid, cfg)
        return m.reply('bot name set to ' + cfg.botName)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'ownername', desc: 'set the owner name shown in the menu', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const cfg = await loadConfig(m.botJid)
        if (!text) return m.reply('current owner name: ' + (cfg.ownerName || 'NEON') + '\n\nusage: !ownername <name>')
        cfg.ownerName = text.trim()
        await saveConfig(m.botJid, cfg)
        return m.reply('owner name set to ' + cfg.ownerName)
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'menuimage|menuimg', desc: 'set the image shown with the menu — send a URL or reply to an image', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const cfg = await loadConfig(m.botJid)

        if (!text && !m.quoted?.image) {
            return m.reply('current menu image: ' + (cfg.menuImage || '(none)') + '\n\n!menuimage <url>\nreply to an image + !menuimage\n!menuimage none')
        }
        if (text?.trim().toLowerCase() === 'none') {
            cfg.menuImage = null
            await saveConfig(m.botJid, cfg)
            return m.reply('menu image cleared')
        }
        if (m.quoted?.image && !text) {
            try {
                const buf = await m.quoted.download()
                cfg.menuImage = 'data:image/jpeg;base64,' + buf.toString('base64')
                await saveConfig(m.botJid, cfg)
                return m.reply('menu image set')
            } catch (dlErr) { return m.reply('failed to download the quoted image: ' + dlErr.message) }
        }
        cfg.menuImage = text.trim()
        await saveConfig(m.botJid, cfg)
        return m.reply('menu image set')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'menuvideo|menuvid', desc: 'set the video shown with the menu — send a URL or reply to a video', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const cfg = await loadConfig(m.botJid)

        if (!text && !m.quoted?.video) {
            return m.reply('current menu video: ' + (cfg.menuVideo || '(none)') + '\n\n!menuvideo <url>\nreply to a video + !menuvideo\n!menuvideo none\n\nnote: menu video beats menu image when both are set')
        }
        if (text?.trim().toLowerCase() === 'none') {
            cfg.menuVideo = null
            await saveConfig(m.botJid, cfg)
            return m.reply('menu video cleared')
        }
        if (m.quoted?.video && !text) {
            try {
                const buf = await m.quoted.download()
                cfg.menuVideo = 'data:video/mp4;base64,' + buf.toString('base64')
                await saveConfig(m.botJid, cfg)
                return m.reply('menu video set')
            } catch (dlErr) { return m.reply('failed to download the quoted video: ' + dlErr.message) }
        }
        cfg.menuVideo = text.trim()
        await saveConfig(m.botJid, cfg)
        return m.reply('menu video set')
    } catch (e) { return m.sendErr(e) }
})

function groupToggle(cmd, desc, feature, actionOptions) {
    hilter({ cmd, desc, groupAdmin: true, type: 'group' }, async (m, text) => {
        try {
            if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
            const s = await getGroupSetting(m.botJid, feature, m.chat)
            const sub = text?.split(' ')[0]?.toLowerCase()
            if (!sub) return m.reply(cmd + ': ' + (s.enabled ? 'on' : 'off') + '\naction: ' + s.action + '\n\n!' + cmd + ' on/off\n!' + cmd + ' action ' + actionOptions.join('/'))
            if (sub === 'on') { await setGroupSetting(m.botJid, feature, m.chat, { enabled: true }); return m.reply(cmd + ' set to on') }
            if (sub === 'off') { await setGroupSetting(m.botJid, feature, m.chat, { enabled: false }); return m.reply(cmd + ' set to off') }
            if (sub === 'action') {
                const action = text.split(' ')[1]?.toLowerCase()
                if (!actionOptions.includes(action)) return m.reply('!' + cmd + ' action ' + actionOptions.join('/'))
                await setGroupSetting(m.botJid, feature, m.chat, { action })
                return m.reply(cmd + ' action set to ' + action)
            }
            return m.reply('!' + cmd + ' on/off/action')
        } catch (e) { handleCommandError(m.client, m, e) }
    })
}
groupToggle('antilink', 'toggle antilink', 'antilink', ['delete', 'kick', 'warn'])
groupToggle('antigcstatus', 'toggle antigcstatus', 'antigcstatus', ['delete', 'kick', 'warn'])
groupToggle('antibot', 'toggle antibot', 'antibot', ['kick', 'warn'])
groupToggle('antistatusmention', 'toggle antistatusmention', 'antistatusmention', ['delete', 'kick', 'warn'])

hilter({ cmd: 'antispam', desc: 'toggle antispam', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
        const s = await getGroupSetting(m.botJid, 'antispam', m.chat)
        const sub = text?.split(' ')[0]?.toLowerCase()
        if (!sub) return m.reply('antispam: ' + (s.enabled ? 'on' : 'off') + '\naction: ' + s.action + '\nmax: ' + s.maxMessages + ' msgs / ' + s.interval + 's\n\n!antispam on/off/action/max/interval')
        if (sub === 'on') { await setGroupSetting(m.botJid, 'antispam', m.chat, { enabled: true }); return m.reply('antispam set to on') }
        if (sub === 'off') { await setGroupSetting(m.botJid, 'antispam', m.chat, { enabled: false }); return m.reply('antispam set to off') }
        if (sub === 'action') { const action = text.split(' ')[1]?.toLowerCase(); if (!['delete', 'kick', 'warn'].includes(action)) return m.reply('!antispam action delete/kick/warn'); await setGroupSetting(m.botJid, 'antispam', m.chat, { action }); return m.reply('antispam action set to ' + action) }
        if (sub === 'max') { const n = parseInt(text.split(' ')[1]); if (isNaN(n)) return m.reply('provide a number'); await setGroupSetting(m.botJid, 'antispam', m.chat, { maxMessages: n }); return m.reply('antispam max set to ' + n) }
        if (sub === 'interval') { const n = parseInt(text.split(' ')[1]); if (isNaN(n)) return m.reply('provide a number in seconds'); await setGroupSetting(m.botJid, 'antispam', m.chat, { interval: n }); return m.reply('antispam interval set to ' + n + 's') }
        return m.reply('!antispam on/off/action/max/interval')
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'antibadword', desc: 'toggle antibadword', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
        const s = await getGroupSetting(m.botJid, 'antibadword', m.chat)
        const sub = text?.split(' ')[0]?.toLowerCase()
        if (!sub) return m.reply('antibadword: ' + (s.enabled ? 'on' : 'off') + '\naction: ' + s.action + '\nwords: ' + s.badwords.length + '\n\n!antibadword on/off/add/remove/list/clear/action')
        if (sub === 'on') { await setGroupSetting(m.botJid, 'antibadword', m.chat, { enabled: true }); return m.reply('antibadword set to on') }
        if (sub === 'off') { await setGroupSetting(m.botJid, 'antibadword', m.chat, { enabled: false }); return m.reply('antibadword set to off') }
        if (sub === 'add') { const word = text.split(' ').slice(1).join(' ').toLowerCase().trim(); if (!word) return m.reply('provide a word'); const words = [...s.badwords]; if (!words.includes(word)) words.push(word); await setGroupSetting(m.botJid, 'antibadword', m.chat, { badwords: words }); return m.reply('added "' + word + '"') }
        if (sub === 'remove') { const word = text.split(' ').slice(1).join(' ').toLowerCase().trim(); const words = s.badwords.filter(w => w !== word); await setGroupSetting(m.botJid, 'antibadword', m.chat, { badwords: words }); return m.reply('removed "' + word + '"') }
        if (sub === 'list') { if (!s.badwords.length) return m.reply('no bad words set'); return m.reply('bad words:\n' + s.badwords.join(', ')) }
        if (sub === 'clear') { await setGroupSetting(m.botJid, 'antibadword', m.chat, { badwords: [] }); return m.reply('bad word list cleared') }
        if (sub === 'action') { const action = text.split(' ')[1]?.toLowerCase(); if (!['delete', 'kick', 'warn'].includes(action)) return m.reply('!antibadword action delete/kick/warn'); await setGroupSetting(m.botJid, 'antibadword', m.chat, { action }); return m.reply('antibadword action set to ' + action) }
        return m.reply('!antibadword on/off/add/remove/list/clear/action')
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'antigcmention', desc: 'toggle antigcmention', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
        const s = await getGroupSetting(m.botJid, 'antigcmention', m.chat)
        const sub = text?.split(' ')[0]?.toLowerCase()
        if (!sub) return m.reply('antigcmention: ' + (s.enabled ? 'on' : 'off') + '\nthreshold: ' + s.threshold + '\n\n!antigcmention on/off/threshold')
        if (sub === 'on') { await setGroupSetting(m.botJid, 'antigcmention', m.chat, { enabled: true }); return m.reply('antigcmention set to on') }
        if (sub === 'off') { await setGroupSetting(m.botJid, 'antigcmention', m.chat, { enabled: false }); return m.reply('antigcmention set to off') }
        if (sub === 'threshold') { const n = parseInt(text.split(' ')[1]); if (isNaN(n)) return m.reply('provide a number'); await setGroupSetting(m.botJid, 'antigcmention', m.chat, { threshold: n }); return m.reply('antigcmention threshold set to ' + n) }
        return m.reply('!antigcmention on/off/threshold')
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'antipromote', desc: 'toggle antipromote', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
        const s = await getGroupSetting(m.botJid, 'antipromote', m.chat)
        const val = text?.split(' ')[0]?.toLowerCase()
        if (!val) return m.reply('antipromote: ' + (s.antipromote.enabled ? 'on' : 'off') + '\n\n!antipromote on/off')
        if (!['on', 'off'].includes(val)) return m.reply('!antipromote on/off')
        await setGroupSetting(m.botJid, 'antipromote', m.chat, { antipromote: { enabled: val === 'on' } })
        return m.reply('antipromote set to ' + val)
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'antidemote', desc: 'toggle antidemote', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        if (!(await isBotAdmin(m))) return m.reply('bot needs to be admin')
        const s = await getGroupSetting(m.botJid, 'antipromote', m.chat)
        const val = text?.split(' ')[0]?.toLowerCase()
        if (!val) return m.reply('antidemote: ' + (s.antidemote.enabled ? 'on' : 'off') + '\n\n!antidemote on/off')
        if (!['on', 'off'].includes(val)) return m.reply('!antidemote on/off')
        await setGroupSetting(m.botJid, 'antipromote', m.chat, { antidemote: { enabled: val === 'on' } })
        return m.reply('antidemote set to ' + val)
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'welcome', desc: 'toggle welcome message', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        const s = await getGroupSetting(m.botJid, 'welcome', m.chat)
        const val = text?.split(' ')[0]?.toLowerCase()
        if (!val) return m.reply('welcome: ' + (s.enabled !== false ? 'on' : 'off') + '\n\n!welcome on/off')
        if (!['on', 'off'].includes(val)) return m.reply('!welcome on/off')
        await setGroupSetting(m.botJid, 'welcome', m.chat, { enabled: val === 'on' })
        return m.reply('welcome set to ' + val)
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'goodbye', desc: 'toggle goodbye message', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        const s = await getGroupSetting(m.botJid, 'welcome', m.chat)
        const val = text?.split(' ')[0]?.toLowerCase()
        if (!val) return m.reply('goodbye: ' + (s.goodbyeEnabled !== false ? 'on' : 'off') + '\n\n!goodbye on/off')
        if (!['on', 'off'].includes(val)) return m.reply('!goodbye on/off')
        await setGroupSetting(m.botJid, 'welcome', m.chat, { goodbyeEnabled: val === 'on' })
        return m.reply('goodbye set to ' + val)
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'setwelcome', desc: 'set custom welcome message', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        const s = await getGroupSetting(m.botJid, 'welcome', m.chat)
        const sub = text?.split(' ')[0]?.toLowerCase()
        if (!sub) return m.reply('custom welcome: ' + (s.welcome ? 'set' : 'default') + '\n\n!setwelcome set <message>\n!setwelcome reset\n!setwelcome preview\n\nvars: @user @gname @count')
        if (sub === 'set') { const msg = text.split(' ').slice(1).join(' ').trim(); if (!msg) return m.reply('provide a message'); await setGroupSetting(m.botJid, 'welcome', m.chat, { welcome: msg }); return m.reply('welcome set\n\n' + msg) }
        if (sub === 'reset') { await setGroupSetting(m.botJid, 'welcome', m.chat, { welcome: null }); return m.reply('reset to default') }
        if (sub === 'preview') {
            const meta = await m.client.groupMetadata(m.chat)
            const DEFAULT = 'user: @user\ngroup: @gname\nmembers: @count'
            const preview = (s.welcome || DEFAULT).replace(/@user/g, '@' + m.sender.split('@')[0]).replace(/@count/g, meta.participants.length).replace(/@gname/g, meta.subject || 'group')
            return m.client.sendMessage(m.chat, { text: preview, mentions: [m.sender] }, { quoted: m })
        }
        return m.reply('!setwelcome set/reset/preview')
    } catch (e) { handleCommandError(m.client, m, e) }
})

hilter({ cmd: 'setgoodbye', desc: 'set custom goodbye message', groupAdmin: true, type: 'group' }, async (m, text) => {
    try {
        const s = await getGroupSetting(m.botJid, 'welcome', m.chat)
        const sub = text?.split(' ')[0]?.toLowerCase()
        if (!sub) return m.reply('custom goodbye: ' + (s.goodbye ? 'set' : 'default') + '\n\n!setgoodbye set <message>\n!setgoodbye reset\n!setgoodbye preview\n\nvars: @user @gname @count')
        if (sub === 'set') { const msg = text.split(' ').slice(1).join(' ').trim(); if (!msg) return m.reply('provide a message'); await setGroupSetting(m.botJid, 'welcome', m.chat, { goodbye: msg }); return m.reply('goodbye set\n\n' + msg) }
        if (sub === 'reset') { await setGroupSetting(m.botJid, 'welcome', m.chat, { goodbye: null }); return m.reply('reset to default') }
        if (sub === 'preview') {
            const meta = await m.client.groupMetadata(m.chat)
            const DEFAULT = 'user: @user\ngroup: @gname\nmembers: @count'
            const preview = (s.goodbye || DEFAULT).replace(/@user/g, '@' + m.sender.split('@')[0]).replace(/@count/g, meta.participants.length).replace(/@gname/g, meta.subject || 'group')
            return m.client.sendMessage(m.chat, { text: preview, mentions: [m.sender] }, { quoted: m })
        }
        return m.reply('!setgoodbye set/reset/preview')
    } catch (e) { handleCommandError(m.client, m, e) }
})
