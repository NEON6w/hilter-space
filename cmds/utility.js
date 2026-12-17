const os = require('os')
const { hilter, getBuffer } = require('../core')

const clip = (s, n = 3000) => (s || '').length > n ? s.slice(0, n) + '…' : s || ''

hilter({ cmd: 'calc|calculate', desc: 'evaluate a maths expression', type: 'tools' }, async (m, text) => {
    if (!text) return m.reply('_usage: calc 2+2*3_')
    if (!/^[\d\s+\-*/%().]+$/.test(text)) return m.reply('_only numbers and + - * / % ( ) ._')
    try {
        const r = Function('"use strict";return (' + text + ')')()
        return m.reply('*' + text + '* = *' + r + '*')
    } catch { return m.reply('_invalid expression_') }
})

hilter({ cmd: 'readmore', desc: 'hide everything after |readmore|', type: 'tools' }, async (m, text) => {
    const t = text || m.quoted?.text
    if (!t) return m.reply('_provide text_\n_example: readmore visible |readmore| hidden_')
    return m.reply(t.replace(/\|readmore\|/i, String.fromCharCode(8206).repeat(4001)))
})

hilter({ cmd: 'define|whatis', desc: 'define a word', type: 'tools' }, async (m, text) => {
    const w = (text || '').trim().split(/\s+/)[0]
    if (!w) return m.reply('_provide a word_')
    try {
        const j = await (await fetch('https://api.dictionaryapi.dev/api/v2/entries/en/' + encodeURIComponent(w))).json()
        const e = j?.[0]
        if (!e) return m.reply('_no definition found_')
        const def = e.meanings?.[0]?.definitions?.[0]?.definition
        return m.reply('*' + e.word + '*\n' + (def || '_no definition_'))
    } catch { return m.reply('_lookup failed_') }
})

hilter({ cmd: 'wiki', desc: 'wikipedia summary', type: 'tools' }, async (m, text) => {
    if (!text) return m.reply('_provide a topic_')
    try {
        const j = await (await fetch('https://en.wikipedia.org/api/rest_v1/page/summary/' + encodeURIComponent(text))).json()
        if (!j?.extract) return m.reply('_nothing found_')
        return m.reply('*' + j.title + '*\n\n' + clip(j.extract))
    } catch { return m.reply('_lookup failed_') }
})

hilter({ cmd: 'bible', desc: 'bible verse', type: 'tools' }, async (m, text) => {
    if (!text) return m.reply('_usage: bible john 3:16_')
    try {
        const j = await (await fetch('https://bible-api.com/' + encodeURIComponent(text))).json()
        if (!j?.text) return m.reply('_reference not found_')
        return m.reply('*' + j.reference + '*\n\n' + clip(j.text.trim()))
    } catch { return m.reply('_lookup failed_') }
})

hilter({ cmd: 'weather', desc: 'weather for a place', type: 'tools' }, async (m, text) => {
    if (!text) return m.reply('_provide a city_')
    try {
        const j = await (await fetch('https://wttr.in/' + encodeURIComponent(text) + '?format=j1')).json()
        const c = j.current_condition?.[0]
        if (!c) return m.reply('_no weather for that place_')
        return m.reply('『 *' + text.toUpperCase() + '* 』\n\n*condition:* ' + c.weatherDesc[0].value +
            '\n*temp:* ' + c.temp_C + '°C (feels ' + c.FeelsLikeC + '°C)' +
            '\n*humidity:* ' + c.humidity + '%\n*wind:* ' + c.windspeedKmph + ' km/h' +
            '\n*visibility:* ' + c.visibility + ' km')
    } catch { return m.reply('_weather lookup failed_') }
})

