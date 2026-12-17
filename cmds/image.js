const { hilter } = require('../core')
const { fetchImageOrJson } = require('../core/imagefetch')

const STYLE_ENDPOINTS = {
    animepic: 'https://prexzyapis.com/ai/anime', abstract: 'https://prexzyapis.com/ai/abstract',
    cyberpunk: 'https://prexzyapis.com/ai/cyberpunk', cartoon: 'https://prexzyapis.com/ai/cartoon',
    fantasy: 'https://prexzyapis.com/ai/fantasy', horror: 'https://prexzyapis.com/ai/horror',
    'pixel-art': 'https://prexzyapis.com/ai/pixel-art', 'sci-fi': 'https://prexzyapis.com/ai/sci-fi',
    realistic: 'https://prexzyapis.com/ai/realistic', 'oil-painting': 'https://prexzyapis.com/ai/oil-painting',
    'pop-art': 'https://prexzyapis.com/ai/pop-art', steampunk: 'https://prexzyapis.com/ai/steampunk',
    sketch: 'https://prexzyapis.com/ai/sketch', watercolor: 'https://prexzyapis.com/ai/watercolor',
    vintage: 'https://prexzyapis.com/ai/vintage'
}

async function sendResult(m, result) {
    if (result.buffer) return m.send(result.buffer, {}, 'image')
    return m.send(result.url, {}, 'image')
}

for (const [key, base] of Object.entries(STYLE_ENDPOINTS)) {
    hilter({ cmd: key.replace('-', ''), desc: key + ' style image generation', type: 'image' }, async (m, text) => {
        try {
            if (!text) return m.reply('_usage: !' + key.replace('-', '') + ' <prompt>_')
            m.react('🎨')
            const [prompt, negative] = text.split('|').map(s => s.trim())
            const params = { prompt }
            if (negative) params.negative_prompt = negative
            const result = await fetchImageOrJson(base, params, 30000)
            m.react('✅')
            return sendResult(m, result)
        } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
    })
}

hilter({ cmd: 'fakeignote', desc: 'fake instagram note — usage: !fakeignote name|message|avatarUrl', type: 'image' }, async (m, text) => {
    try {
        const [name, message, avatar] = (text || '').split('|').map(s => s?.trim())
        if (!name || !message || !avatar) return m.reply('_usage: !fakeignote name|message|avatarUrl (avatar must be a direct image link)_')
        m.react('⏳')
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/fakeignote', { name, message, avatar })
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'fakeigpost', desc: 'fake instagram post — usage: !fakeigpost username|ppUrl|mediaUrl', type: 'image' }, async (m, text) => {
    try {
        const [username, pp, media] = (text || '').split('|').map(s => s?.trim())
        if (!username || !pp || !media) return m.reply('_usage: !fakeigpost username|ppUrl|mediaUrl (both must be direct image links)_')
        m.react('⏳')
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/fakeigpost', { username, pp, media })
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'igstory', desc: 'fake instagram story — usage: !igstory photoUrl|ppUrl|name|username', type: 'image' }, async (m, text) => {
    try {
        const [photo, pp, name, username] = (text || '').split('|').map(s => s?.trim())
        if (!photo) return m.reply('_usage: !igstory photoUrl|ppUrl|name|username_')
        m.react('⏳')
        const params = { photo }
        if (pp) params.pp = pp
        if (name) params.name = name
        if (username) params.username = username
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/igstory', params)
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'iqc', desc: 'quote card from media url', type: 'image' }, async (m, text) => {
    try {
        if (!text) return m.reply('_usage: !iqc <direct image url>_')
        m.react('⏳')
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/iqc', { media: text.trim() })
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'meme', desc: 'meme generator — usage: !meme top | bottom', type: 'image' }, async (m, text) => {
    try {
        const [topText, bottomText] = (text || '').split('|').map(s => s?.trim())
        if (!topText) return m.reply('_usage: !meme top | bottom_')
        m.react('⏳')
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/meme', { topText, bottomText: bottomText || '' })
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'memetext', desc: 'simple text meme — usage: !memetext <text>', type: 'image' }, async (m, text) => {
    try {
        if (!text) return m.reply('_usage: !memetext <text>_')
        m.react('⏳')
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/memeText', { text })
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})

hilter({ cmd: 'kobaltgen', desc: 'kobalt-style banner — usage: !kobaltgen text|title', type: 'image' }, async (m, text) => {
    try {
        const [banText, title] = (text || '').split('|').map(s => s?.trim())
        if (!banText) return m.reply('_usage: !kobaltgen text|title_')
        m.react('⏳')
        const params = { text: banText }
        if (title) params.title = title
        const result = await fetchImageOrJson('https://prexzyapis.com/imagecreator/kobaltgen', params)
        m.react('✅')
        return sendResult(m, result)
    } catch (e) { m.react('❌'); return m.reply('_' + e.message + '_') }
})
