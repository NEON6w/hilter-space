const { hilter, extractUrlsFromString, getBuffer } = require('../core')
const {
    getAutoDlChats, isAutoDlEnabled, addAutoDlChat, removeAutoDlChat,
    ytVideo, mediaFireDl, tiktokDl, twitterDl, facebookDl, instagramDl, pinterestDl,
    urlPatterns
} = require('../core/download')

hilter({ cmd: 'autodl', desc: 'toggle auto download for this chat', fromMe: true, type: 'downloader' }, async (m, text) => {
    try {
        const action = text?.toLowerCase()
        const chatId = m.chat
        const enabled = isAutoDlEnabled(chatId)

        if (action === 'on' || action === 'enable') {
            if (enabled) return m.reply('_AutoDL is already enabled in this chat_')
            addAutoDlChat(chatId)
            return m.reply('_AutoDL enabled for this chat_')
        }
        if (action === 'off' || action === 'disable') {
            if (!enabled) return m.reply('_AutoDL is not enabled in this chat_')
            removeAutoDlChat(chatId)
            return m.reply('_AutoDL disabled for this chat_')
        }
        if (action === 'list') {
            const chats = getAutoDlChats()
            if (!chats.length) return m.reply('_No chats have AutoDL enabled_')
            return m.reply('_AutoDL enabled chats:_\n' + chats.join('\n'))
        }
        return m.reply('_AutoDL is currently ' + (enabled ? 'enabled' : 'disabled') + ' in this chat_\n\n_!autodl on / off / list_')
    } catch (e) {
        console.log('autodl cmd error', e)
        return m.sendErr(e)
    }
})

const _autodlLocks = new Map()
const AUTODL_LOCK_MS = 60000

async function tryDownload(url, m) {
    if (urlPatterns.youtube.test(url)) {
        try {
            const { url: dlUrl, title } = await ytVideo(url)
            await m.send(dlUrl, { caption: title }, 'video')
            return true
        } catch (e) { console.log('autodl youtube failed', e.message); return false }
    }
    if (urlPatterns.tiktok.test(url)) {
        try {
            const { videoUrl, title } = await tiktokDl(url)
            await m.send(videoUrl, { caption: title || '' }, 'video')
            return true
        } catch (e) { console.log('autodl tiktok failed', e.message); return false }
    }
    if (urlPatterns.twitter.test(url)) {
        try {
            const { mediaUrl } = await twitterDl(url)
            await m.send(mediaUrl, {}, 'video')
            return true
        } catch (e) { console.log('autodl twitter failed', e.message); return false }
    }
    if (urlPatterns.facebook.test(url)) {
        try {
            const { hdUrl, sdUrl } = await facebookDl(url)
            await m.send(hdUrl || sdUrl, {}, 'video')
            return true
        } catch (e) { console.log('autodl facebook failed', e.message); return false }
    }
    if (urlPatterns.instagram.test(url)) {
        try {
            const { mediaUrl } = await instagramDl(url)
            await m.send(mediaUrl, {}, 'video')
            return true
        } catch (e) { console.log('autodl instagram failed', e.message); return false }
    }
    if (urlPatterns.mediafire.test(url)) {
        try {
            const { directUrl, filename } = await mediaFireDl(url)
            const buf = await getBuffer(directUrl)
            await m.send(buf, { fileName: filename }, 'document')
            return true
        } catch (e) { console.log('autodl mediafire failed', e.message); return false }
    }
    if (urlPatterns.pinterest.test(url)) {
        try {
            const { videoUrl, imageUrl } = await pinterestDl(url)
            if (videoUrl) await m.send(videoUrl, {}, 'video')
            else await m.send(imageUrl, {}, 'image')
            return true
        } catch (e) { console.log('autodl pinterest failed', e.message); return false }
    }
    return false
}

async function checkAutoDl(sock, m, text) {
    try {
        if (m.fromMe) return false
        if (!isAutoDlEnabled(m.chat)) return false
        const urls = extractUrlsFromString(text)
        if (!urls.length) return false

        for (const url of urls) {
            const lockKey = m.chat + '::' + url
            const lockedAt = _autodlLocks.get(lockKey)
            if (lockedAt && Date.now() - lockedAt < AUTODL_LOCK_MS) continue

            _autodlLocks.set(lockKey, Date.now())
            const handled = await tryDownload(url, m)
            if (handled) return true
        }
        return false
    } catch (e) {
        console.log('autodl listener error', e)
        return false
    }
}

module.exports = { checkAutoDl }
