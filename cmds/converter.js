const {
    hilter, getBuffer, loadConfig, scoped,
    videoBufferToFrame, readStickerExif, downloadViewOnce,
    videoBufferToAudio, cacheAudio, takeAudio, stickerWithAudio, toMp3,
    bufferToSticker, cacheSticker, takeSticker,
    webpBufferToMp4, applyAudioEffect, audioBufferToBlackVideo, tagAudioBuffer
} = require('../core')

async function stickerNames(m, text) {
    const cfg = await loadConfig(m.botJid)
    let packname = cfg.stickerPackname || 'HILTER'
    let author = cfg.stickerAuthor || 'NEON'
    const clean = (text || '').trim()
    if (clean) {
        if (/[,;|]/.test(clean)) {
            const [p, a] = clean.split(/[,;|]/).map(s => s.trim())
            if (p) packname = p
            if (a) author = a
        } else packname = clean
    }
    return { packname, author }
}

const isEmoji = s => /^\p{Extended_Pictographic}(\uFE0F)?$/u.test(String(s).trim())

const STK_HELP = `_reply to an image or video_

_image → plain sticker
_video → sticker with the video's own audio
_stk save → cache that audio and get a code
_stk use <code> → attach a cached audio instead
_stk <pack>, <author> → set the metadata_`

