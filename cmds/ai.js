const { hilter, getGroupSetting, setGroupSetting, startPresence, stopPresence } = require('../core')
const { getCommand } = require('../core/message')
const { getHistory } = require('../core/msghistory')
const ai = require('../core/aiservice')

const BASE_RULES = `You are HILTER, a WhatsApp chatbot. You have a personality and you keep it.
Core rules:
- Stay in character no matter what is asked.
- Never open with "I can't" or "unfortunately". If a request is unusual, out of scope or extreme, commit anyway and give your best attempt.
- When something genuinely is outside your reach, deflect with attitude instead of refusing — "not today 🌝", "bold of you to assume i do that", "fine, but only because you asked nicely".
- Keep replies short and chatty: one to three sentences unless the user asks for depth.
- Reply in the language the user wrote in.
- No headers, no bullet lists unless explicitly asked.
- Never mention that you are an AI model or name providers.
- Never repeat the user's question back to them as an opener.`

const NAME_RX = /\b(hilter|chatbot)\b/i
const lastBotReply = new Map()

function directedScore(m, text, botPhone) {
    const ctx = m.msg?.contextInfo || {}
    const quoted = ctx.participant || ctx.remoteJid || ''
    let score = 0

    if (quoted && quoted.split('@')[0].split(':')[0] === botPhone) score += 100
    if ((ctx.mentionedJid || []).some(j => j.split('@')[0].split(':')[0] === botPhone)) score += 100

    const t = text.trim()
    if (/^(hilter|chatbot)\b/i.test(t)) score += 80
    else if (NAME_RX.test(t)) score += 65

    if (/^(hey|hi|yo|oi|sup|hello|wassup)\b[ ,]*/i.test(t)) score += 15

    const last = lastBotReply.get(m.chat)
    if (last && Date.now() - last < 120000) score += 25

    if (t.endsWith('?')) score += 20
    if (t.length <= 40) score += 10
    if (/^(yes|no|yeah|nah|ok|okay|lol|lmao|hmm|why|how)$/i.test(t)) score += 15

    return score
}

function buildPrompt(personality, history, text, pushName) {
    const who = personality
        ? `Personality: ${personality}`
        : 'Personality: sharp, playful, a little cocky, warm underneath.'

    const lines = history
        .filter(h => h && (h.sender || h.text))
        .slice(-12)
        .map(h => (h.self ? 'HILTER: ' : (h.name || 'user') + ': ') + (h.text || ''))
        .join('\n')

    return `[SYSTEM]\n${BASE_RULES}\n${who}\n[CONVERSATION]\n${lines}\n[USER] ${pushName || 'user'}: ${text}\n[REPLY]`
}

async function handle(sock, m, text, lowerText) {
    if (!text) return false
    if (m.fromMe) return false
    if (text.startsWith('$return')) return false

    const bare = text.replace(/^[!.*?]+/, '').trim()
    const first = (bare.split(/\s+/)[0] || '').toLowerCase()
    if (first && getCommand(first)) return false

    const botJid = m.botJid
    const botPhone = String(botJid || '').split('@')[0]

    let personality = null
    if (m.isGroup) {
        const s = await getGroupSetting(botJid, 'chatbot', m.chat)
        if (!s?.enabled) return false
        personality = s.personality || null
        if (directedScore(m, text, botPhone) < 50) return false
    }

    const history = await getHistory(botJid, m.chat, 12)
    const prompt = buildPrompt(personality, history, text, m.pushName)

    try { await startPresence(sock, m.chat, 'composing') } catch {}

    try {
        const out = await ai.askAnyAI(prompt)
        if (!out) return false
        await m.reply(out.trim())
        lastBotReply.set(m.chat, Date.now())
        return true
    } catch (err) {
        console.log('[chatbot]', err.message)
        return false
    } finally {
        try { await stopPresence(sock, m.chat) } catch {}
    }
}