hilter({ cmd: 'tinyurl|shorten', desc: 'shorten a url', type: 'tools' }, async (m, text) => {
    const link = (text || '').trim().split(/\s+/)[0]
    if (!/^https?:\/\//i.test(link || '')) return m.reply('_provide a full url_')
    try {
        const r = await (await fetch('https://tinyurl.com/api-create.php?url=' + encodeURIComponent(link))).text()
        return m.reply('*' + r.trim() + '*')
    } catch { return m.reply('_shorten failed_') }
})

hilter({ cmd: 'trt|translate', desc: 'translate text', type: 'tools' }, async (m, text) => {
    const parts = (text || '').trim().split(/\s+/)
    let to = 'en'
    let body = (text || '').trim()
    if (/^[a-z]{2,5}$/i.test(parts[0]) && parts.length > 1) {
        to = parts[0].toLowerCase()
        body = parts.slice(1).join(' ')
    } else if (m.quoted?.text) body = m.quoted.text
    if (!body) return m.reply('_usage: trt fr hello world_')
    try {
        const r = await (await fetch('https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=' +
            to + '&dt=t&q=' + encodeURIComponent(body))).json()
        const out = r?.[0]?.map(x => x[0]).join('') || ''
        return m.reply(clip(out) || '_nothing to translate_')
    } catch { return m.reply('_translate failed_') }
})

hilter({ cmd: 'tts|say', desc: 'text to speech', type: 'tools' }, async (m, text) => {
    const t = text || m.quoted?.text
    if (!t) return m.reply('_provide text_')
    try {
        const buf = await getBuffer('https://translate.google.com/translate_tts?ie=UTF-8&client=tw-ob&tl=en&q=' +
            encodeURIComponent(clip(t, 190)))
        return m.send(buf, { mimetype: 'audio/mpeg', ptt: false }, 'audio')
    } catch { return m.reply('_tts failed_') }
})

hilter({ cmd: 'ss|screenshot', desc: 'screenshot a webpage', type: 'tools' }, async (m, text) => {
    const link = (text || m.quoted?.text || '').trim().match(/https?:\/\/\S+/)?.[0]
    if (!link) return m.reply('_provide a url_')
    try {
        const buf = await getBuffer('https://image.thum.io/get/width/1200/crop/900/' + link)
        return m.send(buf, { caption: '_' + link + '_' }, 'image')
    } catch { return m.reply('_screenshot failed_') }
})

hilter({ cmd: 'ip', desc: 'bot public ip', type: 'tools' }, async (m) => {
    try {
        const r = await (await fetch('https://api.ipify.org')).text()
        return m.reply('*ip:* ' + r + '\n*host:* ' + os.hostname() + '\n*node:* ' + process.version)
    } catch { return m.reply('_could not read ip_') }
})

hilter({ cmd: 'url|tourl|upload', desc: 'upload replied media to catbox', type: 'tools' }, async (m) => {
    const q = m.quoted
    if (!q || !(q.image || q.video || q.audio || q.document || q.sticker)) return m.reply('_reply to media_')
    try {
        await m.reply('_uploading..._')
        const buf = await q.download()
        const form = new FormData()
        form.append('reqtype', 'fileupload')
        form.append('fileToUpload', new Blob([buf]), 'hilter.' + (q.image ? 'jpg' : q.video ? 'mp4' : q.audio ? 'mp3' : 'bin'))
        const r = await fetch('https://catbox.moe/user/api.php', { method: 'POST', body: form })
        const link = (await r.text()).trim()
        if (!/^https?:\/\//.test(link)) return m.reply('_upload failed_')
        return m.reply('*' + link + '*')
    } catch (e) { return m.reply('_upload failed: ' + e.message + '_') }
})

const FONTS = [
    { name: 'bold', map: '𝐀𝐁𝐂𝐃𝐄𝐅𝐆𝐇𝐈𝐉𝐊𝐋𝐌𝐍𝐎𝐏𝐐𝐑𝐒𝐓𝐔𝐕𝐖𝐗𝐘𝐙𝐚𝐛𝐜𝐝𝐞𝐟𝐠𝐡𝐢𝐣𝐤𝐥𝐦𝐧𝐨𝐩𝐪𝐫𝐬𝐭𝐮𝐯𝐰𝐱𝐲𝐳' },
    { name: 'italic', map: '𝘈𝘉𝘊𝘋𝘌𝘍𝘎𝘏𝘐𝘑𝘒𝘓𝘔𝘕𝘖𝘗𝘘𝘙𝘚𝘛𝘜𝘝𝘞𝘟𝘠𝘡𝘢𝘣𝘤𝘥𝘦𝘧𝘨𝘩𝘪𝘫𝘬𝘭𝘮𝘯𝘰𝘱𝘲𝘳𝘴𝘵𝘶𝘷𝘸𝘹𝘺𝘻' },
    { name: 'mono', map: '𝙰𝙱𝙲𝙳𝙴𝙵𝙶𝙷𝙸𝙹𝙺𝙻𝙼𝙽𝙾𝙿𝚀𝚁𝚂𝚃𝚄𝚅𝚆𝚇𝚈𝚉𝚊𝚋𝚌𝚍𝚎𝚏𝚐𝚑𝚒𝚓𝚔𝚕𝚖𝚗𝚘𝚙𝚚𝚛𝚜𝚝𝚞𝚟𝚠𝚡𝚢𝚣' },
    { name: 'circle', map: 'ⒶⒷⒸⒹⒺⒻⒼⒽⒾⒿⓀⓁⓂⓃⓄⓅⓆⓇⓈⓉⓊⓋⓌⓍⓎⓏⓐⓑⓒⓓⓔⓕⓖⓗⓘⓙⓚⓛⓜⓝⓞⓟⓠⓡⓢⓣⓤⓥⓦⓧⓨⓩ' }
]

hilter({ cmd: 'font|fancy', desc: 'restyle text', type: 'tools' }, async (m, text) => {
    const [n, ...rest] = (text || '').trim().split(/\s+/)
    const body = rest.join(' ')
    if (!n || !body) return m.reply('_usage: font 1 hello_\n\n' +
        FONTS.map((f, i) => (i + 1) + '. ' + f.name).join('\n'))
    const f = FONTS[parseInt(n) - 1]
    if (!f) return m.reply('_pick 1-' + FONTS.length + '_')
    const out = [...body].map(c => {
        const i = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz'.indexOf(c)
        return i > -1 ? [...f.map][i] : c
    }).join('')
    return m.reply(out)
})