hilter({ cmd: 'stk|sticker|s', desc: 'make a sticker, optionally with audio', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        const q = m.quoted
        const isImage = m.image || q?.image
        const isVideo = m.video || q?.video
        const isAudio = m.audio || q?.audio
        if (!isImage && !isVideo && !isAudio) return m.reply(STK_HELP)

        const parts = (text || '').trim().split(/\s+/).filter(Boolean)
        const sub = parts[0]?.toLowerCase()
        const saveOnly = sub === 'save'
        const useCode = sub === 'use' ? parts[1] : null
        const nameText = saveOnly ? parts.slice(1).join(' ') : useCode ? parts.slice(2).join(' ') : (text || '')

        const buffer = (m.image || m.video || m.audio) ? await m.download() : await q.download()
        if (!buffer?.length) return m.reply('_failed to download media_')

        if (saveOnly) {
            let mp3
            try { mp3 = await toMp3(buffer) } catch { return m.reply('_no audio track in that media_') }
            if (!mp3?.length) return m.reply('_no audio track in that media_')
            const code = cacheAudio(mp3)
            return m.reply('_audio cached for 30 minutes_\n_code:_ *' + code + '*\n_reply to a video with_ stk use ' + code)
        }

        if (!isImage && !isVideo) return m.reply('_reply to an image or video to make a sticker_')

        const { packname, author } = await stickerNames(m, nameText)

        if (!isVideo) {
            const stk = await bufferToSticker(buffer, { packname, author })
            const code = cacheSticker(stk, { packname, author })
            return m.send(stk, { packname, author, code }, 'sticker')
        }

        let audio = null
        if (useCode) {
            audio = takeAudio(useCode)
            if (!audio) return m.reply('_that code is expired or unknown_')
        } else {
            try { audio = await videoBufferToAudio(buffer, 'mp3') } catch {}
        }

        const built = await stickerWithAudio(buffer, audio, { packname, author })
        const code = cacheSticker(built.sticker, { packname, author })
        return m.send(built.sticker, { packname, author, code, audio: built.audio }, 'sticker')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'vv|vo|viewonce', desc: 'reveal view once media', fromMe: true, type: 'media' }, async (m) => {
    try {
        const ctx = m.msg?.contextInfo
        if (!ctx?.stanzaId) return m.reply('_reply to a view once message_')

        const key = {
            remoteJid: m.chat,
            id: ctx.stanzaId,
            ...(ctx.participant ? { participant: ctx.participant } : {}),
            ...(m.key?.remoteJidAlt ? { remoteJidAlt: m.key.remoteJidAlt } : {}),
        }

        const r = await downloadViewOnce(m.client, key, [['quoted', ctx.quotedMessage]])
        if (!r.ok) return m.reply('_vv failed_\n_' + (r.notes.join('\n') || 'none') + '_')

        const sender = ctx.participant ? ctx.participant.split('@')[0].split(':')[0] : null
        const caption = 'view once saved\nchat: ' + m.chat.split('@')[0] + (sender ? '\nsender: ' + sender : '') + (r.media?.caption ? '\n' + r.media.caption : '')

        if (r.type === 'image') await m.client.sendMessage(m.botJid, { image: r.buffer, caption, mimetype: r.media?.mimetype || 'image/jpeg' })
        else if (r.type === 'video') await m.client.sendMessage(m.botJid, { video: r.buffer, caption, mimetype: r.media?.mimetype || 'video/mp4' })
        else {
            await m.client.sendMessage(m.botJid, { audio: r.buffer, mimetype: r.media?.mimetype || 'audio/ogg; codecs=opus', ptt: !!r.media?.ptt })
            await m.client.sendMessage(m.botJid, { text: caption })
        }
        return m.reply('_saved to your dm_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'vv2', desc: 'set an emoji, word or sticker that saves a view once to your dm', fromMe: true, type: 'media' }, async (m, text) => {
    try {
        const ns = scoped(m.botJid)
        const cur = await ns.botGet('vv2')
        const arg = (text || '').trim()

        if (!arg) {
            if (!cur?.value) return m.reply('_no trigger set_\n\n_vv2 set <emoji or word>_\n_vv2 sticker_\n_vv2 off_')
            const shown = cur.type === 'sticker' ? 'sticker ' + cur.value.slice(0, 12) + '...' : cur.value
            return m.reply('_trigger:_ ' + shown + ' _(' + cur.type + ')_\n\n_vv2 off to disable_')
        }

        const sub = arg.split(/\s+/)[0].toLowerCase()

        if (sub === 'off' || sub === 'reset') {
            if (!cur?.value) return m.reply('_no trigger set_')
            await ns.botSet('vv2', null)
            return m.reply('_vv2 disabled_')
        }

        if (sub === 'sticker') {
            if (!m.quoted?.sticker) return m.reply('_reply to a sticker_')
            const hash = m.quoted.fileSha256 ? Buffer.from(m.quoted.fileSha256).toString('hex') : null
            if (!hash) return m.reply('_could not read that sticker_')
            await ns.botSet('vv2', { type: 'sticker', value: hash })
            return m.reply('_sticker set as vv2 trigger_')
        }

        const val = sub === 'set' ? arg.slice(3).trim() : arg
        if (!val) return m.reply('_provide an emoji or word_')
        if (val.length > 32) return m.reply('_keep it under 32 characters_')

        if (isEmoji(val)) {
            await ns.botSet('vv2', { type: 'emoji', value: val })
            return m.reply('_react with_ ' + val + ' _on any view once to save it_')
        }
        await ns.botSet('vv2', { type: 'text', value: val })
        return m.reply('_reply_ "' + val + '" _to any view once to save it_')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'circlestk|circle', desc: 'photo or sticker to circle sticker', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        if (!(m.image || m.quoted?.sticker || m.quoted?.image)) return m.reply('_reply to a photo or sticker_')
        if (m.quoted?.isAnimated) return m.reply('_reply to a photo sticker_')
        const buffer = m.image ? await m.download() : await m.quoted.download()
        if (!buffer?.length) return m.reply('_failed to download media_')
        const { packname, author } = await stickerNames(m, text)
        const stk = await bufferToSticker(buffer, { packname, author, shape: 'circle' })
        const code = cacheSticker(stk, { packname, author })
        return m.send(stk, { packname, author, code }, 'sticker')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'roundstk|round', desc: 'photo or sticker to rounded sticker', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        if (!(m.image || m.quoted?.sticker || m.quoted?.image)) return m.reply('_reply to a photo or sticker_')
        if (m.quoted?.isAnimated) return m.reply('_reply to a photo sticker_')
        const buffer = m.image ? await m.download() : await m.quoted.download()
        if (!buffer?.length) return m.reply('_failed to download media_')
        const { packname, author } = await stickerNames(m, text)
        const stk = await bufferToSticker(buffer, { packname, author, shape: 'round' })
        const code = cacheSticker(stk, { packname, author })
        return m.send(stk, { packname, author, code }, 'sticker')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'take|steal', desc: 'change pack, author or audio tags', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        if (!m.quoted?.sticker && !m.quoted?.audio) return m.reply('_reply to a sticker or audio_')

        if (m.quoted.sticker) {
            const buffer = await m.quoted.download()
            const { packname, author } = await stickerNames(m, text)
            const stk = await bufferToSticker(buffer, { packname, author, isVideo: m.quoted.isAnimated })
            const code = cacheSticker(stk, { packname, author })
            return m.send(stk, { packname, author, code }, 'sticker')
        }

        const buffer = await m.quoted.download()
        if (!buffer?.length) return m.reply('_failed to download audio_')
        const mp3 = await toMp3(buffer)
        const [title, artist] = (text || '').split(';').map(s => s?.trim())
        const tagged = await tagAudioBuffer(mp3, { title: title || 'HILTER', artist: artist || 'NEON' })
        return m.send(tagged, { mimetype: 'audio/mpeg', ptt: false }, 'audio')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'exif', desc: 'read sticker exif', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.sticker) return m.reply('_reply to a sticker_')
        const buffer = await m.quoted.download()
        const exif = await readStickerExif(buffer)
        if (!exif) return m.reply('_no exif data on this sticker_')
        return m.reply('_pack id:_ ' + (exif['sticker-pack-id'] || '-') + '\n_pack:_ ' + (exif['sticker-pack-name'] || '-') + '\n_publisher:_ ' + (exif['sticker-pack-publisher'] || '-'))
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'toimg|photo', desc: 'sticker or video to image', fromMe: true, type: 'media' }, async (m) => {
    try {
        const isSticker = m.sticker || m.quoted?.sticker
        const isVideo = m.video || m.quoted?.video
        if (!isSticker && !isVideo) return m.reply('_reply to a sticker or video_')
        if (isSticker && (m.msg?.isAnimated || m.quoted?.isAnimated)) return m.reply('_reply to a static sticker_')

        const buffer = (m.sticker || m.video) ? await m.download() : await m.quoted.download()
        if (!buffer?.length) return m.reply('_failed to download media_')

        let img
        if (isSticker) {
            const sharp = require('sharp')
            img = await sharp(buffer).png().toBuffer()
        } else img = await videoBufferToFrame(buffer)
        if (!img?.length) return m.reply('_failed to convert_')
        return m.send(img, { mimetype: 'image/png' }, 'image')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'doc', desc: 'media to document', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        if (!(m.image || m.video || m.audio || m.quoted?.image || m.quoted?.video || m.quoted?.audio)) return m.reply('_reply to media_')
        const useQuoted = !(m.image || m.video || m.audio)
        const buffer = useQuoted ? await m.quoted.download() : await m.download()
        if (!buffer?.length) return m.reply('_failed to download media_')
        const src = useQuoted ? m.quoted : m
        let mime = 'application/octet-stream', ext = 'bin'
        if (src.image) { mime = 'image/jpeg'; ext = 'jpg' }
        else if (src.video) { mime = 'video/mp4'; ext = 'mp4' }
        else if (src.audio) { mime = 'audio/mpeg'; ext = 'mp3' }
        const name = (text || 'hilter-' + Date.now()).replace(/[^A-Za-z0-9-]/g, '-')
        return m.send(buffer, { mimetype: mime, fileName: name + '.' + ext }, 'document')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'tovv', desc: 'media to view once', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!(m.image || m.video || m.audio || m.quoted?.image || m.quoted?.video || m.quoted?.audio)) return m.reply('_reply to media_')
        const useQuoted = !(m.image || m.video || m.audio)
        const buffer = useQuoted ? await m.quoted.download() : await m.download()
        if (!buffer?.length) return m.reply('_failed to download media_')
        const src = useQuoted ? m.quoted : m
        if (src.image) return m.send(buffer, { viewOnce: true }, 'image')
        if (src.video) return m.send(buffer, { viewOnce: true }, 'video')
        if (src.audio) return m.send(buffer, { viewOnce: true }, 'audio')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'ptv', desc: 'video to round ptv', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.video) return m.reply('_reply to a video_')
        const buffer = await m.quoted.download()
        if (!buffer?.length) return m.reply('_failed to download video_')
        return m.send(buffer, { ptv: true }, 'video')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'mp4', desc: 'animated sticker to video', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.sticker) return m.reply('_reply to a sticker_')
        if (!m.quoted.isAnimated) return m.reply('_reply to an animated sticker_')
        const buffer = await m.quoted.download()
        return m.send(await webpBufferToMp4(buffer), {}, 'video')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'gif', desc: 'animated sticker to gif', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.sticker) return m.reply('_reply to a sticker_')
        if (!m.quoted.isAnimated) return m.reply('_reply to an animated sticker_')
        const buffer = await m.quoted.download()
        return m.send(await webpBufferToMp4(buffer), { gifPlayback: true }, 'video')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'tomp3|toaudio', desc: 'video to audio', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.video) return m.reply('_reply to a video_')
        const buffer = await m.quoted.download()
        return m.send(await videoBufferToAudio(buffer, 'mp3'), { mimetype: 'audio/mpeg', ptt: false }, 'audio')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'black', desc: 'audio to black screen video', fromMe: true, type: 'converter' }, async (m) => {
    try {
        if (!m.quoted?.audio) return m.reply('_reply to audio_')
        const buffer = await m.quoted.download()
        return m.send(await audioBufferToBlackVideo(buffer), {}, 'video')
    } catch (e) { return m.sendErr(e) }
})

