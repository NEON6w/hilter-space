const {
    hilter, getBuffer,
    ytVideo, ytAudio, ytSearch,
    tiktokDl, twitterDl, facebookDl, instagramDl, pinterestDl
} = require('../core')

const MAX_MB = 90

async function fetchMedia(url) {
    const buf = await getBuffer(url)
    if (!Buffer.isBuffer(buf) || !buf.length) throw new Error('download failed')
    if (buf.length > MAX_MB * 1048576) throw new Error('file too large (' + (buf.length / 1048576).toFixed(1) + 'MB)')
    return buf
}

hilter({ cmd: 'play|song', desc: 'search and send youtube audio', type: 'dl' }, async (m, text) => {
    try {
        if (!text) return m.reply('_usage: play <query>_')
        const video = await ytSearch(text)
        await m.reply('_found:_ *' + video.title + '*\n_downloading..._')
        const src = await ytAudio(video.url)
        const buf = await fetchMedia(src.url)
        return m.send(buf, { mimetype: 'audio/mpeg', ptt: false, fileName: (src.title || 'audio') + '.mp3' }, 'audio')
    } catch (e) { return m.reply('_play failed: ' + e.message + '_') }
})

hilter({ cmd: 'video|ytmp4', desc: 'download a youtube video', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/youtu/.test(url)) return m.reply('_usage: video <youtube url>_')
        await m.reply('_downloading..._')
        const src = await ytVideo(url)
        const buf = await fetchMedia(src.url)
        return m.send(buf, { caption: '_' + (src.title || 'video') + '_' }, 'video')
    } catch (e) { return m.reply('_video failed: ' + e.message + '_') }
})

hilter({ cmd: 'ytmp3', desc: 'youtube url to mp3', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/youtu/.test(url)) return m.reply('_usage: ytmp3 <youtube url>_')
        await m.reply('_downloading..._')
        const src = await ytAudio(url)
        const buf = await fetchMedia(src.url)
        return m.send(buf, { mimetype: 'audio/mpeg', ptt: false, fileName: (src.title || 'audio') + '.mp3' }, 'audio')
    } catch (e) { return m.reply('_ytmp3 failed: ' + e.message + '_') }
})

hilter({ cmd: 'tiktok|tt', desc: 'download a tiktok video', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/tiktok/.test(url)) return m.reply('_usage: tiktok <url>_')
        const r = await tiktokDl(url)
        const buf = await fetchMedia(r.videoUrl)
        return m.send(buf, { caption: '_' + (r.title || 'tiktok') + '_' }, 'video')
    } catch (e) { return m.reply('_tiktok failed: ' + e.message + '_') }
})

hilter({ cmd: 'instagram|ig', desc: 'download an instagram post', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/instagram/.test(url)) return m.reply('_usage: ig <url>_')
        const r = await instagramDl(url)
        const buf = await fetchMedia(r.mediaUrl)
        const isVideo = /\.mp4/.test(r.mediaUrl)
        return m.send(buf, { caption: '_instagram_' }, isVideo ? 'video' : 'image')
    } catch (e) { return m.reply('_instagram failed: ' + e.message + '_') }
})

hilter({ cmd: 'facebook|fb', desc: 'download a facebook video', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/facebook|fb\.watch/.test(url)) return m.reply('_usage: fb <url>_')
        const r = await facebookDl(url)
        const buf = await fetchMedia(r.hdUrl || r.sdUrl)
        return m.send(buf, { caption: '_facebook_' }, 'video')
    } catch (e) { return m.reply('_facebook failed: ' + e.message + '_') }
})

hilter({ cmd: 'twitter|x', desc: 'download a twitter media', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/twitter\.com|x\.com/.test(url)) return m.reply('_usage: twitter <url>_')
        const r = await twitterDl(url)
        const buf = await fetchMedia(r.mediaUrl)
        const isVideo = /\.mp4/.test(r.mediaUrl)
        return m.send(buf, { caption: '_twitter_' }, isVideo ? 'video' : 'image')
    } catch (e) { return m.reply('_twitter failed: ' + e.message + '_') }
})

hilter({ cmd: 'pinterest|pin', desc: 'download a pinterest pin', type: 'dl' }, async (m, text) => {
    try {
        const url = (text || '').trim()
        if (!/pinterest|pin\.it/.test(url)) return m.reply('_usage: pinterest <url>_')
        const r = await pinterestDl(url)
        const target = r.videoUrl || r.imageUrl
        if (!target) throw new Error('nothing found')
        const buf = await fetchMedia(target)
        return m.send(buf, { caption: '_pinterest_' }, r.videoUrl ? 'video' : 'image')
    } catch (e) { return m.reply('_pinterest failed: ' + e.message + '_') }
})

hilter({ cmd: 'dl', desc: 'download from any supported link', type: 'dl' }, async (m, text) => {
    const url = ((text || '').match(/https?:\/\/\S+/) || [])[0]
    if (!url) return m.reply('_provide a link_')

    const route = /youtu/.test(url) ? 'video'
        : /tiktok/.test(url) ? 'tiktok'
            : /instagram/.test(url) ? 'instagram'
                : /facebook|fb\.watch/.test(url) ? 'facebook'
                    : /twitter\.com|x\.com/.test(url) ? 'twitter'
                        : /pinterest|pin\.it/.test(url) ? 'pinterest'
                            : null

    if (!route) return m.reply('_unsupported link_\n_supported: youtube, tiktok, instagram, facebook, twitter, pinterest_')

    const msg = { ...m, body: '.' + route + ' ' + url }
    const mod = require.cache[__filename]
    const cmd = m.__commands?.get(route)
    if (!cmd) return m.reply('_route failed, use .' + route + ' <url> directly_')
    return cmd.handler(msg, url)
})
