const os = require('os')
const { hilter, getCommands, loadConfig, runtime, normalizeJid } = require('../core')

const LINE = '━'

function formatBytes(bytes) {
    const sizes = ['B', 'KB', 'MB', 'GB']
    if (bytes === 0) return '0 B'
    const i = Math.floor(Math.log(bytes) / Math.log(1024))
    return parseFloat((bytes / Math.pow(1024, i)).toFixed(1)) + ' ' + sizes[i]
}

function getRamInfo() {
    const total = os.totalmem()
    const used = Math.max(0, total - os.freemem())
    const pct = total > 0 ? Math.min(100, Math.max(0, Math.round((used / total) * 100))) : 0
    const filled = Math.min(10, Math.max(0, Math.round(pct / 10)))
    const bar = '▌'.repeat(filled) + '░'.repeat(10 - filled)

    return {
        usage: `${formatBytes(used)} of ${formatBytes(total)}`,
        ram: `[${bar}] ${pct}%`
    }
}

function groupByType() {
    const types = {}
    for (const c of getCommands()) {
        const cat = c.type || 'other'
        if (!types[cat]) types[cat] = []
        types[cat].push(c.name)
    }
    return types
}

hilter({ cmd: 'menu|help', desc: 'list of commands', type: 'help' }, async (m, text) => {
    try {
        const botJid = m.botJid || normalizeJid(m.client?.user?.id)
        const cfg = await loadConfig(botJid)
        const prefix = (cfg.prefixes && cfg.prefixes[0]) || '!'
        const types = groupByType()
        const category = text ? text.toLowerCase().trim() : null

        const more = String.fromCharCode(8206)
        const readmore = more.repeat(4001)

        const senderTag = '@' + m.sender.split('@')[0]

        if (category && types[category]) {
            const cmdList = types[category].map(c => `│ ${prefix}${c}`).join('\n')

            const menu = `┌──${LINE} ${category.toUpperCase()} ${LINE}──┐
 ❏ ▸ Category: ${category.toUpperCase()}
 ❏ ▸ Commands: ${types[category].length}
 ❏ ▸ Prefix: ${prefix}
└───${LINE}${LINE}───┘
${readmore}

     ┏  ${category.toUpperCase()}  ┓
┍   ─┉─ • ─┉─    ┑
${cmdList}
┕    ─┉─ • ─┉─   ┙

Tip: Use ${prefix}menu to see all categories`

            return m.send(menu, { mentions: [m.sender] })
        }

        const uptime = runtime(process.uptime())
        const { usage, ram } = getRamInfo()
        const botName = cfg.botName || 'HILTER BOT'
        const ownerName = cfg.ownerName || 'NEON'

        let menu = `┌────${LINE} ${botName} ${LINE}────┐
 ❏ ▸ Owner: ${ownerName}
 ❏ ▸ User: ${senderTag}
 ❏ ▸ Plugins: ${getCommands().length}
 ❏ ▸ Uptime: ${uptime}
 ❏ ▸ Usage: ${usage}
 ❏ ▸ RAM: ${ram}
 ❏ ▸ Prefix: ${(cfg.prefixes && cfg.prefixes.length ? cfg.prefixes.join(' ') : '(none — no-prefix mode)')}
└───────${LINE}${LINE}──────┘
${readmore}\n\n`

        const sections = Object.keys(types).map(type => {
            const cmdList = types[type].map(c => `│ ${prefix}${c}`).join('\n')
            return ` ┏  ${type.toUpperCase()}  ┓
┍   ─┉─ • ─┉─    ┑
${cmdList}
┕    ─┉─ • ─┉─   ┙`
        })

        menu += sections.join('\n\n')
        menu += `\n\nTip: Use ${prefix}menu [category] for specific commands`

        const final = menu.trim()

        const parseDataUri = (uri) => {
            if (!uri || !uri.startsWith('data:')) return null
            const [meta, b64] = uri.split(',')
            if (!b64) return null
            const mime = meta.replace('data:', '').replace(';base64', '')
            return { buf: Buffer.from(b64, 'base64'), mime }
        }

        if (cfg.menuVideo) {
            try {
                const parsed = parseDataUri(cfg.menuVideo)
                if (parsed) {
                    return m.send(parsed.buf, { caption: final, mimetype: parsed.mime || 'video/mp4', mentions: [m.sender] }, 'video')
                } else {
                    return m.send(cfg.menuVideo, { caption: final, mentions: [m.sender] }, 'video')
                }
            } catch (vidErr) {
                console.log('[menu] video send failed:', vidErr.message)
            }
        }

        if (cfg.menuImage) {
            try {
                const parsed = parseDataUri(cfg.menuImage)
                if (parsed) {
                    return m.send(parsed.buf, { caption: final, mimetype: parsed.mime || 'image/jpeg', mentions: [m.sender] }, 'image')
                } else {
                    return m.send(cfg.menuImage, { caption: final, mentions: [m.sender] }, 'image')
                }
            } catch (imgErr) {
                console.log('[menu] image send failed:', imgErr.message)
            }
        }

        return m.send(final, { mentions: [m.sender] })
    } catch (e) {
        return m.sendErr(e)
    }
})