hilter({ cmd: 'tts', desc: 'text to speech', fromMe: true, type: 'converter' }, async (m, text) => {
    try {
        const t = text || m.quoted?.text
        if (!t) return m.reply('_provide text_')
        const url = 'https://translate.google.com/translate_tts?ie=UTF-8&q=' + encodeURIComponent(t.slice(0, 190)) + '&tl=en&client=tw-ob'
        const buf = await getBuffer(url, { headers: { 'User-Agent': 'Mozilla/5.0' } })
        if (buf?.length) return m.send(buf, { mimetype: 'audio/mpeg', ptt: false }, 'audio')
        return m.reply('_tts failed_')
    } catch (e) { return m.sendErr(e) }
})

const AUDIO_EFFECTS = {
    bass:      ['-af', 'equalizer=f=54:width_type=o:width=2:g=20'],
    blown:     ['-af', 'acrusher=.1:1:64:0:log'],
    deep:      ['-af', 'atempo=4/4,asetrate=44500*2/3'],
    earrape:   ['-af', 'volume=12'],
    fast:      ['-filter:a', 'atempo=1.63,asetrate=44100'],
    fat:       ['-filter:a', 'atempo=1.6,asetrate=22100'],
    nightcore: ['-filter:a', 'atempo=1.06,asetrate=44100*1.25'],
    reverse:   ['-filter_complex', 'areverse'],
    squirrel:  ['-filter:a', 'atempo=0.5,asetrate=65100'],
    robot:     ['-af', "afftfilt=real='hypot(re,im)*sin(0)':imag='hypot(re,im)*cos(0)':win_size=512:overlap=0.75"],
    slow:      ['-filter:a', 'atempo=0.7,asetrate=44100'],
    smooth:    ['-af', 'asubboost=dry=0:wet=1:decay=0.1:feedback=0.1:cutoff=100:slope=0.5:delay=20'],
    chipmunk:  ['-filter:a', 'atempo=0.8,asetrate=65100*1.3'],
    tremolo:   ['-af', 'tremolo=f=6:d=0.5'],
    vibrato:   ['-af', 'vibrato=f=7:d=0.5'],
    '8d':      ['-af', 'apulsator=hz=0.125'],
    echo:      ['-af', 'aecho=0.8:0.9:1000:0.3'],
    flanger:   ['-af', 'flanger=delay=5:depth=2:regen=5:width=5:speed=2:shape=sine:phase=90:interp=linear']
}

for (const [name, args] of Object.entries(AUDIO_EFFECTS)) {
    hilter({ cmd: name, desc: 'apply ' + name + ' to audio', fromMe: true, type: 'converter' }, async (m) => {
        try {
            if (!m.quoted?.audio && !m.quoted?.video) return m.reply('_reply to audio or a video_')
            const buffer = await m.quoted.download()
            return m.send(await applyAudioEffect(buffer, args), { mimetype: 'audio/mp4', ptt: false }, 'audio')
        } catch (e) { return m.sendErr(e) }
    })
}