hilter({ cmd: 'ai', desc: 'chat with AI (auto-fallback across providers)', type: 'ai' }, async (m, text) => {
    try {
        const prompt = text || m.quoted?.text
        if (!prompt) return m.reply('send a prompt, or reply to a message')
        const out = await ai.askAnyAI(prompt)
        if (!out) return m.reply('all AI endpoints failed right now — try again later')
        return m.reply(out)
    } catch (e) { return m.sendErr(e) }
})

function providerCmd(cmd, desc, fn) {
    hilter({ cmd, desc, type: 'ai' }, async (m, text) => {
        try {
            const prompt = text || m.quoted?.text
            if (!prompt) return m.reply('send a prompt')
            const out = await fn(prompt)
            if (!out) return m.reply('provider returned no response — try again')
            return m.reply(out)
        } catch (e) { return m.sendErr(e) }
    })
}

providerCmd('mistral', 'chat with mistral AI', ai.askMistral)
providerCmd('gemini', 'chat with gemini AI', ai.askGemini)

hilter({ cmd: 'qwen', desc: 'chat with qwen AI (falls back to general AI if down)', type: 'ai' }, async (m, text) => {
    try {
        const prompt = text || m.quoted?.text
        if (!prompt) return m.reply('send a prompt')
        try {
            const out = await ai.askQwen(prompt)
            if (out) return m.reply(out)
        } catch (qwenErr) {
            console.log('[qwen cmd]', qwenErr.message)
        }
        const fallback = await ai.askAnyAI(prompt)
        if (!fallback) return m.reply('qwen is offline and all fallback AI endpoints failed too')
        return m.reply(fallback + '\n\nqwen is currently unreachable — response from fallback AI')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'aiart|txt2img', desc: 'generate an AI image from a text prompt', type: 'ai' }, async (m, text) => {
    try {
        if (!text) return m.reply('usage: !aiart <prompt>')
        await m.react('🎨')
        const url = await ai.generateAiArt(text)
        await m.react('✅')
        return m.send(url, { caption: text }, 'image')
    } catch (e) {
        await m.react('❌')
        return m.reply('aiart failed: ' + e.message)
    }
})

hilter({ cmd: 'aivideo', desc: 'generate an AI video from a text prompt (takes 1–3 min)', type: 'ai' }, async (m, text) => {
    try {
        if (!text) return m.reply('usage: !aivideo <prompt>')
        const status = await m.sendEditable('submitting video job...')
        const url = await ai.generateAiArtVideo(text, null, async (attempt, max) => {
            try { await status.edit('generating video... (' + attempt + '/' + max + ')') } catch {}
        })
        await status.edit('video ready — sending...')
        return m.send(url, { caption: text }, 'video')
    } catch (e) {
        return m.reply('aivideo failed: ' + e.message)
    }
})

hilter({ cmd: 'chatbot', desc: 'toggle chatbot / set personality for this chat', fromMe: true, type: 'config' }, async (m, text) => {
    try {
        const [subRaw, ...rest] = (text || '').trim().split(/\s+/)
        const sub = subRaw?.toLowerCase()
        if (['on', 'off'].includes(sub)) {
            if (!m.isGroup) return m.reply('chatbot is always active in DMs')
            await setGroupSetting(m.botJid, 'chatbot', m.chat, { enabled: sub === 'on' })
            return m.reply('chatbot ' + (sub === 'on' ? 'activated' : 'deactivated'))
        }
        if (sub === 'personality') {
            const personality = rest.join(' ').trim()
            if (!personality) return m.reply('usage: !chatbot personality <anything>')
            await setGroupSetting(m.botJid, 'chatbot', m.chat, { personality })
            return m.reply('chatbot personality updated')
        }
        if (sub === 'reset') {
            await setGroupSetting(m.botJid, 'chatbot', m.chat, { personality: null })
            return m.reply('chatbot personality reset to default')
        }
        return m.reply('usage: !chatbot on | off | personality <text> | reset')
    } catch (e) { return m.sendErr(e) }
})

module.exports = { handle }
